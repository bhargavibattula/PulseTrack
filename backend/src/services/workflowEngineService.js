const mongoose = require('mongoose');
const Unit = require('../models/Unit');
const Workflow = require('../models/Workflow');
const WorkflowVersion = require('../models/WorkflowVersion');
const WorkflowNode = require('../models/WorkflowNode');
const WorkflowConnection = require('../models/WorkflowConnection');
const WorkflowClarification = require('../models/WorkflowClarification');
const Material = require('../models/Material');
const StockTransaction = require('../models/StockTransaction');
const MaterialLot = require('../models/MaterialLot');
const { Errors } = require('../utils/errors');
const { toNumber, toScaledInt, fromScaledInt } = require('../utils/decimal');
const { computeIdleTime } = require('./idleTimeService');

/**
 * Resolves the active published workflow version for a mill.
 */
async function getActiveWorkflowVersion(millId, session = null) {
  const millQuery = Unit.findById(millId);
  if (session) millQuery.session(session);
  const mill = await millQuery;
  if (!mill) throw Errors.notFound('Mill not found.');

  let version = null;
  if (mill.activeWorkflowVersion) {
    const verQuery = WorkflowVersion.findById(mill.activeWorkflowVersion);
    if (session) verQuery.session(session);
    version = await verQuery;
  }

  if (!version || version.status !== 'PUBLISHED') {
    const fallbackQuery = WorkflowVersion.findOne({ mill: mill._id, status: 'PUBLISHED' }).sort({ versionNumber: -1 });
    if (session) fallbackQuery.session(session);
    version = await fallbackQuery;
  }

  if (!version) {
    throw Errors.validation(`No published workflow version found for mill ${mill.name}.`);
  }

  return { mill, version };
}

/**
 * Validates that a transfer/separation between sourceNode and destinationNode
 * is permitted by the active published workflow version and material classification.
 */
async function validateWorkflowConnection({
  millId,
  workflowVersionId,
  sourceNodeId,
  destinationNodeId,
  materialId = null,
  session = null,
}) {
  const verQuery = WorkflowVersion.findById(workflowVersionId);
  if (session) verQuery.session(session);
  const version = await verQuery;
  if (!version || String(version.mill) !== String(millId)) {
    throw Errors.validation('Workflow version does not belong to the specified mill.');
  }
  if (version.status !== 'PUBLISHED') {
    throw Errors.validation(`Workflow version v${version.versionNumber} is ${version.status} and cannot process live production.`);
  }

  const [srcNode, dstNode] = await Promise.all([
    WorkflowNode.findById(sourceNodeId).session(session),
    WorkflowNode.findById(destinationNodeId).session(session),
  ]);

  if (!srcNode || String(srcNode.mill) !== String(millId) || String(srcNode.workflowVersion) !== String(workflowVersionId)) {
    throw Errors.validation('Source node does not belong to this mill workflow version.');
  }
  if (!dstNode || String(dstNode.mill) !== String(millId) || String(dstNode.workflowVersion) !== String(workflowVersionId)) {
    throw Errors.validation('Destination node does not belong to this mill workflow version.');
  }
  if (!srcNode.isActive || !dstNode.isActive) {
    throw Errors.validation('Source or destination node is inactive.');
  }

  const connQuery = WorkflowConnection.find({
    workflowVersion: workflowVersionId,
    mill: millId,
    sourceNode: sourceNodeId,
    destinationNode: destinationNodeId,
  });
  if (session) connQuery.session(session);
  const matchingConns = await connQuery;

  if (!matchingConns.length) {
    throw Errors.validation(
      `Invalid workflow route: "${srcNode.label}" -> "${dstNode.label}" is not defined in this mill's workflow.`
    );
  }

  // Check if any matching connection is verified and active
  const verifiedConns = matchingConns.filter((c) => c.verificationStatus === 'VERIFIED' && c.isActive);
  if (!verifiedConns.length) {
    const blockedReason = matchingConns[0].verificationStatus;
    throw Errors.validation(
      `Route "${srcNode.label}" -> "${dstNode.label}" cannot be used (${blockedReason}). ${matchingConns[0].clarificationNote || ''}`.trim()
    );
  }

  if (materialId) {
    const matQuery = Material.findById(materialId);
    if (session) matQuery.session(session);
    const material = await matQuery;
    if (!material || !material.isActive) {
      throw Errors.validation('Selected material is invalid or inactive.');
    }

    const materialAllowedConn = verifiedConns.find((c) => {
      const hasClassLimit = c.allowedMaterialClassifications && c.allowedMaterialClassifications.length > 0;
      const hasMatLimit = c.allowedMaterials && c.allowedMaterials.length > 0;
      if (!hasClassLimit && !hasMatLimit) return true;
      const classOk = !hasClassLimit || c.allowedMaterialClassifications.includes(material.classification);
      const matOk = !hasMatLimit || c.allowedMaterials.some((id) => String(id) === String(material._id));
      return classOk && matOk;
    });

    if (!materialAllowedConn) {
      throw Errors.validation(
        `Material "${material.name}" (${material.classification}) is not permitted on route "${srcNode.label}" -> "${dstNode.label}".`
      );
    }

    return { connection: materialAllowedConn, sourceNode: srcNode, destinationNode: dstNode, material, version };
  }

  return { connection: verifiedConns[0], sourceNode: srcNode, destinationNode: dstNode, material: null, version };
}

/**
 * Returns valid verified destinations reachable from a source node in a mill's workflow.
 */
async function getValidDestinationsForNode({ millId, workflowVersionId = null, sourceNodeId, materialClassification = null }) {
  let versionId = workflowVersionId;
  if (!versionId) {
    const active = await getActiveWorkflowVersion(millId);
    versionId = active.version._id;
  }

  const connections = await WorkflowConnection.find({
    mill: millId,
    workflowVersion: versionId,
    sourceNode: sourceNodeId,
    isActive: true,
    verificationStatus: 'VERIFIED',
  })
    .populate('destinationNode allowedMaterials')
    .lean();

  const filtered = materialClassification
    ? connections.filter(
        (c) =>
          !c.allowedMaterialClassifications?.length ||
          c.allowedMaterialClassifications.includes(materialClassification)
      )
    : connections;

  return filtered.filter((c) => c.destinationNode && c.destinationNode.isActive);
}

/**
 * Returns the complete workflow graph for visualization and node stock inspection.
 */
async function getWorkflowGraph({ millId, versionId = null, materialClassification = null, includeInactive = true }) {
  const mill = await Unit.findById(millId).lean();
  if (!mill) throw Errors.notFound('Mill not found.');

  let version;
  if (versionId) {
    version = await WorkflowVersion.findOne({ _id: versionId, mill: millId }).populate('workflow').lean();
  } else {
    const active = await getActiveWorkflowVersion(millId);
    version = await WorkflowVersion.findById(active.version._id).populate('workflow').lean();
  }
  if (!version) throw Errors.notFound('Workflow version not found.');

  const nodeFilter = { workflowVersion: version._id, mill: millId };
  if (!includeInactive) nodeFilter.isActive = true;
  const nodes = await WorkflowNode.find(nodeFilter).sort({ stageOrder: 1, laneOrder: 1 }).lean();

  const connFilter = { workflowVersion: version._id, mill: millId };
  if (!includeInactive) {
    connFilter.isActive = true;
    connFilter.verificationStatus = 'VERIFIED';
  }
  let connections = await WorkflowConnection.find(connFilter).lean();

  if (materialClassification) {
    connections = connections.filter(
      (c) =>
        !c.allowedMaterialClassifications?.length ||
        c.allowedMaterialClassifications.includes(materialClassification)
    );
  }

  // Aggregate current available lots & stock per node
  const activeLots = await MaterialLot.find({
    mill: millId,
    status: 'AVAILABLE',
  })
    .populate('material batch', 'code name classification batchNumber')
    .lean();

  const lotsByNode = new Map();
  for (const lot of activeLots) {
    const key = String(lot.currentNode);
    if (!lotsByNode.has(key)) lotsByNode.set(key, []);
    lotsByNode.get(key).push({
      ...lot,
      remainingQtyKg: toNumber(lot.remainingQtyKg),
      initialQtyKg: toNumber(lot.initialQtyKg),
    });
  }

  const enrichedNodes = nodes.map((n) => {
    const nodeLots = lotsByNode.get(String(n._id)) || [];
    const totalLotQtyInt = nodeLots.reduce((acc, l) => acc + toScaledInt(l.remainingQtyKg), 0);
    const { idleTimeMinutes, idleTimeFormatted } = computeIdleTime(n.lastActivityAt);
    return {
      ...n,
      capacityKg: n.capacityKg ? toNumber(n.capacityKg) : null,
      currentStockKg: fromScaledInt(totalLotQtyInt),
      activeLotsCount: nodeLots.length,
      activeLots: nodeLots,
      idleTimeMinutes,
      idleTimeFormatted,
    };
  });

  const clarifications = await WorkflowClarification.find({
    mill: millId,
    workflowVersion: version._id,
  }).lean();

  return {
    mill,
    version,
    nodes: enrichedNodes,
    connections,
    clarifications,
  };
}

/**
 * Creates a new DRAFT workflow version by cloning an existing version (never mutating active versions).
 */
async function createDraftVersion({ millId, sourceVersionId = null, notes = null, userId }) {
  const workflow = await Workflow.findOne({ mill: millId, isActive: true });
  if (!workflow) throw Errors.notFound('Workflow not found for this mill.');

  const latestVersion = await WorkflowVersion.findOne({ workflow: workflow._id }).sort({ versionNumber: -1 });
  const nextNumber = (latestVersion?.versionNumber || 0) + 1;

  const baseVersionId = sourceVersionId || latestVersion?._id;
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const [draft] = await WorkflowVersion.create(
      [
        {
          workflow: workflow._id,
          mill: millId,
          versionNumber: nextNumber,
          status: 'DRAFT',
          notes: notes || `Draft v${nextNumber} cloned from v${latestVersion?.versionNumber || 0}`,
          createdBy: userId,
        },
      ],
      { session }
    );

    if (baseVersionId) {
      const oldNodes = await WorkflowNode.find({ workflowVersion: baseVersionId }).session(session).lean();
      const idMap = new Map();

      if (oldNodes.length) {
        const clonedNodes = await WorkflowNode.insertMany(
          oldNodes.map((n) => {
            const newId = new mongoose.Types.ObjectId();
            idMap.set(String(n._id), newId);
            return {
              _id: newId,
              workflowVersion: draft._id,
              mill: n.mill,
              nodeCode: n.nodeCode,
              label: n.label,
              machineNumber: n.machineNumber,
              nodeType: n.nodeType,
              clusterGroup: n.clusterGroup,
              stageOrder: n.stageOrder,
              laneOrder: n.laneOrder,
              locationRef: n.locationRef,
              capacityKg: n.capacityKg,
              clientNotes: n.clientNotes,
              isActive: n.isActive,
            };
          }),
          { session }
        );
        void clonedNodes;
      }

      const oldConns = await WorkflowConnection.find({ workflowVersion: baseVersionId }).session(session).lean();
      if (oldConns.length) {
        await WorkflowConnection.insertMany(
          oldConns.map((c) => ({
            workflowVersion: draft._id,
            mill: c.mill,
            sourceNode: idMap.get(String(c.sourceNode)),
            destinationNode: idMap.get(String(c.destinationNode)),
            connectionType: c.connectionType,
            allowedMaterialClassifications: c.allowedMaterialClassifications,
            allowedMaterials: c.allowedMaterials,
            materialLabel: c.materialLabel,
            routingCondition: c.routingCondition,
            clientStepRef: c.clientStepRef,
            isGroupConnection: c.isGroupConnection,
            groupLabel: c.groupLabel,
            isActive: c.isActive,
            verificationStatus: c.verificationStatus,
            clarificationNote: c.clarificationNote,
          })),
          { session }
        );
      }
    }

    await session.commitTransaction();
    return draft;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
}

/**
 * Validates a workflow version before submission/publication.
 */
async function validateWorkflowVersion(versionId) {
  const version = await WorkflowVersion.findById(versionId);
  if (!version) throw Errors.notFound('Workflow version not found.');

  const [nodes, connections] = await Promise.all([
    WorkflowNode.find({ workflowVersion: versionId }).lean(),
    WorkflowConnection.find({ workflowVersion: versionId }).lean(),
  ]);

  const errors = [];
  const warnings = [];
  const nodeIds = new Set(nodes.map((n) => String(n._id)));
  const intakeNodes = nodes.filter((n) => n.nodeType === 'INTAKE' && n.isActive);
  if (intakeNodes.length === 0) {
    errors.push('Workflow must contain at least one active INTAKE node.');
  }

  for (const conn of connections) {
    if (!nodeIds.has(String(conn.sourceNode)) || !nodeIds.has(String(conn.destinationNode))) {
      errors.push(`Connection ${conn.clientStepRef} references a missing node.`);
    }
    if (String(conn.sourceNode) === String(conn.destinationNode)) {
      warnings.push(`Connection ${conn.clientStepRef} is a self-loop.`);
    }
    if (conn.verificationStatus === 'PENDING_CLARIFICATION' && conn.isActive) {
      errors.push(`Connection ${conn.clientStepRef} is PENDING_CLARIFICATION but marked active.`);
    }
    if (conn.verificationStatus === 'STRUCK_OUT_EXCLUDED' && conn.isActive) {
      errors.push(`Struck-out connection ${conn.clientStepRef} cannot be marked active.`);
    }
  }

  const verifiedActiveCount = connections.filter((c) => c.verificationStatus === 'VERIFIED' && c.isActive).length;
  if (verifiedActiveCount === 0) {
    errors.push('Workflow must have at least one VERIFIED active connection.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    summary: {
      totalNodes: nodes.length,
      totalConnections: connections.length,
      verifiedActiveConnections: verifiedActiveCount,
      pendingClarificationConnections: connections.filter((c) => c.verificationStatus === 'PENDING_CLARIFICATION').length,
      struckOutConnections: connections.filter((c) => c.verificationStatus === 'STRUCK_OUT_EXCLUDED').length,
    },
  };
}

/**
 * Publishes an approved workflow version and archives the previous published version.
 * Historical batches continue pointing to their original workflowVersion.
 */
async function publishWorkflowVersion(versionId, userId) {
  const validation = await validateWorkflowVersion(versionId);
  if (!validation.valid) {
    throw Errors.validation(`Workflow validation failed: ${validation.errors.join(' ')}`);
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const version = await WorkflowVersion.findById(versionId).session(session);
    if (!version) throw Errors.notFound('Workflow version not found.');
    if (version.status === 'ARCHIVED') {
      throw Errors.validation('Archived workflow versions cannot be directly re-published. Clone into a draft first.');
    }

    await WorkflowVersion.updateMany(
      { workflow: version.workflow, status: 'PUBLISHED', _id: { $ne: version._id } },
      { $set: { status: 'ARCHIVED', archivedAt: new Date() } },
      { session }
    );

    version.status = 'PUBLISHED';
    version.approvedBy = userId;
    version.approvedAt = new Date();
    version.publishedAt = new Date();
    version.effectiveDate = version.effectiveDate || new Date();
    await version.save({ session });

    await Unit.findByIdAndUpdate(
      version.mill,
      { activeWorkflowVersion: version._id },
      { session }
    );

    await session.commitTransaction();
    return version;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
}

module.exports = {
  getActiveWorkflowVersion,
  validateWorkflowConnection,
  getValidDestinationsForNode,
  getWorkflowGraph,
  createDraftVersion,
  validateWorkflowVersion,
  publishWorkflowVersion,
};

const Unit = require('../models/Unit');
const Workflow = require('../models/Workflow');
const WorkflowVersion = require('../models/WorkflowVersion');
const WorkflowNode = require('../models/WorkflowNode');
const WorkflowConnection = require('../models/WorkflowConnection');
const WorkflowClarification = require('../models/WorkflowClarification');
const MaterialLot = require('../models/MaterialLot');
const StockTransaction = require('../models/StockTransaction');
const RejectionRecord = require('../models/RejectionRecord');
const { ok, created } = require('../utils/response');
const { Errors } = require('../utils/errors');
const { toNumber, toDecimal128 } = require('../utils/decimal');
const { computeIdleTime } = require('../services/idleTimeService');
const { writeAudit } = require('../services/auditService');
const {
  getWorkflowGraph,
  getValidDestinationsForNode,
  createDraftVersion,
  validateWorkflowVersion,
  publishWorkflowVersion,
} = require('../services/workflowEngineService');

exports.listMills = async (req, res, next) => {
  try {
    const query = { isActive: true };
    if (req.user.role !== 'ADMIN') {
      const allowed = new Set();
      if (req.user.unit) allowed.add(String(req.user.unit));
      (req.user.allowedMills || []).forEach((m) => allowed.add(String(m)));
      if (allowed.size > 0) {
        query._id = { $in: Array.from(allowed) };
      }
    }

    const mills = await Unit.find(query)
      .populate('activeWorkflowVersion', 'versionNumber status effectiveDate publishedAt')
      .sort({ name: 1 })
      .lean();
    return ok(res, mills);
  } catch (err) {
    next(err);
  }
};

exports.getMillGraph = async (req, res, next) => {
  try {
    const { millId } = req.params;
    const { versionId, materialClassification, includeInactive } = req.query;
    const graph = await getWorkflowGraph({
      millId,
      versionId: versionId || null,
      materialClassification: materialClassification || null,
      includeInactive: includeInactive !== 'false',
    });
    return ok(res, graph);
  } catch (err) {
    next(err);
  }
};

exports.listVersions = async (req, res, next) => {
  try {
    const { millId } = req.params;
    const versions = await WorkflowVersion.find({ mill: millId })
      .populate('workflow createdBy approvedBy')
      .sort({ versionNumber: -1 })
      .lean();
    return ok(res, versions);
  } catch (err) {
    next(err);
  }
};

exports.getNodeDestinations = async (req, res, next) => {
  try {
    const { millId, nodeId } = req.params;
    const { workflowVersionId, materialClassification } = req.query;
    const connections = await getValidDestinationsForNode({
      millId,
      workflowVersionId: workflowVersionId || null,
      sourceNodeId: nodeId,
      materialClassification: materialClassification || null,
    });
    return ok(res, connections);
  } catch (err) {
    next(err);
  }
};

exports.getNodeDetails = async (req, res, next) => {
  try {
    const { millId, nodeId } = req.params;
    const node = await WorkflowNode.findOne({ _id: nodeId, mill: millId }).populate('mill').lean();
    if (!node) throw Errors.notFound('Workflow node / machine not found in this mill.');

    const [incoming, outgoing, activeLots, transactions, rejections] = await Promise.all([
      WorkflowConnection.find({ workflowVersion: node.workflowVersion, destinationNode: node._id })
        .populate('sourceNode', 'nodeCode label machineNumber nodeType')
        .lean(),
      WorkflowConnection.find({ workflowVersion: node.workflowVersion, sourceNode: node._id })
        .populate('destinationNode', 'nodeCode label machineNumber nodeType')
        .lean(),
      MaterialLot.find({ mill: millId, currentNode: node._id, status: { $in: ['AVAILABLE', 'RETURNED'] } })
        .populate('batch material', 'batchNumber code name classification unitOfMeasure')
        .lean(),
      StockTransaction.find({ unit: millId, workflowNode: node._id })
        .populate('material batch createdBy', 'code name batchNumber name')
        .sort({ created_at: -1 })
        .limit(50)
        .lean(),
      RejectionRecord.find({
        mill: millId,
        $or: [{ originatingNode: node._id }, { destinationNode: node._id }],
      })
        .populate('batch material recordedBy', 'batchNumber code name')
        .sort({ created_at: -1 })
        .limit(25)
        .lean(),
    ]);

    const { idleTimeMinutes, idleTimeFormatted } = computeIdleTime(node.lastActivityAt);

    return ok(res, {
      node: {
        ...node,
        capacityKg: node.capacityKg ? toNumber(node.capacityKg) : null,
        idleTimeMinutes,
        idleTimeFormatted,
        telemetrySource: 'MANUAL', // Explicit: no live PLC/sensor telemetry connected
      },
      incoming,
      outgoing,
      activeLots: activeLots.map((l) => ({
        ...l,
        initialQtyKg: toNumber(l.initialQtyKg),
        remainingQtyKg: toNumber(l.remainingQtyKg),
      })),
      transactions: transactions.map((t) => ({
        ...t,
        quantity: toNumber(t.quantityDecimal || t.quantity),
      })),
      rejections: rejections.map((r) => ({
        ...r,
        quantityKg: toNumber(r.quantityKg),
      })),
    });
  } catch (err) {
    next(err);
  }
};

exports.updateNodeManualStatus = async (req, res, next) => {
  try {
    const { nodeId } = req.params;
    const { manualStatus } = req.body;
    const node = await WorkflowNode.findById(nodeId);
    if (!node) throw Errors.notFound('Node not found.');

    const previous = node.manualStatus;
    node.manualStatus = manualStatus;
    node.statusRecordedAt = new Date();
    node.statusRecordedBy = req.user.id;
    await node.save();

    await writeAudit({
      userId: req.user.id,
      action: 'NODE_MANUAL_STATUS_UPDATED',
      entityType: 'WorkflowNode',
      entityId: node._id,
      previousValue: { manualStatus: previous },
      newValue: { manualStatus },
      unitId: node.mill,
    });

    return ok(res, node);
  } catch (err) {
    next(err);
  }
};

exports.createDraft = async (req, res, next) => {
  try {
    const { millId } = req.params;
    const { sourceVersionId, notes } = req.body;
    const draft = await createDraftVersion({
      millId,
      sourceVersionId: sourceVersionId || null,
      notes,
      userId: req.user.id,
    });

    await writeAudit({
      userId: req.user.id,
      action: 'WORKFLOW_DRAFT_CREATED',
      entityType: 'WorkflowVersion',
      entityId: draft._id,
      newValue: { versionNumber: draft.versionNumber, notes: draft.notes },
      unitId: millId,
    });

    return created(res, draft);
  } catch (err) {
    next(err);
  }
};

exports.upsertDraftNode = async (req, res, next) => {
  try {
    const { versionId } = req.params;
    const version = await WorkflowVersion.findById(versionId);
    if (!version) throw Errors.notFound('Workflow version not found.');
    if (version.status !== 'DRAFT') {
      throw Errors.validation('Only DRAFT workflow versions can be modified. Clone a new draft version first.');
    }

    const { nodeCode, label, machineNumber, nodeType, clusterGroup, stageOrder, laneOrder, capacityKg, isActive } = req.body;
    if (!nodeCode || !label || !nodeType) {
      throw Errors.validation('nodeCode, label, and nodeType are required.');
    }

    const node = await WorkflowNode.findOneAndUpdate(
      { workflowVersion: version._id, mill: version.mill, nodeCode },
      {
        $set: {
          label,
          machineNumber: machineNumber || null,
          nodeType,
          clusterGroup: clusterGroup || 'GENERAL',
          stageOrder: stageOrder ?? 0,
          laneOrder: laneOrder ?? 0,
          capacityKg: capacityKg != null ? toDecimal128(capacityKg) : null,
          isActive: isActive !== undefined ? isActive : true,
        },
      },
      { upsert: true, new: true }
    );

    await writeAudit({
      userId: req.user.id,
      action: 'WORKFLOW_NODE_UPSERTED',
      entityType: 'WorkflowNode',
      entityId: node._id,
      newValue: { nodeCode, label, nodeType },
      unitId: version.mill,
    });

    return ok(res, node);
  } catch (err) {
    next(err);
  }
};

exports.upsertDraftConnection = async (req, res, next) => {
  try {
    const { versionId } = req.params;
    const version = await WorkflowVersion.findById(versionId);
    if (!version) throw Errors.notFound('Workflow version not found.');
    if (version.status !== 'DRAFT') {
      throw Errors.validation('Only DRAFT workflow versions can be modified. Clone a new draft version first.');
    }

    const {
      connectionId,
      sourceNodeId,
      destinationNodeId,
      connectionType,
      allowedMaterialClassifications,
      materialLabel,
      clientStepRef,
      verificationStatus,
      isActive,
      clarificationNote,
    } = req.body;

    if (!sourceNodeId || !destinationNodeId || !clientStepRef) {
      throw Errors.validation('sourceNodeId, destinationNodeId, and clientStepRef are required.');
    }

    let conn;
    if (connectionId) {
      conn = await WorkflowConnection.findOneAndUpdate(
        { _id: connectionId, workflowVersion: version._id },
        {
          $set: {
            sourceNode: sourceNodeId,
            destinationNode: destinationNodeId,
            connectionType: connectionType || 'NORMAL_TRANSFER',
            allowedMaterialClassifications: allowedMaterialClassifications || [],
            materialLabel: materialLabel || null,
            clientStepRef,
            verificationStatus: verificationStatus || 'DRAFT',
            isActive: verificationStatus === 'VERIFIED' ? (isActive !== false) : false,
            clarificationNote: clarificationNote || null,
          },
        },
        { new: true }
      );
    } else {
      conn = await WorkflowConnection.create({
        workflowVersion: version._id,
        mill: version.mill,
        sourceNode: sourceNodeId,
        destinationNode: destinationNodeId,
        connectionType: connectionType || 'NORMAL_TRANSFER',
        allowedMaterialClassifications: allowedMaterialClassifications || [],
        materialLabel: materialLabel || null,
        clientStepRef,
        verificationStatus: verificationStatus || 'DRAFT',
        isActive: verificationStatus === 'VERIFIED' ? (isActive !== false) : false,
        clarificationNote: clarificationNote || null,
      });
    }

    await writeAudit({
      userId: req.user.id,
      action: 'WORKFLOW_CONNECTION_UPDATED',
      entityType: 'WorkflowConnection',
      entityId: conn._id,
      newValue: conn.toObject(),
      unitId: version.mill,
    });

    return ok(res, conn);
  } catch (err) {
    next(err);
  }
};

exports.validateVersion = async (req, res, next) => {
  try {
    const result = await validateWorkflowVersion(req.params.versionId);
    return ok(res, result);
  } catch (err) {
    next(err);
  }
};

exports.submitForApproval = async (req, res, next) => {
  try {
    const version = await WorkflowVersion.findById(req.params.versionId);
    if (!version) throw Errors.notFound('Workflow version not found.');
    if (version.status !== 'DRAFT') {
      throw Errors.validation('Only DRAFT versions can be submitted for approval.');
    }
    const validation = await validateWorkflowVersion(version._id);
    if (!validation.valid) {
      throw Errors.validation(`Cannot submit invalid workflow: ${validation.errors.join(' ')}`);
    }

    version.status = 'PENDING_APPROVAL';
    version.submittedBy = req.user.id;
    version.submittedAt = new Date();
    await version.save();

    await writeAudit({
      userId: req.user.id,
      action: 'WORKFLOW_SUBMITTED_FOR_APPROVAL',
      entityType: 'WorkflowVersion',
      entityId: version._id,
      unitId: version.mill,
    });

    return ok(res, version);
  } catch (err) {
    next(err);
  }
};

exports.publishVersion = async (req, res, next) => {
  try {
    const version = await publishWorkflowVersion(req.params.versionId, req.user.id);
    await writeAudit({
      userId: req.user.id,
      action: 'WORKFLOW_PUBLISHED',
      entityType: 'WorkflowVersion',
      entityId: version._id,
      newValue: { versionNumber: version.versionNumber },
      unitId: version.mill,
    });
    return ok(res, version);
  } catch (err) {
    next(err);
  }
};

exports.listClarifications = async (req, res, next) => {
  try {
    const { millId } = req.params;
    const filter = { mill: millId };
    if (req.query.status) filter.status = req.query.status;
    const items = await WorkflowClarification.find(filter)
      .populate('resolvedBy', 'name role')
      .sort({ status: 1, clientStepRef: 1 })
      .lean();
    return ok(res, items);
  } catch (err) {
    next(err);
  }
};

exports.updateClarification = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, clientResponse } = req.body;
    const item = await WorkflowClarification.findById(id);
    if (!item) throw Errors.notFound('Clarification item not found.');

    const previous = { status: item.status, clientResponse: item.clientResponse };
    if (status) item.status = status;
    if (clientResponse !== undefined) item.clientResponse = clientResponse;
    if (status === 'CLIENT_CONFIRMED' || status === 'EXCLUDED') {
      item.resolvedBy = req.user.id;
      item.resolvedAt = new Date();
    }
    await item.save();

    await writeAudit({
      userId: req.user.id,
      action: 'WORKFLOW_CLARIFICATION_UPDATED',
      entityType: 'WorkflowClarification',
      entityId: item._id,
      previousValue: previous,
      newValue: { status: item.status, clientResponse: item.clientResponse },
      unitId: item.mill,
    });

    return ok(res, item);
  } catch (err) {
    next(err);
  }
};

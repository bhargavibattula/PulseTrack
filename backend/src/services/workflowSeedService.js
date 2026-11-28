const mongoose = require('mongoose');
const Unit = require('../models/Unit');
const Material = require('../models/Material');
const Workflow = require('../models/Workflow');
const WorkflowVersion = require('../models/WorkflowVersion');
const WorkflowNode = require('../models/WorkflowNode');
const WorkflowConnection = require('../models/WorkflowConnection');
const WorkflowClarification = require('../models/WorkflowClarification');
const User = require('../models/User');
const { MILL_WORKFLOWS, PORWAL_MATERIALS } = require('../workflows/definitions');

/**
 * Idempotently ensures Porwal Agro materials, mills (APPL, Butler Mill, Desi Mill),
 * published v1 workflows, nodes, connections, and clarification registers exist
 * without deleting or resetting any existing production data.
 */
async function ensurePorwalWorkflowsSeeded({ createdByUserId = null } = {}) {
  // 1. Ensure Porwal Agro materials exist (additive upsert by code)
  for (const mat of PORWAL_MATERIALS) {
    await Material.updateOne(
      { code: mat.code },
      {
        $setOnInsert: {
          code: mat.code,
          name: mat.name,
          type: mat.type,
          unitOfMeasure: mat.unitOfMeasure,
          isActive: true,
        },
        $set: {
          classification: mat.classification,
        },
      },
      { upsert: true }
    );
  }

  let actorId = createdByUserId;
  if (!actorId) {
    const anyUser = await User.findOne().select('_id').lean();
    actorId = anyUser?._id || new mongoose.Types.ObjectId();
  }

  const seededMills = [];

  for (const def of MILL_WORKFLOWS) {
    // 2. Find or create Mill (Unit) non-destructively
    let mill = await Unit.findOne({ code: def.millCode });
    if (!mill) {
      mill = await Unit.create({
        code: def.millCode,
        name: def.millName,
        millCategory: def.millCategory,
        isActive: true,
      });
    } else if (mill.millCategory !== def.millCategory) {
      mill.millCategory = def.millCategory;
      await mill.save();
    }

    // 3. Find or create Workflow
    let workflow = await Workflow.findOne({ mill: mill._id, code: def.workflowCode });
    if (!workflow) {
      workflow = await Workflow.create({
        mill: mill._id,
        code: def.workflowCode,
        name: def.workflowName,
        description: `Client workflow definition for ${def.millName}`,
        createdBy: actorId,
      });
    }

    // 4. Find or create Version 1 (PUBLISHED)
    let version = await WorkflowVersion.findOne({ workflow: workflow._id, versionNumber: 1 });
    if (!version) {
      version = await WorkflowVersion.create({
        workflow: workflow._id,
        mill: mill._id,
        versionNumber: 1,
        status: 'PUBLISHED',
        effectiveDate: new Date(),
        notes: 'Initial client-specified workflow version (verified routes active; uncertain/struck-out routes held inactive).',
        createdBy: actorId,
        approvedBy: actorId,
        approvedAt: new Date(),
        publishedAt: new Date(),
      });

      // 5. Insert Nodes
      const nodeDocs = await WorkflowNode.insertMany(
        def.nodes.map((n) => ({
          workflowVersion: version._id,
          mill: mill._id,
          nodeCode: n.nodeCode,
          label: n.label,
          machineNumber: n.machineNumber || null,
          nodeType: n.nodeType,
          clusterGroup: n.clusterGroup || 'GENERAL',
          stageOrder: n.stageOrder || 0,
          laneOrder: n.laneOrder || 0,
          clientNotes: n.clientNotes || null,
          isActive: n.isActive !== undefined ? n.isActive : true,
        }))
      );

      const nodeMap = new Map(nodeDocs.map((nd) => [nd.nodeCode, nd._id]));

      // 6. Insert Connections
      const connDocs = await WorkflowConnection.insertMany(
        def.connections.map((c) => ({
          workflowVersion: version._id,
          mill: mill._id,
          sourceNode: nodeMap.get(c.source),
          destinationNode: nodeMap.get(c.destination),
          connectionType: c.connectionType,
          allowedMaterialClassifications: c.allowedMaterialClassifications || [],
          materialLabel: c.materialLabel || null,
          routingCondition: c.routingCondition || null,
          clientStepRef: c.clientStepRef,
          isGroupConnection: !!c.isGroupConnection,
          groupLabel: c.groupLabel || null,
          isActive: c.isActive !== undefined ? c.isActive : true,
          verificationStatus: c.verificationStatus || 'VERIFIED',
          clarificationNote: c.clarificationNote || null,
        }))
      );

      // 7. Insert Clarification Register records
      if (def.clarifications?.length) {
        await WorkflowClarification.insertMany(
          def.clarifications.map((cl) => ({
            mill: mill._id,
            workflowVersion: version._id,
            clientStepRef: cl.clientStepRef,
            category: cl.category,
            title: cl.title,
            description: cl.description,
            affectedNodes: cl.affectedNodes || [],
            affectedConnections: connDocs
              .filter((cd) => cd.clientStepRef === cl.clientStepRef)
              .map((cd) => cd._id),
            status: cl.status || 'OPEN',
          }))
        );
      }
    }

    // 8. Link activeWorkflowVersion on mill if not set
    if (!mill.activeWorkflowVersion) {
      mill.activeWorkflowVersion = version._id;
      await mill.save();
    }

    seededMills.push({ mill, workflow, version });
  }

  return seededMills;
}

module.exports = { ensurePorwalWorkflowsSeeded };

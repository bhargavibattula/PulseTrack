const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { requireRole, requireUnitAccess } = require('../middleware/authorize');
const WorkflowVersion = require('../models/WorkflowVersion');
const WorkflowNode = require('../models/WorkflowNode');
const WorkflowClarification = require('../models/WorkflowClarification');
const ctrl = require('../controllers/workflowController');

const router = express.Router();
router.use(requireAuth);

const resolveVersionMill = async (req) => {
  const v = await WorkflowVersion.findById(req.params.versionId).select('mill').lean();
  return v?.mill;
};

const resolveNodeMill = async (req) => {
  const n = await WorkflowNode.findById(req.params.nodeId).select('mill').lean();
  return n?.mill;
};

const resolveClarificationMill = async (req) => {
  const c = await WorkflowClarification.findById(req.params.id).select('mill').lean();
  return c?.mill;
};

router.get('/mills', ctrl.listMills);
router.get('/mill/:millId/graph', requireUnitAccess(), ctrl.getMillGraph);
router.get('/mill/:millId/versions', requireUnitAccess(), ctrl.listVersions);
router.get('/mill/:millId/nodes/:nodeId/destinations', requireUnitAccess(), ctrl.getNodeDestinations);
router.get('/mill/:millId/nodes/:nodeId/details', requireUnitAccess(), ctrl.getNodeDetails);
router.get('/mill/:millId/clarifications', requireUnitAccess(), ctrl.listClarifications);

router.patch(
  '/nodes/:nodeId/status',
  requireRole('OPERATOR', 'SUPERVISOR', 'ADMIN'),
  requireUnitAccess(resolveNodeMill),
  ctrl.updateNodeManualStatus
);

// Workflow Administration (SUPERVISOR / ADMIN only — operators cannot modify workflows)
router.post(
  '/mill/:millId/versions/draft',
  requireRole('SUPERVISOR', 'ADMIN'),
  requireUnitAccess(),
  ctrl.createDraft
);
router.post(
  '/versions/:versionId/nodes',
  requireRole('SUPERVISOR', 'ADMIN'),
  requireUnitAccess(resolveVersionMill),
  ctrl.upsertDraftNode
);
router.post(
  '/versions/:versionId/connections',
  requireRole('SUPERVISOR', 'ADMIN'),
  requireUnitAccess(resolveVersionMill),
  ctrl.upsertDraftConnection
);
router.get(
  '/versions/:versionId/validate',
  requireRole('SUPERVISOR', 'ADMIN'),
  requireUnitAccess(resolveVersionMill),
  ctrl.validateVersion
);
router.post(
  '/versions/:versionId/submit',
  requireRole('SUPERVISOR', 'ADMIN'),
  requireUnitAccess(resolveVersionMill),
  ctrl.submitForApproval
);
router.post(
  '/versions/:versionId/publish',
  requireRole('SUPERVISOR', 'ADMIN'),
  requireUnitAccess(resolveVersionMill),
  ctrl.publishVersion
);
router.patch(
  '/clarifications/:id',
  requireRole('SUPERVISOR', 'ADMIN'),
  requireUnitAccess(resolveClarificationMill),
  ctrl.updateClarification
);

module.exports = router;

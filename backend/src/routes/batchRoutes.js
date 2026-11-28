const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { requireRole, requireUnitAccess, userHasMillAccess } = require('../middleware/authorize');
const ProductionBatch = require('../models/ProductionBatch');
const RejectionRecord = require('../models/RejectionRecord');
const { Errors } = require('../utils/errors');
const ctrl = require('../controllers/batchController');

const router = express.Router();
router.use(requireAuth);

const resolveBatchMill = async (req) => {
  const b = await ProductionBatch.findById(req.params.id).select('mill').lean();
  return b?.mill;
};

const resolveRejectionMill = async (req) => {
  const r = await RejectionRecord.findById(req.params.id).select('mill').lean();
  return r?.mill;
};

router.get('/', requireUnitAccess(), ctrl.listBatches);
router.post('/', requireRole('OPERATOR', 'SUPERVISOR', 'ADMIN'), requireUnitAccess(), ctrl.createBatch);

router.get('/mill/:millId/lots', requireUnitAccess(), ctrl.listAvailableLots);
router.get('/mill/:millId/rejections', requireUnitAccess(), ctrl.listRejections);
router.get('/mill/:millId/reprocessing', requireUnitAccess(), ctrl.listReprocessing);

router.patch(
  '/rejections/:id/disposal',
  requireRole('SUPERVISOR', 'ADMIN'),
  requireUnitAccess(resolveRejectionMill),
  ctrl.updateRejectionDisposal
);

router.get('/:id', async (req, res, next) => {
  try {
    const batch = await ProductionBatch.findById(req.params.id).select('mill').lean();
    if (!batch) return next(Errors.notFound('Production batch not found.'));
    if (!userHasMillAccess(req.user, batch.mill)) return next(Errors.unauthorizedUnit());
    return ctrl.getBatchById(req, res, next);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:id/events',
  requireRole('OPERATOR', 'SUPERVISOR', 'ADMIN'),
  requireUnitAccess(resolveBatchMill),
  ctrl.recordBatchEvent
);

module.exports = router;

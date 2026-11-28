const express = require('express');
const {
  intakeReport,
  inventoryReport,
  productionReport,
  dispatchReport,
  batchProductionReport,
  machineThroughputReport,
  rejectionAndReturnReport,
  intermediateInventoryReport,
} = require('../controllers/reportController');
const { requireAuth } = require('../middleware/auth');
const { requireRole, requireUnitAccess } = require('../middleware/authorize');

const router = express.Router();

router.use(requireAuth);
router.get('/intake', requireRole('SUPERVISOR', 'ADMIN'), requireUnitAccess(), intakeReport);
router.get('/inventory', requireRole('SUPERVISOR', 'ADMIN'), requireUnitAccess(), inventoryReport);
router.get('/production', requireRole('SUPERVISOR', 'ADMIN'), requireUnitAccess(), productionReport);
router.get('/dispatch', requireRole('SUPERVISOR', 'ADMIN'), requireUnitAccess(), dispatchReport);

router.get('/batches', requireRole('SUPERVISOR', 'OPERATOR', 'ADMIN'), requireUnitAccess(), batchProductionReport);
router.get('/machines', requireRole('SUPERVISOR', 'OPERATOR', 'ADMIN'), requireUnitAccess(), machineThroughputReport);
router.get('/rejections-returns', requireRole('SUPERVISOR', 'OPERATOR', 'ADMIN'), requireUnitAccess(), rejectionAndReturnReport);
router.get('/intermediate-inventory', requireRole('SUPERVISOR', 'OPERATOR', 'ADMIN'), requireUnitAccess(), intermediateInventoryReport);

module.exports = router;

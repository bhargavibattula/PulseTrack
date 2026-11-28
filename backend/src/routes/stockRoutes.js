const express = require('express');
const { getLocationStock, createAdjustment, reverseTransaction, getLedger } = require('../controllers/stockController');
const { requireAuth } = require('../middleware/auth');
const { requireRole, requireUnitAccess } = require('../middleware/authorize');

const router = express.Router();

router.use(requireAuth);

router.get('/ledger', requireRole('SUPERVISOR', 'OPERATOR', 'ADMIN'), requireUnitAccess(), getLedger);
router.get('/location/:locationId/material/:materialId', requireRole('SUPERVISOR', 'OPERATOR', 'ADMIN'), getLocationStock);
router.post('/adjustment', requireRole('SUPERVISOR', 'ADMIN'), createAdjustment);
router.post('/reverse', requireRole('SUPERVISOR', 'ADMIN'), reverseTransaction);

module.exports = router;

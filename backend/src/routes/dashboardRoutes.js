const express = require('express');
const { getSupervisorDashboard, getOperatorDashboard } = require('../controllers/dashboardController');
const { requireAuth } = require('../middleware/auth');
const { requireRole, requireUnitAccess } = require('../middleware/authorize');

const router = express.Router();

router.use(requireAuth);
router.get('/supervisor', requireRole('SUPERVISOR', 'ADMIN'), requireUnitAccess(), getSupervisorDashboard);
router.get('/operator', requireRole('OPERATOR', 'SUPERVISOR', 'ADMIN'), requireUnitAccess(), getOperatorDashboard);

module.exports = router;

const express = require('express');
const Unit = require('../models/Unit');
const Location = require('../models/Location');
const Material = require('../models/Material');
const Shift = require('../models/Shift');
const Process = require('../models/Process');
const WorkflowNode = require('../models/WorkflowNode');
const { requireAuth } = require('../middleware/auth');
const { userHasMillAccess } = require('../middleware/authorize');
const { Errors } = require('../utils/errors');
const { ok } = require('../utils/response');

const router = express.Router();
router.use(requireAuth);

// Get all active master data for dropdowns / selections scoped to selected mill
router.get('/all', async (req, res, next) => {
  try {
    const requestedMillId = req.query.millId || req.query.unitId || req.user.unit || null;
    if (requestedMillId && !userHasMillAccess(req.user, requestedMillId)) {
      return next(Errors.unauthorizedUnit('You are not authorized to access this mill.'));
    }

    const unitQuery = requestedMillId ? { unit: requestedMillId, isActive: true } : { isActive: true };
    const unitListQuery = { isActive: true };
    if (req.user.role !== 'ADMIN') {
      const allowed = new Set();
      if (req.user.unit) allowed.add(String(req.user.unit));
      (req.user.allowedMills || []).forEach((m) => allowed.add(String(m)));
      if (allowed.size > 0) unitListQuery._id = { $in: Array.from(allowed) };
    }

    const units = await Unit.find(unitListQuery)
      .populate('activeWorkflowVersion', 'versionNumber status')
      .sort({ name: 1 })
      .lean();

    const activeMill = units.find((u) => String(u._id) === String(requestedMillId)) || units[0] || null;
    const effectiveMillId = requestedMillId || activeMill?._id || null;

    const [locations, materials, shifts, processes, workflowNodes] = await Promise.all([
      Location.find(effectiveMillId ? { unit: effectiveMillId, isActive: true } : unitQuery).sort({ name: 1 }).lean(),
      Material.find({
        isActive: true,
        $or: [{ mill: null }, ...(effectiveMillId ? [{ mill: effectiveMillId }] : [])],
      }).sort({ name: 1 }).lean(),
      Shift.find({ isActive: true }).sort({ name: 1 }).lean(),
      Process.find(effectiveMillId ? { unit: effectiveMillId, isActive: true } : unitQuery).sort({ name: 1 }).lean(),
      activeMill?.activeWorkflowVersion?._id
        ? WorkflowNode.find({
          mill: activeMill._id,
          workflowVersion: activeMill.activeWorkflowVersion._id,
          isActive: true,
        })
          .sort({ stageOrder: 1, laneOrder: 1 })
          .lean()
        : Promise.resolve([]),
    ]);

    return ok(res, {
      units,
      mills: units,
      locations,
      materials,
      shifts,
      processes,
      workflowNodes,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/locations', async (req, res, next) => {
  try {
    const unitId = req.query.millId || req.query.unitId || req.user.unit;
    if (unitId && !userHasMillAccess(req.user, unitId)) {
      return next(Errors.unauthorizedUnit());
    }
    const filter = unitId ? { unit: unitId, isActive: true } : { isActive: true };
    const locations = await Location.find(filter).populate('unit').sort({ name: 1 }).lean();
    return ok(res, locations);
  } catch (error) {
    next(error);
  }
});

router.get('/materials', async (req, res, next) => {
  try {
    const materials = await Material.find({ isActive: true }).sort({ name: 1 }).lean();
    return ok(res, materials);
  } catch (error) {
    next(error);
  }
});

router.get('/processes', async (req, res, next) => {
  try {
    const unitId = req.query.millId || req.query.unitId || req.user.unit;
    if (unitId && !userHasMillAccess(req.user, unitId)) {
      return next(Errors.unauthorizedUnit());
    }
    const filter = unitId ? { unit: unitId, isActive: true } : { isActive: true };
    const processes = await Process.find(filter).sort({ name: 1 }).lean();
    return ok(res, processes);
  } catch (error) {
    next(error);
  }
});

module.exports = router;

const mongoose = require('mongoose');
const { ok } = require('../utils/response');
const { Errors } = require('../utils/errors');
const { toNumber, toScaledInt, fromScaledInt } = require('../utils/decimal');
const { computeIdleTime } = require('../services/idleTimeService');
const ProductionTransfer = require('../models/ProductionTransfer');
const StockTransaction = require('../models/StockTransaction');
const StockAdjustment = require('../models/StockAdjustment');
const Location = require('../models/Location');
const Material = require('../models/Material');
const AuditLog = require('../models/AuditLog');
const Unit = require('../models/Unit');
const ProductionBatch = require('../models/ProductionBatch');
const MaterialLot = require('../models/MaterialLot');
const BatchProcessingEvent = require('../models/BatchProcessingEvent');
const WorkflowNode = require('../models/WorkflowNode');
const WorkflowClarification = require('../models/WorkflowClarification');

async function computeMillOverview(millId) {
  const millObjId = new mongoose.Types.ObjectId(millId);
  const mill = await Unit.findById(millObjId).populate('activeWorkflowVersion').lean();

  const [batches, activeLots, recentEvents, openClarificationsCount, nodes] = await Promise.all([
    ProductionBatch.find({ mill: millObjId, status: { $ne: 'REVERSED' } }).lean(),
    MaterialLot.find({ mill: millObjId, status: { $in: ['AVAILABLE', 'RETURNED'] } })
      .populate('material currentNode', 'code name classification label nodeCode nodeType')
      .lean(),
    BatchProcessingEvent.find({ mill: millObjId })
      .populate('batch sourceNodes outputs.destinationNode outputs.material operator', 'batchNumber label code name')
      .sort({ created_at: -1 })
      .limit(10)
      .lean(),
    WorkflowClarification.countDocuments({ mill: millObjId, status: 'OPEN' }),
    mill?.activeWorkflowVersion
      ? WorkflowNode.find({ mill: millObjId, workflowVersion: mill.activeWorkflowVersion._id, isActive: true }).lean()
      : Promise.resolve([]),
  ]);

  let totalRawIntakeInt = 0;
  let wipInt = 0;
  let finishedOutputInt = 0;
  let rejectedInt = 0;
  let returnedInt = 0;
  let processLossInt = 0;
  let activeBatchesCount = 0;

  for (const b of batches) {
    totalRawIntakeInt += toScaledInt(b.initialQtyKg);
    wipInt += toScaledInt(b.currentWipQtyKg);
    finishedOutputInt += toScaledInt(b.finishedOutputQtyKg);
    rejectedInt += toScaledInt(b.rejectedQtyKg);
    returnedInt += toScaledInt(b.returnedQtyKg);
    processLossInt += toScaledInt(b.processLossQtyKg);
    if (b.status === 'ACTIVE') activeBatchesCount += 1;
  }

  let intermediateInventoryInt = 0;
  for (const lot of activeLots) {
    if (lot.currentNode?.nodeType !== 'INTAKE') {
      intermediateInventoryInt += toScaledInt(lot.remainingQtyKg);
    }
  }

  const totalRawIntakeKg = fromScaledInt(totalRawIntakeInt);
  const finishedOutputKg = fromScaledInt(finishedOutputInt);
  const yieldPct = totalRawIntakeInt > 0
    ? Math.round((finishedOutputKg / totalRawIntakeKg) * 10000) / 100
    : 0;

  return {
    mill,
    activeWorkflowVersion: mill?.activeWorkflowVersion || null,
    totalRawIntakeKg,
    activeBatchesCount,
    totalBatchesCount: batches.length,
    wipQtyKg: fromScaledInt(wipInt),
    intermediateInventoryKg: fromScaledInt(intermediateInventoryInt),
    finishedOutputKg,
    rejectedQtyKg: fromScaledInt(rejectedInt),
    returnedQtyKg: fromScaledInt(returnedInt),
    processLossQtyKg: fromScaledInt(processLossInt),
    yieldPct,
    openClarificationsCount,
    totalWorkflowNodes: nodes.length,
    recentBatchEvents: recentEvents.map((ev) => ({
      ...ev,
      inputQtyKg: toNumber(ev.inputQtyKg),
      rejectedQtyKg: toNumber(ev.rejectedQtyKg),
      processLossQtyKg: toNumber(ev.processLossQtyKg),
      returnedQtyKg: toNumber(ev.returnedQtyKg),
    })),
  };
}

async function computeUnitStockAndLocations(unitId) {
  const unitObjId = new mongoose.Types.ObjectId(unitId);

  const [locations, materials, stockAgg] = await Promise.all([
    Location.find({ unit: unitObjId, isActive: true }).sort({ name: 1 }).lean(),
    Material.find().lean(),
    StockTransaction.aggregate([
      { $match: { unit: unitObjId } },
      {
        $group: {
          _id: '$material',
          totalIn: { $sum: { $cond: [{ $eq: ['$direction', 'IN'] }, { $ifNull: ['$quantityDecimal', '$quantity'] }, 0] } },
          totalOut: { $sum: { $cond: [{ $eq: ['$direction', 'OUT'] }, { $ifNull: ['$quantityDecimal', '$quantity'] }, 0] } },
        },
      },
    ]),
  ]);

  const matMap = new Map(materials.map((m) => [String(m._id), m]));
  const stock = stockAgg
    .map((s) => {
      const mat = matMap.get(String(s._id));
      const netKg = Math.max(0, fromScaledInt(toScaledInt(s.totalIn) - toScaledInt(s.totalOut)));
      return {
        materialId: s._id,
        materialCode: mat?.code || 'UNKNOWN',
        materialName: mat?.name || 'Material',
        classification: mat?.classification || mat?.type || 'OTHER',
        unitOfMeasure: mat?.unitOfMeasure || 'KG',
        netQuantity: netKg,
        netQuantityTons: Math.round((netKg / 1000) * 100) / 100,
      };
    })
    .filter((s) => s.netQuantity > 0);

  const locStockAgg = locations.length
    ? await StockTransaction.aggregate([
        { $match: { location: { $in: locations.map((l) => l._id) } } },
        {
          $group: {
            _id: '$location',
            totalIn: { $sum: { $cond: [{ $eq: ['$direction', 'IN'] }, { $ifNull: ['$quantityDecimal', '$quantity'] }, 0] } },
            totalOut: { $sum: { $cond: [{ $eq: ['$direction', 'OUT'] }, { $ifNull: ['$quantityDecimal', '$quantity'] }, 0] } },
          },
        },
      ])
    : [];

  const locStockMap = new Map(
    locStockAgg.map((s) => [String(s._id), Math.max(0, fromScaledInt(toScaledInt(s.totalIn) - toScaledInt(s.totalOut)))])
  );

  const enrichedLocations = locations.map((loc) => {
    const { idleTimeMinutes, idleTimeFormatted } = computeIdleTime(loc.lastActivityAt);
    const currentQty = locStockMap.get(String(loc._id)) || 0;
    const capacity = loc.capacityKg || 50000;
    const fillPercentage = Math.min(100, Math.round((currentQty / capacity) * 100));

    return {
      ...loc,
      idleTimeMinutes,
      idleTimeFormatted,
      currentQuantityKg: currentQty,
      currentQuantityTons: Math.round((currentQty / 1000) * 100) / 100,
      fillPercentage,
      status: fillPercentage >= 90 ? 'FULL' : fillPercentage > 0 ? 'FILLING' : 'EMPTY',
    };
  });

  return { stock, enrichedLocations };
}

exports.getSupervisorDashboard = async (req, res, next) => {
  try {
    const unitId = req.targetMillId || req.query.millId || req.query.unitId || req.user.unit;
    if (!unitId) throw Errors.validation('Mill / Unit ID required for supervisor dashboard');

    const [
      { stock, enrichedLocations },
      millOverview,
      recentAdjustments,
      pendingYields,
      recentAuditLogs,
    ] = await Promise.all([
      computeUnitStockAndLocations(unitId),
      computeMillOverview(unitId),
      StockAdjustment.find({ unit: unitId })
        .populate('location workflowNode material createdBy')
        .sort({ created_at: -1 })
        .limit(5)
        .lean(),
      ProductionTransfer.find({ unit: unitId, status: 'PENDING_LAB' })
        .populate('process sourceLocation destinationLocation createdBy')
        .sort({ created_at: 1 })
        .limit(5)
        .lean(),
      AuditLog.find({ unit: unitId })
        .populate('user')
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
    ]);

    const totalStockKg = stock.reduce((sum, s) => sum + s.netQuantity, 0);
    const idleSilosCount = enrichedLocations.filter((l) => l.idleTimeMinutes != null && l.idleTimeMinutes > 480).length;

    return ok(res, {
      stock,
      siloStatus: enrichedLocations,
      recentAdjustments,
      exceptions: pendingYields,
      recentAuditLogs,
      millOverview,
      summary: {
        totalStockKg,
        totalStockTons: Math.round((totalStockKg / 1000) * 100) / 100,
        totalSilos: enrichedLocations.length,
        idleSilosCount,
        pendingYieldsCount: pendingYields.length,
        activeBatchesCount: millOverview.activeBatchesCount,
        totalRawIntakeKg: millOverview.totalRawIntakeKg,
        finishedOutputKg: millOverview.finishedOutputKg,
        rejectedQtyKg: millOverview.rejectedQtyKg,
        returnedQtyKg: millOverview.returnedQtyKg,
        yieldPct: millOverview.yieldPct,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.getOperatorDashboard = async (req, res, next) => {
  try {
    const unitId = req.targetMillId || req.query.millId || req.query.unitId || req.user.unit;
    if (!unitId) throw Errors.validation('Mill / Unit ID required for operator dashboard');

    const [
      { stock, enrichedLocations },
      millOverview,
      pendingLabEntries,
      recentEntries,
      activeBatches,
    ] = await Promise.all([
      computeUnitStockAndLocations(unitId),
      computeMillOverview(unitId),
      ProductionTransfer.find({ unit: unitId, status: 'PENDING_LAB' })
        .populate('process sourceLocation destinationLocation')
        .sort({ created_at: -1 })
        .limit(10)
        .lean(),
      StockTransaction.find({ unit: unitId })
        .populate('location workflowNode batch material')
        .sort({ created_at: -1 })
        .limit(10)
        .lean(),
      ProductionBatch.find({ mill: unitId, status: 'ACTIVE' })
        .populate('rawMaterial', 'code name classification')
        .sort({ created_at: -1 })
        .limit(10)
        .lean(),
    ]);

    return ok(res, {
      operationalStock: stock,
      pendingLabEntries,
      recentEntries: recentEntries.map((e) => ({
        ...e,
        quantity: toNumber(e.quantityDecimal || e.quantity),
      })),
      siloStatus: enrichedLocations,
      millOverview,
      activeBatches: activeBatches.map((b) => ({
        ...b,
        initialQtyKg: toNumber(b.initialQtyKg),
        currentWipQtyKg: toNumber(b.currentWipQtyKg),
        finishedOutputQtyKg: toNumber(b.finishedOutputQtyKg),
      })),
    });
  } catch (error) {
    next(error);
  }
};

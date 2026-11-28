const mongoose = require('mongoose');
const Intake = require('../models/Intake');
const Dispatch = require('../models/Dispatch');
const StockTransaction = require('../models/StockTransaction');
const ProductionTransfer = require('../models/ProductionTransfer');
const ProductionBatch = require('../models/ProductionBatch');
const BatchProcessingEvent = require('../models/BatchProcessingEvent');
const RejectionRecord = require('../models/RejectionRecord');
const ReprocessingRecord = require('../models/ReprocessingRecord');
const MaterialLot = require('../models/MaterialLot');
const { ok } = require('../utils/response');
const { toNumber, toScaledInt, fromScaledInt } = require('../utils/decimal');

function buildDateFilter(from, to, field = 'created_at') {
  if (!from && !to) return {};
  const range = {};
  if (from) range.$gte = new Date(from);
  if (to) range.$lte = new Date(to);
  return { [field]: range };
}

function sendCsvOrOk(req, res, filename, rows, headers) {
  if (req.query.format === 'csv') {
    const csvRows = [headers.join(',')];
    for (const row of rows) {
      csvRows.push(
        headers
          .map((h) => {
            const val = row[h] ?? '';
            const str = String(val).replace(/"/g, '""');
            return `"${str}"`;
          })
          .join(',')
      );
    }
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csvRows.join('\n'));
  }
  return ok(res, rows);
}

function resolveMillFilter(req) {
  const millId = req.targetMillId || req.query.millId || req.query.unit_id || req.query.unitId || req.user.unit;
  return millId ? new mongoose.Types.ObjectId(millId) : null;
}

async function intakeReport(req, res, next) {
  try {
    const match = { ...buildDateFilter(req.query.from, req.query.to, 'date') };
    const millId = resolveMillFilter(req);
    if (millId) match.unit = millId;

    const rows = await Intake.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$unit',
          totalGross: { $sum: '$grossWeightKg' },
          totalAdjusted: { $sum: '$adjustedNetWeightKg' },
          totalMoistureDeduction: { $sum: '$moistureDeductionKg' },
          count: { $sum: 1 },
        },
      },
    ]);
    return ok(res, rows);
  } catch (err) {
    next(err);
  }
}

async function inventoryReport(req, res, next) {
  try {
    const match = { ...buildDateFilter(req.query.from, req.query.to, 'created_at') };
    const millId = resolveMillFilter(req);
    if (millId) match.unit = millId;
    if (req.query.materialId) match.material = new mongoose.Types.ObjectId(req.query.materialId);

    const rows = await StockTransaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: { location: '$location', workflowNode: '$workflowNode', material: '$material' },
          totalIn: { $sum: { $cond: [{ $eq: ['$direction', 'IN'] }, { $ifNull: ['$quantityDecimal', '$quantity'] }, 0] } },
          totalOut: { $sum: { $cond: [{ $eq: ['$direction', 'OUT'] }, { $ifNull: ['$quantityDecimal', '$quantity'] }, 0] } },
          lastUpdated: { $max: '$created_at' },
        },
      },
    ]);

    const normalized = rows.map((r) => ({
      ...r,
      totalIn: toNumber(r.totalIn),
      totalOut: toNumber(r.totalOut),
      netQuantity: fromScaledInt(toScaledInt(r.totalIn) - toScaledInt(r.totalOut)),
    }));
    return ok(res, normalized);
  } catch (err) {
    next(err);
  }
}

async function productionReport(req, res, next) {
  try {
    const match = { ...buildDateFilter(req.query.from, req.query.to, 'created_at') };
    const millId = resolveMillFilter(req);
    if (millId) match.unit = millId;

    const rows = await ProductionTransfer.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$status',
          totalProcessedQty: { $sum: '$processingQty' },
          totalAdjustedQty: { $sum: '$adjustedInputQty' },
          count: { $sum: 1 },
        },
      },
    ]);
    return ok(res, rows);
  } catch (err) {
    next(err);
  }
}

async function dispatchReport(req, res, next) {
  try {
    const match = { ...buildDateFilter(req.query.from, req.query.to, 'date') };
    const millId = resolveMillFilter(req);
    if (millId) match.unit = millId;

    const rows = await Dispatch.aggregate([
      { $match: match },
      { $group: { _id: '$unit', totalDispatched: { $sum: '$quantityKg' }, count: { $sum: 1 } } },
    ]);
    return ok(res, rows);
  } catch (err) {
    next(err);
  }
}

/**
 * Comprehensive Porwal Agro batch/mill/material-balance report.
 * Never double-counts internal trolley/machine transfers as finished production output.
 */
async function batchProductionReport(req, res, next) {
  try {
    const filter = { ...buildDateFilter(req.query.from, req.query.to, 'created_at') };
    const millId = resolveMillFilter(req);
    if (millId) filter.mill = millId;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.batchId) filter._id = req.query.batchId;
    if (req.query.materialId) filter.rawMaterial = req.query.materialId;

    const batches = await ProductionBatch.find(filter)
      .populate('mill rawMaterial workflowVersion', 'name code classification versionNumber')
      .sort({ created_at: -1 })
      .lean();

    const rows = batches.map((b) => {
      const initialQtyKg = toNumber(b.initialQtyKg);
      const additionalInputQtyKg = toNumber(b.additionalInputQtyKg);
      const finishedOutputQtyKg = toNumber(b.finishedOutputQtyKg);
      const currentWipQtyKg = toNumber(b.currentWipQtyKg);
      const rejectedQtyKg = toNumber(b.rejectedQtyKg);
      const processLossQtyKg = toNumber(b.processLossQtyKg);
      const returnedQtyKg = toNumber(b.returnedQtyKg);
      const totalInput = initialQtyKg + additionalInputQtyKg;

      return {
        batchId: String(b._id),
        batchNumber: b.batchNumber,
        millName: b.mill?.name || '',
        millCode: b.mill?.code || '',
        workflowVersion: b.workflowVersion?.versionNumber || 1,
        materialName: b.rawMaterial?.name || '',
        status: b.status,
        initialQtyKg,
        additionalInputQtyKg,
        finishedOutputQtyKg,
        currentWipQtyKg,
        rejectedQtyKg,
        processLossQtyKg,
        returnedQtyKg,
        yieldPct: totalInput > 0 ? Math.round((finishedOutputQtyKg / totalInput) * 10000) / 100 : 0,
        rejectionPct: totalInput > 0 ? Math.round((rejectedQtyKg / totalInput) * 10000) / 100 : 0,
        createdAt: b.created_at,
      };
    });

    return sendCsvOrOk(req, res, 'porwal-batch-production-report.csv', rows, [
      'batchNumber',
      'millCode',
      'materialName',
      'status',
      'initialQtyKg',
      'additionalInputQtyKg',
      'finishedOutputQtyKg',
      'currentWipQtyKg',
      'rejectedQtyKg',
      'processLossQtyKg',
      'returnedQtyKg',
      'yieldPct',
      'rejectionPct',
      'createdAt',
    ]);
  } catch (err) {
    next(err);
  }
}

async function machineThroughputReport(req, res, next) {
  try {
    const match = {
      isReversed: false,
      ...buildDateFilter(req.query.from, req.query.to, 'created_at'),
    };
    const millId = resolveMillFilter(req);
    if (millId) match.mill = millId;

    const events = await BatchProcessingEvent.find(match)
      .populate('outputs.destinationNode outputs.material', 'nodeCode label machineNumber nodeType code name classification')
      .lean();

    const byNode = new Map();
    for (const ev of events) {
      for (const out of ev.outputs || []) {
        const node = out.destinationNode;
        if (!node) continue;
        if (req.query.nodeType && node.nodeType !== req.query.nodeType) continue;
        if (req.query.machineId && String(node._id) !== String(req.query.machineId)) continue;

        const key = String(node._id);
        if (!byNode.has(key)) {
          byNode.set(key, {
            nodeId: key,
            nodeCode: node.nodeCode,
            label: node.label,
            machineNumber: node.machineNumber,
            nodeType: node.nodeType,
            totalReceivedInt: 0,
            eventCount: 0,
          });
        }
        const entry = byNode.get(key);
        entry.totalReceivedInt += toScaledInt(out.qtyKg);
        entry.eventCount += 1;
      }
    }

    const rows = Array.from(byNode.values()).map((r) => ({
      nodeId: r.nodeId,
      nodeCode: r.nodeCode,
      label: r.label,
      machineNumber: r.machineNumber || '',
      nodeType: r.nodeType,
      totalReceivedKg: fromScaledInt(r.totalReceivedInt),
      eventCount: r.eventCount,
    }));

    return sendCsvOrOk(req, res, 'porwal-machine-throughput.csv', rows, [
      'nodeCode',
      'label',
      'machineNumber',
      'nodeType',
      'totalReceivedKg',
      'eventCount',
    ]);
  } catch (err) {
    next(err);
  }
}

async function rejectionAndReturnReport(req, res, next) {
  try {
    const filter = { ...buildDateFilter(req.query.from, req.query.to, 'created_at') };
    const millId = resolveMillFilter(req);
    if (millId) filter.mill = millId;
    if (req.query.batchId) filter.batch = req.query.batchId;

    const [rejections, returns] = await Promise.all([
      RejectionRecord.find(filter)
        .populate('batch originatingNode destinationNode material', 'batchNumber label machineNumber code name')
        .sort({ created_at: -1 })
        .lean(),
      ReprocessingRecord.find(filter)
        .populate('batch originatingNode destinationNode material', 'batchNumber label machineNumber code name')
        .sort({ created_at: -1 })
        .lean(),
    ]);

    return ok(res, {
      rejections: rejections.map((r) => ({ ...r, quantityKg: toNumber(r.quantityKg) })),
      returns: returns.map((r) => ({ ...r, quantityKg: toNumber(r.quantityKg) })),
    });
  } catch (err) {
    next(err);
  }
}

async function intermediateInventoryReport(req, res, next) {
  try {
    const filter = { status: { $in: ['AVAILABLE', 'RETURNED'] } };
    const millId = resolveMillFilter(req);
    if (millId) filter.mill = millId;
    if (req.query.materialId) filter.material = req.query.materialId;

    const lots = await MaterialLot.find(filter)
      .populate('mill batch currentNode material', 'name code batchNumber label machineNumber nodeType classification')
      .sort({ created_at: -1 })
      .lean();

    const rows = lots.map((l) => ({
      lotNumber: l.lotNumber,
      batchNumber: l.batch?.batchNumber || '',
      millCode: l.mill?.code || '',
      nodeLabel: l.currentNode?.label || '',
      nodeType: l.currentNode?.nodeType || '',
      materialName: l.material?.name || '',
      classification: l.material?.classification || '',
      remainingQtyKg: toNumber(l.remainingQtyKg),
      status: l.status,
    }));

    return sendCsvOrOk(req, res, 'porwal-intermediate-inventory.csv', rows, [
      'lotNumber',
      'batchNumber',
      'millCode',
      'nodeLabel',
      'nodeType',
      'materialName',
      'classification',
      'remainingQtyKg',
      'status',
    ]);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  intakeReport,
  inventoryReport,
  productionReport,
  dispatchReport,
  batchProductionReport,
  machineThroughputReport,
  rejectionAndReturnReport,
  intermediateInventoryReport,
};

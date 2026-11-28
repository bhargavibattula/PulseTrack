const StockTransaction = require('../models/StockTransaction');
const { getCurrentStock, recordStockAdjustment, reverseStockTransaction } = require('../services/stockEngine');
const { ok, created } = require('../utils/response');
const { Errors } = require('../utils/errors');
const { toNumber } = require('../utils/decimal');
const { writeAudit } = require('../services/auditService');

exports.getLocationStock = async (req, res, next) => {
  try {
    const { locationId, materialId } = req.params;
    const isWorkflowNode = req.query.isWorkflowNode === 'true';
    const stockQty = await getCurrentStock(locationId, materialId, null, { isWorkflowNode });
    return ok(res, { locationId, materialId, stockQty });
  } catch (error) {
    next(error);
  }
};

exports.createAdjustment = async (req, res, next) => {
  try {
    const { unitId, millId, locationId, workflowNodeId, materialId, materialLotId, direction, quantity, reason } = req.body;

    if (!reason || reason.trim() === '') {
      throw Errors.validation('Reason is mandatory for explicit stock adjustments');
    }
    if (!locationId && !workflowNodeId) {
      throw Errors.validation('locationId or workflowNodeId is required.');
    }

    const adjustment = await recordStockAdjustment({
      unit: millId || unitId || req.user.unit || null,
      location: locationId || null,
      workflowNode: workflowNodeId || null,
      materialLot: materialLotId || null,
      material: materialId,
      direction,
      quantity,
      reason,
      createdBy: req.user.id,
    });

    await writeAudit({
      userId: req.user.id,
      action: 'STOCK_ADJUSTMENT',
      entityType: 'StockAdjustment',
      entityId: adjustment._id,
      newValue: {
        locationId,
        workflowNodeId,
        materialId,
        direction,
        quantity,
        reason,
      },
      unitId: adjustment.unit,
      reason,
    });

    return created(res, adjustment);
  } catch (error) {
    next(error);
  }
};

exports.reverseTransaction = async (req, res, next) => {
  try {
    const { transactionId, reason, idempotencyKey } = req.body;
    if (!transactionId) throw Errors.validation('transactionId is required.');
    if (!reason || reason.trim() === '') {
      throw Errors.validation('Mandatory reason is required to reverse a transaction.');
    }

    const result = await reverseStockTransaction({
      transactionId,
      reason,
      userId: req.user.id,
      idempotencyKey: idempotencyKey || null,
    });

    await writeAudit({
      userId: req.user.id,
      action: 'STOCK_TRANSACTION_REVERSED',
      entityType: 'StockTransaction',
      entityId: result.reversal._id,
      previousValue: { reversedTransactionId: result.original._id },
      newValue: { reversalTransactionId: result.reversal._id, reason },
      unitId: result.original.unit,
      reason,
    });

    return created(res, result);
  } catch (error) {
    next(error);
  }
};

exports.getLedger = async (req, res, next) => {
  try {
    const unitId = req.targetMillId || req.query.millId || req.query.unitId || req.user.unit;
    const query = {};
    if (unitId) query.unit = unitId;
    if (req.query.locationId) query.location = req.query.locationId;
    if (req.query.workflowNodeId) query.workflowNode = req.query.workflowNodeId;
    if (req.query.batchId) query.batch = req.query.batchId;
    if (req.query.materialId) query.material = req.query.materialId;
    if (req.query.transactionType) query.transactionType = req.query.transactionType;
    if (req.query.from || req.query.to) {
      query.created_at = {};
      if (req.query.from) query.created_at.$gte = new Date(req.query.from);
      if (req.query.to) query.created_at.$lte = new Date(req.query.to);
    }

    const transactions = await StockTransaction.find(query)
      .populate('location workflowNode batch materialLot material createdBy unit')
      .sort({ created_at: -1 })
      .limit(req.query.limit ? parseInt(req.query.limit, 10) : 100)
      .lean();

    return ok(
      res,
      transactions.map((tx) => ({
        ...tx,
        quantity: toNumber(tx.quantityDecimal || tx.quantity),
      }))
    );
  } catch (error) {
    next(error);
  }
};

const mongoose = require('mongoose');
const StockTransaction = require('../models/StockTransaction');
const StockAdjustment = require('../models/StockAdjustment');
const Location = require('../models/Location');
const WorkflowNode = require('../models/WorkflowNode');
const { Errors } = require('../utils/errors');
const { toNumber, toScaledInt, fromScaledInt, toDecimal128 } = require('../utils/decimal');

/**
 * Calculates current stock dynamically from the authoritative StockTransaction ledger
 * (plus any legacy StockAdjustment records without a linked StockTransaction).
 */
const getCurrentStock = async (locationOrNodeId, materialId, session = null, options = {}) => {
  const { isWorkflowNode = false } = options;
  const targetId = new mongoose.Types.ObjectId(locationOrNodeId);
  const matId = new mongoose.Types.ObjectId(materialId);

  const matchField = isWorkflowNode ? 'workflowNode' : 'location';
  const txQuery = StockTransaction.aggregate([
    { $match: { [matchField]: targetId, material: matId } },
    {
      $group: {
        _id: null,
        totalIn: {
          $sum: {
            $cond: [
              { $eq: ['$direction', 'IN'] },
              { $ifNull: ['$quantityDecimal', '$quantity'] },
              0,
            ],
          },
        },
        totalOut: {
          $sum: {
            $cond: [
              { $eq: ['$direction', 'OUT'] },
              { $ifNull: ['$quantityDecimal', '$quantity'] },
              0,
            ],
          },
        },
      },
    },
  ]);
  if (session) txQuery.session(session);
  const txResult = await txQuery;

  const txInInt = toScaledInt(txResult[0]?.totalIn || 0);
  const txOutInt = toScaledInt(txResult[0]?.totalOut || 0);

  // Legacy compatibility: include StockAdjustments created before adjustments were unified into StockTransaction
  const adjQuery = StockAdjustment.aggregate([
    { $match: { [matchField]: targetId, material: matId, stockTransaction: null } },
    {
      $group: {
        _id: null,
        totalIn: { $sum: { $cond: [{ $eq: ['$direction', 'IN'] }, '$quantity', 0] } },
        totalOut: { $sum: { $cond: [{ $eq: ['$direction', 'OUT'] }, '$quantity', 0] } },
      },
    },
  ]);
  if (session) adjQuery.session(session);
  const adjResult = await adjQuery;

  const adjInInt = toScaledInt(adjResult[0]?.totalIn || 0);
  const adjOutInt = toScaledInt(adjResult[0]?.totalOut || 0);

  return fromScaledInt(txInInt - txOutInt + (adjInInt - adjOutInt));
};

/**
 * Validates sufficient available stock before any outbound movement.
 */
const validateSufficientStock = async (locationOrNodeId, materialId, requiredQuantity, session, options = {}) => {
  const currentStock = await getCurrentStock(locationOrNodeId, materialId, session, options);
  if (toScaledInt(currentStock) < toScaledInt(requiredQuantity)) {
    throw Errors.insufficientInventory(currentStock, toNumber(requiredQuantity));
  }
  return currentStock;
};

/**
 * Records atomic stock movements with idempotency, fixed-precision quantities,
 * negative-stock prevention, and Location / WorkflowNode activity timestamp updates.
 */
const recordStockTransactions = async (transactions, existingSession = null) => {
  const session = existingSession || (await mongoose.startSession());
  const isInternal = !existingSession;
  if (isInternal) session.startTransaction();

  try {
    const createdTransactions = [];
    const now = new Date();

    for (const tx of transactions) {
      const qtyNum = toNumber(tx.quantity);
      if (qtyNum <= 0) {
        throw Errors.validation('Stock transaction quantity must be positive.');
      }

      if (tx.idempotencyKey) {
        const existing = await StockTransaction.findOne({ idempotencyKey: tx.idempotencyKey }).session(session);
        if (existing) {
          throw Errors.duplicateSubmission(`Duplicate stock transaction key: ${tx.idempotencyKey}`);
        }
      }

      if (tx.direction === 'OUT') {
        const isNode = Boolean(tx.workflowNode && !tx.location);
        const targetId = isNode ? tx.workflowNode : tx.location;
        if (targetId) {
          await validateSufficientStock(targetId, tx.material, qtyNum, session, { isWorkflowNode: isNode });
        }
      }

      const newTx = new StockTransaction({
        ...tx,
        quantity: qtyNum,
        quantityDecimal: toDecimal128(qtyNum),
      });
      await newTx.save({ session });
      createdTransactions.push(newTx);

      if (tx.location) {
        await Location.findByIdAndUpdate(tx.location, { lastActivityAt: now }, { session });
      }
      if (tx.workflowNode) {
        await WorkflowNode.findByIdAndUpdate(tx.workflowNode, { lastActivityAt: now }, { session });
      }
    }

    if (isInternal) await session.commitTransaction();
    return createdTransactions;
  } catch (error) {
    if (isInternal) await session.abortTransaction();
    throw error;
  } finally {
    if (isInternal) session.endSession();
  }
};

/**
 * Records an explicit audited stock adjustment and posts a matching StockTransaction
 * atomically so ledger balances, silos, and dashboards remain consistent.
 */
const recordStockAdjustment = async (adjustmentData) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const qtyNum = toNumber(adjustmentData.quantity);
    if (qtyNum <= 0) {
      throw Errors.validation('Adjustment quantity must be positive.');
    }

    let unitId = adjustmentData.unit || null;
    if (!unitId && adjustmentData.location) {
      const loc = await Location.findById(adjustmentData.location).session(session);
      unitId = loc?.unit || null;
    }
    if (!unitId && adjustmentData.workflowNode) {
      const node = await WorkflowNode.findById(adjustmentData.workflowNode).session(session);
      unitId = node?.mill || null;
    }
    if (!unitId) {
      throw Errors.validation('Unable to resolve unit/mill for stock adjustment.');
    }

    const isNode = Boolean(adjustmentData.workflowNode && !adjustmentData.location);
    const targetId = isNode ? adjustmentData.workflowNode : adjustmentData.location;
    if (adjustmentData.direction === 'OUT' && targetId) {
      await validateSufficientStock(targetId, adjustmentData.material, qtyNum, session, { isWorkflowNode: isNode });
    }

    const newAdj = new StockAdjustment({
      ...adjustmentData,
      unit: unitId,
      quantity: qtyNum,
      quantityDecimal: toDecimal128(qtyNum),
    });
    await newAdj.save({ session });

    const [tx] = await recordStockTransactions(
      [
        {
          unit: unitId,
          location: adjustmentData.location || null,
          workflowNode: adjustmentData.workflowNode || null,
          materialLot: adjustmentData.materialLot || null,
          material: adjustmentData.material,
          direction: adjustmentData.direction,
          quantity: qtyNum,
          transactionType: 'ADJUSTMENT',
          referenceType: 'StockAdjustment',
          referenceId: newAdj._id,
          reason: adjustmentData.reason,
          createdBy: adjustmentData.createdBy,
        },
      ],
      session
    );

    newAdj.stockTransaction = tx._id;
    await newAdj.save({ session });

    await session.commitTransaction();
    return newAdj;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

/**
 * Reverses a confirmed StockTransaction via an offsetting REVERSAL transaction
 * (never mutates or deletes the original transaction).
 */
const reverseStockTransaction = async ({ transactionId, reason, userId, idempotencyKey = null }) => {
  if (!reason || reason.trim() === '') {
    throw Errors.validation('Reason is mandatory to reverse a stock transaction.');
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const orig = await StockTransaction.findById(transactionId).session(session);
    if (!orig) throw Errors.notFound('Original stock transaction not found.');
    if (orig.isReversed) throw Errors.conflict('Transaction has already been reversed.');

    const reverseDirection = orig.direction === 'IN' ? 'OUT' : 'IN';
    const qtyNum = toNumber(orig.quantityDecimal || orig.quantity);

    const [reversalTx] = await recordStockTransactions(
      [
        {
          unit: orig.unit,
          location: orig.location,
          workflowNode: orig.workflowNode,
          workflowConnection: orig.workflowConnection,
          batch: orig.batch,
          materialLot: orig.materialLot,
          material: orig.material,
          direction: reverseDirection,
          quantity: qtyNum,
          transactionType: 'REVERSAL',
          referenceType: 'StockTransactionReversal',
          referenceId: orig._id,
          reversalOfTransaction: orig._id,
          reason,
          idempotencyKey,
          createdBy: userId,
        },
      ],
      session
    );

    orig.isReversed = true;
    await orig.save({ session });

    await session.commitTransaction();
    return { original: orig, reversal: reversalTx };
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

module.exports = {
  getCurrentStock,
  validateSufficientStock,
  recordStockTransactions,
  recordStockAdjustment,
  reverseStockTransaction,
};

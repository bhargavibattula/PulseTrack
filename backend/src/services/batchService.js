const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');
const ProductionBatch = require('../models/ProductionBatch');
const MaterialLot = require('../models/MaterialLot');
const BatchProcessingEvent = require('../models/BatchProcessingEvent');
const RejectionRecord = require('../models/RejectionRecord');
const ReprocessingRecord = require('../models/ReprocessingRecord');
const WorkflowNode = require('../models/WorkflowNode');
const Material = require('../models/Material');
const StockTransaction = require('../models/StockTransaction');
const { Errors } = require('../utils/errors');
const { toNumber, toScaledInt, fromScaledInt, toDecimal128 } = require('../utils/decimal');
const { calculateMoistureAdjustedQuantity } = require('./moistureService');
const { getActiveWorkflowVersion, validateWorkflowConnection } = require('./workflowEngineService');
const { recordStockTransactions } = require('./stockEngine');
const { writeAudit } = require('./auditService');

function generateCode(prefix) {
  const ts = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
  const rand = uuidv4().slice(0, 6).toUpperCase();
  return `${prefix}-${ts}-${rand}`;
}

/**
 * Starts a new ProductionBatch at an INTAKE node (or specified intake node)
 * and creates the initial MaterialLot + StockTransaction atomically.
 */
async function createBatchFromIntake({
  millId,
  rawMaterialId,
  initialQtyKg,
  batchNumber = null,
  intakeNodeId = null,
  intakeRef = null,
  moisturePct = null,
  notes = null,
  idempotencyKey = null,
  userId,
}) {
  const qtyNum = toNumber(initialQtyKg);
  if (qtyNum <= 0) throw Errors.validation('Initial batch quantity must be positive.');

  if (idempotencyKey) {
    const dup = await BatchProcessingEvent.findOne({ idempotencyKey }).lean();
    if (dup) throw Errors.duplicateSubmission('Duplicate batch intake submission.');
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { mill, version } = await getActiveWorkflowVersion(millId, session);

    const material = await Material.findById(rawMaterialId).session(session);
    if (!material || !material.isActive) {
      throw Errors.validation('Invalid or inactive raw material.');
    }

    let intakeNode;
    if (intakeNodeId) {
      intakeNode = await WorkflowNode.findById(intakeNodeId).session(session);
    } else {
      intakeNode = await WorkflowNode.findOne({
        mill: mill._id,
        workflowVersion: version._id,
        nodeType: 'INTAKE',
        isActive: true,
      }).session(session);
    }
    if (!intakeNode || String(intakeNode.mill) !== String(mill._id)) {
      throw Errors.validation('Valid active INTAKE node not found for this mill.');
    }

    let effectiveQty = qtyNum;
    if (moisturePct != null && moisturePct > 10) {
      effectiveQty = calculateMoistureAdjustedQuantity(qtyNum, moisturePct);
    }

    const finalBatchNumber = batchNumber || generateCode(mill.code.slice(0, 6));
    const lotNumber = generateCode('LOT');

    const [batch] = await ProductionBatch.create(
      [
        {
          batchNumber: finalBatchNumber,
          mill: mill._id,
          workflowVersion: version._id,
          rawMaterial: material._id,
          intakeRef: intakeRef || null,
          initialQtyKg: toDecimal128(effectiveQty),
          currentWipQtyKg: toDecimal128(effectiveQty),
          createdBy: userId,
          notes,
        },
      ],
      { session }
    );

    const [lot] = await MaterialLot.create(
      [
        {
          lotNumber,
          mill: mill._id,
          batch: batch._id,
          contributingBatches: [batch._id],
          parentLotIds: [],
          workflowVersion: version._id,
          currentNode: intakeNode._id,
          material: material._id,
          initialQtyKg: toDecimal128(effectiveQty),
          remainingQtyKg: toDecimal128(effectiveQty),
          unitOfMeasure: material.unitOfMeasure || 'KG',
          status: 'AVAILABLE',
          createdBy: userId,
        },
      ],
      { session }
    );

    const [event] = await BatchProcessingEvent.create(
      [
        {
          mill: mill._id,
          batch: batch._id,
          workflowVersion: version._id,
          eventType: 'INTAKE',
          sourceNodes: [],
          sourceLots: [],
          inputQtyKg: toDecimal128(effectiveQty),
          outputs: [
            {
              destinationNode: intakeNode._id,
              targetLot: lot._id,
              material: material._id,
              qtyKg: toDecimal128(effectiveQty),
              outputKind: 'NORMAL',
            },
          ],
          moisturePct,
          remarks: notes || 'Raw material batch intake',
          idempotencyKey: idempotencyKey || undefined,
          operator: userId,
        },
      ],
      { session }
    );

    await recordStockTransactions(
      [
        {
          unit: mill._id,
          workflowNode: intakeNode._id,
          batch: batch._id,
          materialLot: lot._id,
          material: material._id,
          direction: 'IN',
          quantity: effectiveQty,
          transactionType: 'INTAKE',
          referenceType: 'BatchProcessingEvent',
          referenceId: event._id,
          idempotencyKey: idempotencyKey ? `${idempotencyKey}-IN` : undefined,
          createdBy: userId,
        },
      ],
      session
    );

    await writeAudit(
      {
        userId,
        action: 'BATCH_CREATED',
        entityType: 'ProductionBatch',
        entityId: batch._id,
        newValue: {
          batchNumber: batch.batchNumber,
          lotNumber: lot.lotNumber,
          effectiveQtyKg: effectiveQty,
          moisturePct,
        },
        unitId: mill._id,
      },
      session
    );

    await session.commitTransaction();
    return { batch, lot, event };
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
}

/**
 * Executes a workflow-validated material transfer, split, merge, separation,
 * sorting, polishing, rejection, or return/reprocessing event atomically.
 *
 * Enforces:
 * - Sufficient source lot quantity & negative-inventory guard
 * - Active, VERIFIED workflow connection between every source node -> destination node
 * - Material classification allowed on the workflow connection
 * - Exact material balance: sum(sourceLots) + sum(additionalInputs) === sum(outputs) + processLossQtyKg
 * - Idempotency & full split/merge genealogy
 */
async function executeBatchEvent({
  millId,
  batchId,
  sourceLots = [], // [{ lotId, qtyKg }]
  outputs = [],    // [{ destinationNodeId, materialId, qtyKg, outputKind, reason }]
  additionalInputs = [], // [{ materialId, qtyKg, note }]
  processLossQtyKg = 0,
  eventType = 'TRANSFER',
  moisturePct = null,
  remarks = null,
  idempotencyKey = null,
  userId,
}) {
  if (!sourceLots.length) throw Errors.validation('At least one source lot is required.');
  if (!outputs.length && toScaledInt(processLossQtyKg) <= 0) {
    throw Errors.validation('At least one destination output (or process loss) is required.');
  }

  if (idempotencyKey) {
    const existing = await BatchProcessingEvent.findOne({ idempotencyKey }).lean();
    if (existing) throw Errors.duplicateSubmission('This production event was already submitted.');
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const primaryBatch = await ProductionBatch.findById(batchId).session(session);
    if (!primaryBatch) throw Errors.notFound('Production batch not found.');
    if (String(primaryBatch.mill) !== String(millId)) {
      throw Errors.unauthorizedUnit('Batch does not belong to the selected mill.');
    }
    if (primaryBatch.status === 'REVERSED') {
      throw Errors.invalidStateTransition('Cannot process a reversed batch.');
    }

    const workflowVersionId = primaryBatch.workflowVersion;

    // 1. Load & lock/validate all source lots
    const loadedSources = [];
    const contributingBatchIds = new Set([String(primaryBatch._id)]);
    let totalInputInt = 0;

    for (const src of sourceLots) {
      const reqQtyInt = toScaledInt(src.qtyKg);
      if (reqQtyInt <= 0) throw Errors.validation('Source lot quantity must be positive.');

      const lot = await MaterialLot.findById(src.lotId).session(session);
      if (!lot) throw Errors.notFound(`Material lot ${src.lotId} not found.`);
      if (String(lot.mill) !== String(millId)) {
        throw Errors.unauthorizedUnit('Source lot belongs to a different mill.');
      }
      if (!['AVAILABLE', 'RETURNED'].includes(lot.status)) {
        throw Errors.validation(`Source lot ${lot.lotNumber} is ${lot.status} and cannot be transferred.`);
      }

      const availInt = toScaledInt(lot.remainingQtyKg);
      if (availInt < reqQtyInt) {
        throw Errors.insufficientInventory(fromScaledInt(availInt), fromScaledInt(reqQtyInt));
      }

      totalInputInt += reqQtyInt;
      contributingBatchIds.add(String(lot.batch));
      (lot.contributingBatches || []).forEach((b) => contributingBatchIds.add(String(b)));

      loadedSources.push({
        lot,
        reqQtyInt,
        reqQtyNum: fromScaledInt(reqQtyInt),
      });
    }

    // Add optional additional inputs (e.g., oil addition)
    let addInputInt = 0;
    const addInputDocs = [];
    for (const ai of additionalInputs || []) {
      const aiInt = toScaledInt(ai.qtyKg);
      if (aiInt <= 0) throw Errors.validation('Additional input quantity must be positive.');
      addInputInt += aiInt;
      addInputDocs.push({
        material: ai.materialId,
        qtyKg: toDecimal128(fromScaledInt(aiInt)),
        note: ai.note || null,
      });
    }

    // 2. Validate outputs & material balance
    let totalOutputsInt = 0;
    for (const out of outputs) {
      const outInt = toScaledInt(out.qtyKg);
      if (outInt <= 0) throw Errors.validation('Output quantity must be positive.');
      totalOutputsInt += outInt;
    }

    const lossInt = toScaledInt(processLossQtyKg || 0);
    if (lossInt < 0) throw Errors.validation('Process loss cannot be negative.');

    const totalAvailableInt = totalInputInt + addInputInt;
    const totalAccountedInt = totalOutputsInt + lossInt;
    if (totalAvailableInt !== totalAccountedInt) {
      throw Errors.validation(
        `Material balance mismatch: input (${fromScaledInt(totalAvailableInt)} kg) != outputs + loss (${fromScaledInt(totalAccountedInt)} kg).`
      );
    }

    // 3. Validate workflow connections for every (sourceNode -> destinationNode, material)
    const validatedOutputs = [];
    for (const out of outputs) {
      // Every source lot's currentNode must have a verified connection to this destinationNode
      let matchedConnection = null;
      let destNode = null;
      let outMaterial = null;

      for (const src of loadedSources) {
        const res = await validateWorkflowConnection({
          millId,
          workflowVersionId,
          sourceNodeId: src.lot.currentNode,
          destinationNodeId: out.destinationNodeId,
          materialId: out.materialId,
          session,
        });
        matchedConnection = res.connection;
        destNode = res.destinationNode;
        outMaterial = res.material;
      }

      validatedOutputs.push({
        raw: out,
        qtyNum: toNumber(out.qtyKg),
        qtyInt: toScaledInt(out.qtyKg),
        connection: matchedConnection,
        destNode,
        material: outMaterial,
      });
    }

    // 4. Debit source lots & prepare OUT stock transactions
    const stockTxs = [];
    const parentLotIds = loadedSources.map((s) => s.lot._id);
    const sourceLotSnapshots = [];
    const sourceNodeIds = [];

    for (let i = 0; i < loadedSources.length; i++) {
      const { lot, reqQtyInt, reqQtyNum } = loadedSources[i];
      const newRemInt = toScaledInt(lot.remainingQtyKg) - reqQtyInt;
      lot.remainingQtyKg = toDecimal128(fromScaledInt(newRemInt));

      if (newRemInt === 0) {
        lot.status = outputs.length > 1 ? 'SPLIT' : loadedSources.length > 1 ? 'MERGED' : 'CONSUMED';
      }
      await lot.save({ session });

      sourceNodeIds.push(lot.currentNode);
      sourceLotSnapshots.push({
        lot: lot._id,
        material: lot.material,
        qtyKg: toDecimal128(reqQtyNum),
      });

      stockTxs.push({
        unit: millId,
        workflowNode: lot.currentNode,
        batch: lot.batch,
        materialLot: lot._id,
        material: lot.material,
        direction: 'OUT',
        quantity: reqQtyNum,
        transactionType: eventType === 'REJECTION' ? 'REJECTION' : eventType === 'RETURN' ? 'RETURN' : 'TRANSFER',
        referenceType: 'BatchProcessingEvent',
        referenceId: primaryBatch._id, // updated to event._id below
        idempotencyKey: idempotencyKey ? `${idempotencyKey}-OUT-${i}` : undefined,
        createdBy: userId,
      });
    }

    // 5. Create target MaterialLots + Rejection/Reprocessing records
    const eventOutputs = [];
    const createdLots = [];
    let finishedAddedInt = 0;
    let rejectedAddedInt = 0;
    let returnedAddedInt = 0;

    const eventId = new mongoose.Types.ObjectId();
    // Link OUT transactions to the generated eventId
    stockTxs.forEach((tx) => {
      tx.referenceId = eventId;
    });

    for (let j = 0; j < validatedOutputs.length; j++) {
      const vo = validatedOutputs[j];
      const outKind =
        vo.raw.outputKind ||
        (vo.connection.connectionType === 'REJECTION' || vo.destNode.nodeType === 'REJECTION_POINT'
          ? 'REJECTION'
          : vo.connection.connectionType === 'RETURN' || vo.destNode.nodeType === 'RETURN_POINT'
          ? 'RETURN'
          : vo.connection.connectionType === 'FINAL_OUTPUT' || vo.destNode.nodeType === 'MATERIAL_OUTPUT'
          ? 'FINISHED'
          : 'NORMAL');

      const lotStatus =
        outKind === 'REJECTION'
          ? 'REJECTED'
          : outKind === 'RETURN'
          ? 'RETURNED'
          : outKind === 'FINISHED'
          ? 'FINISHED'
          : 'AVAILABLE';

      const [targetLot] = await MaterialLot.create(
        [
          {
            lotNumber: generateCode('LOT'),
            mill: millId,
            batch: primaryBatch._id,
            contributingBatches: Array.from(contributingBatchIds),
            parentLotIds,
            workflowVersion: workflowVersionId,
            currentNode: vo.destNode._id,
            material: vo.material._id,
            initialQtyKg: toDecimal128(vo.qtyNum),
            remainingQtyKg: toDecimal128(vo.qtyNum),
            unitOfMeasure: vo.material.unitOfMeasure || 'KG',
            status: lotStatus,
            createdBy: userId,
          },
        ],
        { session }
      );
      createdLots.push(targetLot);

      eventOutputs.push({
        workflowConnection: vo.connection._id,
        destinationNode: vo.destNode._id,
        targetLot: targetLot._id,
        material: vo.material._id,
        qtyKg: toDecimal128(vo.qtyNum),
        outputKind: outKind,
      });

      const txType =
        outKind === 'REJECTION'
          ? 'REJECTION'
          : outKind === 'RETURN'
          ? 'RETURN'
          : eventType === 'REPROCESSING'
          ? 'REPROCESSING'
          : outKind === 'FINISHED'
          ? 'PRODUCTION'
          : 'TRANSFER';

      stockTxs.push({
        unit: millId,
        workflowNode: vo.destNode._id,
        workflowConnection: vo.connection._id,
        batch: primaryBatch._id,
        materialLot: targetLot._id,
        material: vo.material._id,
        direction: 'IN',
        quantity: vo.qtyNum,
        transactionType: txType,
        referenceType: 'BatchProcessingEvent',
        referenceId: eventId,
        idempotencyKey: idempotencyKey ? `${idempotencyKey}-IN-${j}` : undefined,
        createdBy: userId,
      });

      if (outKind === 'FINISHED') finishedAddedInt += vo.qtyInt;
      if (outKind === 'REJECTION') {
        rejectedAddedInt += vo.qtyInt;
        await RejectionRecord.create(
          [
            {
              mill: millId,
              batch: primaryBatch._id,
              sourceLot: loadedSources[0].lot._id,
              rejectionLot: targetLot._id,
              originatingNode: loadedSources[0].lot.currentNode,
              destinationNode: vo.destNode._id,
              workflowConnection: vo.connection._id,
              material: vo.material._id,
              quantityKg: toDecimal128(vo.qtyNum),
              reason: vo.raw.reason || remarks || 'Process rejection',
              recordedBy: userId,
            },
          ],
          { session }
        );
      }
      if (outKind === 'RETURN' || eventType === 'REPROCESSING') {
        returnedAddedInt += vo.qtyInt;
        await ReprocessingRecord.create(
          [
            {
              mill: millId,
              batch: primaryBatch._id,
              sourceLot: loadedSources[0].lot._id,
              targetLot: targetLot._id,
              originatingNode: loadedSources[0].lot.currentNode,
              destinationNode: vo.destNode._id,
              workflowConnection: vo.connection._id,
              material: vo.material._id,
              quantityKg: toDecimal128(vo.qtyNum),
              reason: vo.raw.reason || remarks || 'Returned for reprocessing',
              status: eventType === 'REPROCESSING' ? 'REPROCESSING_STARTED' : 'RETURNED',
              recordedBy: userId,
            },
          ],
          { session }
        );
      }
    }

    // 6. Save BatchProcessingEvent
    const [event] = await BatchProcessingEvent.create(
      [
        {
          _id: eventId,
          mill: millId,
          batch: primaryBatch._id,
          workflowVersion: workflowVersionId,
          eventType,
          sourceNodes: sourceNodeIds,
          sourceLots: sourceLotSnapshots,
          inputQtyKg: toDecimal128(fromScaledInt(totalInputInt)),
          additionalInputs: addInputDocs,
          outputs: eventOutputs,
          rejectedQtyKg: toDecimal128(fromScaledInt(rejectedAddedInt)),
          processLossQtyKg: toDecimal128(fromScaledInt(lossInt)),
          returnedQtyKg: toDecimal128(fromScaledInt(returnedAddedInt)),
          moisturePct,
          remarks,
          idempotencyKey: idempotencyKey || undefined,
          operator: userId,
        },
      ],
      { session }
    );

    // 7. Record atomic stock transactions
    await recordStockTransactions(stockTxs, session);

    // 8. Update ProductionBatch accounting
    const wipDelta = addInputInt - finishedAddedInt - rejectedAddedInt - lossInt;
    const newWipInt = Math.max(0, toScaledInt(primaryBatch.currentWipQtyKg) + wipDelta);
    primaryBatch.currentWipQtyKg = toDecimal128(fromScaledInt(newWipInt));
    primaryBatch.finishedOutputQtyKg = toDecimal128(
      fromScaledInt(toScaledInt(primaryBatch.finishedOutputQtyKg) + finishedAddedInt)
    );
    primaryBatch.rejectedQtyKg = toDecimal128(
      fromScaledInt(toScaledInt(primaryBatch.rejectedQtyKg) + rejectedAddedInt)
    );
    primaryBatch.processLossQtyKg = toDecimal128(
      fromScaledInt(toScaledInt(primaryBatch.processLossQtyKg) + lossInt)
    );
    primaryBatch.returnedQtyKg = toDecimal128(
      fromScaledInt(toScaledInt(primaryBatch.returnedQtyKg) + returnedAddedInt)
    );
    primaryBatch.additionalInputQtyKg = toDecimal128(
      fromScaledInt(toScaledInt(primaryBatch.additionalInputQtyKg) + addInputInt)
    );

    for (const vo of validatedOutputs) {
      if (!primaryBatch.completedStages.includes(vo.connection.clientStepRef)) {
        primaryBatch.completedStages.push(vo.connection.clientStepRef);
      }
    }

    if (newWipInt === 0 && finishedAddedInt > 0) {
      const remainingOpenLots = await MaterialLot.countDocuments({
        batch: primaryBatch._id,
        status: { $in: ['AVAILABLE', 'RETURNED'] },
      }).session(session);
      if (remainingOpenLots === 0) {
        primaryBatch.status = 'COMPLETED';
        primaryBatch.completedAt = new Date();
      }
    }

    await primaryBatch.save({ session });

    await writeAudit(
      {
        userId,
        action: `BATCH_${eventType}`,
        entityType: 'BatchProcessingEvent',
        entityId: event._id,
        newValue: {
          batchNumber: primaryBatch.batchNumber,
          inputQtyKg: fromScaledInt(totalInputInt),
          outputsCount: createdLots.length,
          rejectedQtyKg: fromScaledInt(rejectedAddedInt),
          processLossQtyKg: fromScaledInt(lossInt),
        },
        unitId: millId,
      },
      session
    );

    await session.commitTransaction();
    return { event, createdLots, batch: primaryBatch };
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
}

/**
 * Retrieves full batch details, active/historical lots, timeline events,
 * material balance accounting, and traversed node/connection IDs for graph highlighting.
 */
async function getBatchGenealogy(batchId, millId = null) {
  const batch = await ProductionBatch.findById(batchId)
    .populate('mill rawMaterial workflowVersion createdBy')
    .lean();
  if (!batch) throw Errors.notFound('Production batch not found.');
  if (millId && String(batch.mill._id || batch.mill) !== String(millId)) {
    throw Errors.unauthorizedUnit('Batch does not belong to this mill.');
  }

  const [lots, events, rejections, reprocessing] = await Promise.all([
    MaterialLot.find({
      $or: [{ batch: batch._id }, { contributingBatches: batch._id }],
    })
      .populate('currentNode material parentLotIds')
      .sort({ created_at: 1 })
      .lean(),
    BatchProcessingEvent.find({ batch: batch._id })
      .populate('sourceNodes outputs.destinationNode outputs.material outputs.workflowConnection operator')
      .sort({ created_at: 1 })
      .lean(),
    RejectionRecord.find({ batch: batch._id })
      .populate('originatingNode destinationNode material recordedBy')
      .sort({ created_at: -1 })
      .lean(),
    ReprocessingRecord.find({ batch: batch._id })
      .populate('originatingNode destinationNode material recordedBy')
      .sort({ created_at: -1 })
      .lean(),
  ]);

  const traversedNodeIds = new Set();
  const traversedConnectionIds = new Set();
  for (const ev of events) {
    (ev.sourceNodes || []).forEach((n) => traversedNodeIds.add(String(n._id || n)));
    (ev.outputs || []).forEach((o) => {
      if (o.destinationNode) traversedNodeIds.add(String(o.destinationNode._id || o.destinationNode));
      if (o.workflowConnection) traversedConnectionIds.add(String(o.workflowConnection._id || o.workflowConnection));
    });
  }

  const initialKg = toNumber(batch.initialQtyKg);
  const additionalKg = toNumber(batch.additionalInputQtyKg);
  const finishedKg = toNumber(batch.finishedOutputQtyKg);
  const wipKg = toNumber(batch.currentWipQtyKg);
  const rejectedKg = toNumber(batch.rejectedQtyKg);
  const lossKg = toNumber(batch.processLossQtyKg);
  const returnedKg = toNumber(batch.returnedQtyKg);
  const totalIn = initialKg + additionalKg;

  return {
    batch: {
      ...batch,
      initialQtyKg: initialKg,
      additionalInputQtyKg: additionalKg,
      currentWipQtyKg: wipKg,
      finishedOutputQtyKg: finishedKg,
      rejectedQtyKg: rejectedKg,
      processLossQtyKg: lossKg,
      returnedQtyKg: returnedKg,
    },
    lots: lots.map((l) => ({
      ...l,
      initialQtyKg: toNumber(l.initialQtyKg),
      remainingQtyKg: toNumber(l.remainingQtyKg),
    })),
    events: events.map((ev) => ({
      ...ev,
      inputQtyKg: toNumber(ev.inputQtyKg),
      rejectedQtyKg: toNumber(ev.rejectedQtyKg),
      processLossQtyKg: toNumber(ev.processLossQtyKg),
      returnedQtyKg: toNumber(ev.returnedQtyKg),
      outputs: (ev.outputs || []).map((o) => ({ ...o, qtyKg: toNumber(o.qtyKg) })),
    })),
    rejections: rejections.map((r) => ({ ...r, quantityKg: toNumber(r.quantityKg) })),
    reprocessing: reprocessing.map((r) => ({ ...r, quantityKg: toNumber(r.quantityKg) })),
    materialBalance: {
      totalAvailableInputKg: totalIn,
      finishedOutputKg: finishedKg,
      workInProgressKg: wipKg,
      rejectedKg,
      processLossKg: lossKg,
      returnedKg,
      yieldPct: totalIn > 0 ? Math.round((finishedKg / totalIn) * 10000) / 100 : 0,
      rejectionPct: totalIn > 0 ? Math.round((rejectedKg / totalIn) * 10000) / 100 : 0,
    },
    routeHighlight: {
      nodeIds: Array.from(traversedNodeIds),
      connectionIds: Array.from(traversedConnectionIds),
    },
  };
}

module.exports = {
  createBatchFromIntake,
  executeBatchEvent,
  getBatchGenealogy,
};

const ProductionBatch = require('../models/ProductionBatch');
const MaterialLot = require('../models/MaterialLot');
const RejectionRecord = require('../models/RejectionRecord');
const ReprocessingRecord = require('../models/ReprocessingRecord');
const { ok, created } = require('../utils/response');
const { Errors } = require('../utils/errors');
const { toNumber } = require('../utils/decimal');
const { writeAudit } = require('../services/auditService');
const {
  createBatchFromIntake,
  executeBatchEvent,
  getBatchGenealogy,
} = require('../services/batchService');

exports.listBatches = async (req, res, next) => {
  try {
    const millId = req.targetMillId || req.query.millId || req.user.unit;
    const filter = {};
    if (millId) filter.mill = millId;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.rawMaterialId) filter.rawMaterial = req.query.rawMaterialId;

    const batches = await ProductionBatch.find(filter)
      .populate('mill rawMaterial workflowVersion createdBy', 'name code classification versionNumber status')
      .sort({ created_at: -1 })
      .limit(100)
      .lean();

    return ok(
      res,
      batches.map((b) => ({
        ...b,
        initialQtyKg: toNumber(b.initialQtyKg),
        additionalInputQtyKg: toNumber(b.additionalInputQtyKg),
        currentWipQtyKg: toNumber(b.currentWipQtyKg),
        finishedOutputQtyKg: toNumber(b.finishedOutputQtyKg),
        rejectedQtyKg: toNumber(b.rejectedQtyKg),
        processLossQtyKg: toNumber(b.processLossQtyKg),
        returnedQtyKg: toNumber(b.returnedQtyKg),
      }))
    );
  } catch (err) {
    next(err);
  }
};

exports.createBatch = async (req, res, next) => {
  try {
    const millId = req.targetMillId || req.body.millId || req.user.unit;
    const { rawMaterialId, initialQtyKg, batchNumber, intakeNodeId, intakeRef, moisturePct, notes, idempotencyKey } = req.body;

    if (!rawMaterialId || initialQtyKg == null) {
      throw Errors.validation('rawMaterialId and initialQtyKg are required.');
    }

    const result = await createBatchFromIntake({
      millId,
      rawMaterialId,
      initialQtyKg,
      batchNumber,
      intakeNodeId,
      intakeRef,
      moisturePct,
      notes,
      idempotencyKey,
      userId: req.user.id,
    });

    return created(res, {
      ...result,
      batch: {
        ...result.batch.toObject(),
        initialQtyKg: toNumber(result.batch.initialQtyKg),
        currentWipQtyKg: toNumber(result.batch.currentWipQtyKg),
      },
      lot: {
        ...result.lot.toObject(),
        initialQtyKg: toNumber(result.lot.initialQtyKg),
        remainingQtyKg: toNumber(result.lot.remainingQtyKg),
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getBatchById = async (req, res, next) => {
  try {
    const genealogy = await getBatchGenealogy(req.params.id, req.query.millId || null);
    return ok(res, genealogy);
  } catch (err) {
    next(err);
  }
};

exports.listAvailableLots = async (req, res, next) => {
  try {
    const { millId } = req.params;
    const filter = {
      mill: millId,
      status: { $in: ['AVAILABLE', 'RETURNED'] },
    };
    if (req.query.nodeId) filter.currentNode = req.query.nodeId;
    if (req.query.batchId) filter.batch = req.query.batchId;

    const lots = await MaterialLot.find(filter)
      .populate('batch currentNode material', 'batchNumber nodeCode label machineNumber nodeType code name classification unitOfMeasure')
      .sort({ created_at: -1 })
      .lean();

    return ok(
      res,
      lots
        .map((l) => ({
          ...l,
          initialQtyKg: toNumber(l.initialQtyKg),
          remainingQtyKg: toNumber(l.remainingQtyKg),
        }))
        .filter((l) => l.remainingQtyKg > 0)
    );
  } catch (err) {
    next(err);
  }
};

exports.recordBatchEvent = async (req, res, next) => {
  try {
    const { id: batchId } = req.params;
    const millId = req.targetMillId || req.body.millId || req.user.unit;
    const {
      sourceLots,
      outputs,
      additionalInputs,
      processLossQtyKg,
      eventType,
      moisturePct,
      remarks,
      idempotencyKey,
    } = req.body;

    const result = await executeBatchEvent({
      millId,
      batchId,
      sourceLots,
      outputs,
      additionalInputs,
      processLossQtyKg,
      eventType,
      moisturePct,
      remarks,
      idempotencyKey,
      userId: req.user.id,
    });

    return created(res, {
      event: result.event,
      createdLots: result.createdLots.map((l) => ({
        ...l.toObject(),
        initialQtyKg: toNumber(l.initialQtyKg),
        remainingQtyKg: toNumber(l.remainingQtyKg),
      })),
    });
  } catch (err) {
    next(err);
  }
};

exports.listRejections = async (req, res, next) => {
  try {
    const { millId } = req.params;
    const filter = { mill: millId };
    if (req.query.disposalStatus) filter.disposalStatus = req.query.disposalStatus;

    const rows = await RejectionRecord.find(filter)
      .populate('batch originatingNode destinationNode material recordedBy updatedBy', 'batchNumber label machineNumber code name')
      .sort({ created_at: -1 })
      .limit(100)
      .lean();

    return ok(
      res,
      rows.map((r) => ({
        ...r,
        quantityKg: toNumber(r.quantityKg),
      }))
    );
  } catch (err) {
    next(err);
  }
};

exports.updateRejectionDisposal = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { disposalStatus, disposalNotes } = req.body;
    const record = await RejectionRecord.findById(id);
    if (!record) throw Errors.notFound('Rejection record not found.');

    const previous = { disposalStatus: record.disposalStatus, disposalNotes: record.disposalNotes };
    if (disposalStatus) record.disposalStatus = disposalStatus;
    if (disposalNotes !== undefined) record.disposalNotes = disposalNotes;
    record.updatedBy = req.user.id;
    await record.save();

    await writeAudit({
      userId: req.user.id,
      action: 'REJECTION_DISPOSAL_UPDATED',
      entityType: 'RejectionRecord',
      entityId: record._id,
      previousValue: previous,
      newValue: { disposalStatus: record.disposalStatus, disposalNotes: record.disposalNotes },
      unitId: record.mill,
    });

    return ok(res, { ...record.toObject(), quantityKg: toNumber(record.quantityKg) });
  } catch (err) {
    next(err);
  }
};

exports.listReprocessing = async (req, res, next) => {
  try {
    const { millId } = req.params;
    const rows = await ReprocessingRecord.find({ mill: millId })
      .populate('batch originatingNode destinationNode material recordedBy', 'batchNumber label machineNumber code name')
      .sort({ created_at: -1 })
      .limit(100)
      .lean();

    return ok(
      res,
      rows.map((r) => ({
        ...r,
        quantityKg: toNumber(r.quantityKg),
      }))
    );
  } catch (err) {
    next(err);
  }
};

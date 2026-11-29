const mongoose = require('mongoose');

const EVENT_TYPES = [
  'INTAKE',
  'TRANSFER',
  'SPLIT',
  'MERGE',
  'SEPARATION',
  'SORTEX',
  'POLISHING',
  'REJECTION',
  'RETURN',
  'REPROCESSING',
  'OIL_ADDITION',
  'FINAL_OUTPUT',
  'REVERSAL',
];

const batchProcessingEventSchema = new mongoose.Schema(
  {
    mill: { type: mongoose.Schema.Types.ObjectId, ref: 'Unit', required: true },
    batch: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductionBatch', required: true },
    workflowVersion: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowVersion', required: true },
    eventType: { type: String, enum: EVENT_TYPES, required: true },
    sourceNodes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowNode' }],
    sourceLots: [{
      lot: { type: mongoose.Schema.Types.ObjectId, ref: 'MaterialLot' },
      material: { type: mongoose.Schema.Types.ObjectId, ref: 'Material' },
      qtyKg: { type: mongoose.Schema.Types.Decimal128 },
    }],
    inputQtyKg: { type: mongoose.Schema.Types.Decimal128, required: true },
    additionalInputs: [{
      material: { type: mongoose.Schema.Types.ObjectId, ref: 'Material' },
      qtyKg: { type: mongoose.Schema.Types.Decimal128 },
      note: { type: String, default: null },
    }],
    outputs: [{
      workflowConnection: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowConnection' },
      destinationNode: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowNode' },
      targetLot: { type: mongoose.Schema.Types.ObjectId, ref: 'MaterialLot' },
      material: { type: mongoose.Schema.Types.ObjectId, ref: 'Material' },
      qtyKg: { type: mongoose.Schema.Types.Decimal128 },
      outputKind: { type: String, enum: ['NORMAL', 'SEPARATED', 'FINISHED', 'REJECTION', 'RETURN'], default: 'NORMAL' },
    }],
    rejectedQtyKg: { type: mongoose.Schema.Types.Decimal128, default: () => mongoose.Types.Decimal128.fromString('0.000') },
    processLossQtyKg: { type: mongoose.Schema.Types.Decimal128, default: () => mongoose.Types.Decimal128.fromString('0.000') },
    returnedQtyKg: { type: mongoose.Schema.Types.Decimal128, default: () => mongoose.Types.Decimal128.fromString('0.000') },
    moisturePct: { type: Number, default: null },
    remarks: { type: String, default: null },
    idempotencyKey: { type: String, default: undefined },
    reversalOfEvent: { type: mongoose.Schema.Types.ObjectId, ref: 'BatchProcessingEvent', default: null },
    isReversed: { type: Boolean, default: false },
    operator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

batchProcessingEventSchema.index({ mill: 1, batch: 1, created_at: -1 });
batchProcessingEventSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });
batchProcessingEventSchema.statics.EVENT_TYPES = EVENT_TYPES;

module.exports = mongoose.model('BatchProcessingEvent', batchProcessingEventSchema);

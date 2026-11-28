const mongoose = require('mongoose');

const productionBatchSchema = new mongoose.Schema(
  {
    batchNumber: { type: String, required: true },
    mill: { type: mongoose.Schema.Types.ObjectId, ref: 'Unit', required: true },
    workflowVersion: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowVersion', required: true },
    rawMaterial: { type: mongoose.Schema.Types.ObjectId, ref: 'Material', required: true },
    intakeRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Intake', default: null },
    initialQtyKg: { type: mongoose.Schema.Types.Decimal128, required: true },
    currentWipQtyKg: { type: mongoose.Schema.Types.Decimal128, required: true },
    finishedOutputQtyKg: { type: mongoose.Schema.Types.Decimal128, default: () => mongoose.Types.Decimal128.fromString('0.000') },
    rejectedQtyKg: { type: mongoose.Schema.Types.Decimal128, default: () => mongoose.Types.Decimal128.fromString('0.000') },
    processLossQtyKg: { type: mongoose.Schema.Types.Decimal128, default: () => mongoose.Types.Decimal128.fromString('0.000') },
    returnedQtyKg: { type: mongoose.Schema.Types.Decimal128, default: () => mongoose.Types.Decimal128.fromString('0.000') },
    additionalInputQtyKg: { type: mongoose.Schema.Types.Decimal128, default: () => mongoose.Types.Decimal128.fromString('0.000') },
    completedStages: [{ type: String }],
    pendingStages: [{ type: String }],
    status: {
      type: String,
      enum: ['ACTIVE', 'COMPLETED', 'HOLD', 'REVERSED'],
      default: 'ACTIVE',
    },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    notes: { type: String, default: null },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

productionBatchSchema.index({ mill: 1, batchNumber: 1 }, { unique: true });
productionBatchSchema.index({ mill: 1, status: 1, created_at: -1 });

module.exports = mongoose.model('ProductionBatch', productionBatchSchema);

const mongoose = require('mongoose');

const LOT_STATUSES = [
  'AVAILABLE',
  'CONSUMED',
  'SPLIT',
  'MERGED',
  'REJECTED',
  'RETURNED',
  'FINISHED',
  'DISPATCHED',
  'REVERSED',
];

const materialLotSchema = new mongoose.Schema(
  {
    lotNumber: { type: String, required: true },
    mill: { type: mongoose.Schema.Types.ObjectId, ref: 'Unit', required: true },
    batch: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductionBatch', required: true },
    contributingBatches: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ProductionBatch' }],
    parentLotIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'MaterialLot' }],
    workflowVersion: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowVersion', required: true },
    currentNode: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowNode', required: true },
    material: { type: mongoose.Schema.Types.ObjectId, ref: 'Material', required: true },
    initialQtyKg: { type: mongoose.Schema.Types.Decimal128, required: true },
    remainingQtyKg: { type: mongoose.Schema.Types.Decimal128, required: true },
    unitOfMeasure: { type: String, default: 'KG' },
    status: {
      type: String,
      enum: LOT_STATUSES,
      default: 'AVAILABLE',
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

materialLotSchema.index({ mill: 1, lotNumber: 1 }, { unique: true });
materialLotSchema.index({ mill: 1, currentNode: 1, status: 1 });
materialLotSchema.index({ batch: 1, status: 1 });
materialLotSchema.statics.STATUSES = LOT_STATUSES;

module.exports = mongoose.model('MaterialLot', materialLotSchema);

const mongoose = require('mongoose');

const reprocessingRecordSchema = new mongoose.Schema(
  {
    mill: { type: mongoose.Schema.Types.ObjectId, ref: 'Unit', required: true },
    batch: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductionBatch', required: true },
    sourceLot: { type: mongoose.Schema.Types.ObjectId, ref: 'MaterialLot', required: true },
    targetLot: { type: mongoose.Schema.Types.ObjectId, ref: 'MaterialLot', required: true },
    originatingNode: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowNode', required: true },
    destinationNode: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowNode', required: true },
    workflowConnection: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowConnection', required: true },
    material: { type: mongoose.Schema.Types.ObjectId, ref: 'Material', required: true },
    quantityKg: { type: mongoose.Schema.Types.Decimal128, required: true },
    reason: { type: String, required: true },
    status: { type: String, enum: ['RETURNED', 'REPROCESSING_STARTED', 'COMPLETED'], default: 'RETURNED' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

reprocessingRecordSchema.index({ mill: 1, created_at: -1 });

module.exports = mongoose.model('ReprocessingRecord', reprocessingRecordSchema);

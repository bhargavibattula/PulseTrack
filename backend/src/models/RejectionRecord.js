const mongoose = require('mongoose');

const rejectionRecordSchema = new mongoose.Schema(
  {
    mill: { type: mongoose.Schema.Types.ObjectId, ref: 'Unit', required: true },
    batch: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductionBatch', required: true },
    sourceLot: { type: mongoose.Schema.Types.ObjectId, ref: 'MaterialLot', required: true },
    rejectionLot: { type: mongoose.Schema.Types.ObjectId, ref: 'MaterialLot', required: true },
    originatingNode: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowNode', required: true },
    destinationNode: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowNode', required: true },
    workflowConnection: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowConnection', required: true },
    material: { type: mongoose.Schema.Types.ObjectId, ref: 'Material', required: true },
    quantityKg: { type: mongoose.Schema.Types.Decimal128, required: true },
    reason: { type: String, required: true },
    disposalStatus: {
      type: String,
      enum: ['STORED', 'REPROCESSED', 'SOLD', 'DISPOSED'],
      default: 'STORED',
    },
    disposalNotes: { type: String, default: null },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

rejectionRecordSchema.index({ mill: 1, disposalStatus: 1, created_at: -1 });

module.exports = mongoose.model('RejectionRecord', rejectionRecordSchema);

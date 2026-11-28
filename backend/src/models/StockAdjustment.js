const mongoose = require('mongoose');

const stockAdjustmentSchema = new mongoose.Schema(
  {
    unit: { type: mongoose.Schema.Types.ObjectId, ref: 'Unit', default: null },
    location: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', default: null },
    workflowNode: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowNode', default: null },
    materialLot: { type: mongoose.Schema.Types.ObjectId, ref: 'MaterialLot', default: null },
    material: { type: mongoose.Schema.Types.ObjectId, ref: 'Material', required: true },
    direction: { type: String, enum: ['IN', 'OUT'], required: true },
    quantity: { type: Number, required: true, min: 0 },
    quantityDecimal: { type: mongoose.Schema.Types.Decimal128, default: null },
    reason: { type: String, required: true },
    stockTransaction: { type: mongoose.Schema.Types.ObjectId, ref: 'StockTransaction', default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

stockAdjustmentSchema.index({ unit: 1, created_at: -1 });

module.exports = mongoose.model('StockAdjustment', stockAdjustmentSchema);

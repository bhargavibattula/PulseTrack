const mongoose = require('mongoose');

const stockTransactionSchema = new mongoose.Schema(
  {
    unit: { type: mongoose.Schema.Types.ObjectId, ref: 'Unit', required: true },
    location: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', default: null },
    workflowNode: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowNode', default: null },
    workflowConnection: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowConnection', default: null },
    batch: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductionBatch', default: null },
    materialLot: { type: mongoose.Schema.Types.ObjectId, ref: 'MaterialLot', default: null },
    material: { type: mongoose.Schema.Types.ObjectId, ref: 'Material', required: true },
    direction: { type: String, enum: ['IN', 'OUT'], required: true },
    quantity: { type: Number, required: true, min: 0 },
    quantityDecimal: { type: mongoose.Schema.Types.Decimal128, default: null },
    transactionType: {
      type: String,
      enum: [
        'PRODUCTION',
        'YIELD',
        'OPERATOR_MOVEMENT',
        'ADJUSTMENT',
        'REVERSAL',
        'INTAKE',
        'TRANSFER',
        'SEPARATION',
        'REJECTION',
        'RETURN',
        'REPROCESSING',
        'OIL_ADDITION',
        'DISPATCH',
      ],
      required: true,
    },
    referenceType: { type: String, required: true },
    referenceId: { type: mongoose.Schema.Types.ObjectId, required: true },
    reversalOfTransaction: { type: mongoose.Schema.Types.ObjectId, ref: 'StockTransaction', default: null },
    isReversed: { type: Boolean, default: false },
    idempotencyKey: { type: String, default: undefined },
    reason: { type: String, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

stockTransactionSchema.pre('validate', function syncDecimal(next) {
  if (this.quantityDecimal == null && this.quantity != null) {
    this.quantityDecimal = mongoose.Types.Decimal128.fromString(Number(this.quantity).toFixed(3));
  } else if (this.quantityDecimal != null && this.quantity == null) {
    this.quantity = Number(this.quantityDecimal.toString());
  }
  next();
});

stockTransactionSchema.index({ location: 1, material: 1 });
stockTransactionSchema.index({ workflowNode: 1, material: 1 });
stockTransactionSchema.index({ unit: 1, transactionType: 1, created_at: -1 });
stockTransactionSchema.index({ batch: 1, created_at: -1 });
stockTransactionSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('StockTransaction', stockTransactionSchema);

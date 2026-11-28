const mongoose = require('mongoose');

const workflowClarificationSchema = new mongoose.Schema(
  {
    mill: { type: mongoose.Schema.Types.ObjectId, ref: 'Unit', required: true },
    workflowVersion: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowVersion', default: null },
    clientStepRef: { type: String, required: true },
    category: {
      type: String,
      enum: ['AMBIGUOUS_ROUTE', 'STRUCK_OUT', 'DUAL_ROLE_MACHINE', 'GROUP_CARDINALITY', 'MATERIAL_CLASSIFICATION', 'TERMINOLOGY', 'OPERATIONAL_RULE'],
      required: true,
    },
    title: { type: String, required: true },
    description: { type: String, required: true },
    affectedNodes: [{ type: String }],
    affectedConnections: [{ type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowConnection' }],
    status: {
      type: String,
      enum: ['OPEN', 'CLIENT_CONFIRMED', 'EXCLUDED'],
      default: 'OPEN',
    },
    clientResponse: { type: String, default: null },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

workflowClarificationSchema.index({ mill: 1, status: 1 });

module.exports = mongoose.model('WorkflowClarification', workflowClarificationSchema);

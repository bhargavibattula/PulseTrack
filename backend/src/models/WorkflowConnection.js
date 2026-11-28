const mongoose = require('mongoose');

const CONNECTION_TYPES = [
  'NORMAL_TRANSFER',
  'MATERIAL_SEPARATION',
  'BRANCHING',
  'MERGING',
  'REPROCESSING',
  'RETURN',
  'REJECTION',
  'INTERMEDIATE_STORAGE',
  'FINAL_OUTPUT',
];

const VERIFICATION_STATUSES = [
  'VERIFIED',
  'PENDING_CLARIFICATION',
  'STRUCK_OUT_EXCLUDED',
  'DRAFT',
];

const workflowConnectionSchema = new mongoose.Schema(
  {
    workflowVersion: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowVersion', required: true },
    mill: { type: mongoose.Schema.Types.ObjectId, ref: 'Unit', required: true },
    sourceNode: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowNode', required: true },
    destinationNode: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowNode', required: true },
    connectionType: {
      type: String,
      enum: CONNECTION_TYPES,
      required: true,
      default: 'NORMAL_TRANSFER',
    },
    allowedMaterialClassifications: [{ type: String }], // Empty = any allowed material unless restricted
    allowedMaterials: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Material' }],
    materialLabel: { type: String, default: null }, // Client label e.g. 'Dall', 'Ghund', 'Adkan', 'Wood', 'Fatka', 'Savno', 'Rejection', 'Return'
    routingCondition: { type: mongoose.Schema.Types.Mixed, default: null }, // e.g. { path: 'RAW_STREAM' } or { groupMode: 'OPERATOR_SELECTED' }
    clientStepRef: { type: String, required: true }, // e.g. 'APPL-Step-4', 'BUTLER-Step-11', 'DESI-Step-18'
    isGroupConnection: { type: Boolean, default: false },
    groupLabel: { type: String, default: null },
    isActive: { type: Boolean, default: true },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'DRAFT',
    },
    clarificationNote: { type: String, default: null },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

workflowConnectionSchema.index({ workflowVersion: 1, mill: 1, sourceNode: 1, destinationNode: 1, clientStepRef: 1 });
workflowConnectionSchema.index({ mill: 1, verificationStatus: 1, isActive: 1 });
workflowConnectionSchema.statics.CONNECTION_TYPES = CONNECTION_TYPES;
workflowConnectionSchema.statics.VERIFICATION_STATUSES = VERIFICATION_STATUSES;

module.exports = mongoose.model('WorkflowConnection', workflowConnectionSchema);

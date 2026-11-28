const mongoose = require('mongoose');

const WORKFLOW_STATUSES = ['DRAFT', 'PENDING_APPROVAL', 'PUBLISHED', 'ARCHIVED'];

const workflowVersionSchema = new mongoose.Schema(
  {
    workflow: { type: mongoose.Schema.Types.ObjectId, ref: 'Workflow', required: true },
    mill: { type: mongoose.Schema.Types.ObjectId, ref: 'Unit', required: true },
    versionNumber: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: WORKFLOW_STATUSES,
      default: 'DRAFT',
    },
    effectiveDate: { type: Date, default: null },
    notes: { type: String, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    submittedAt: { type: Date, default: null },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
    publishedAt: { type: Date, default: null },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

workflowVersionSchema.index({ workflow: 1, versionNumber: 1 }, { unique: true });
workflowVersionSchema.index({ mill: 1, status: 1 });
workflowVersionSchema.statics.STATUSES = WORKFLOW_STATUSES;

module.exports = mongoose.model('WorkflowVersion', workflowVersionSchema);

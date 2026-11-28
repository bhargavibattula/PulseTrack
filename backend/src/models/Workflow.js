const mongoose = require('mongoose');

const workflowSchema = new mongoose.Schema(
  {
    mill: { type: mongoose.Schema.Types.ObjectId, ref: 'Unit', required: true },
    code: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String, default: null },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

workflowSchema.index({ mill: 1, code: 1 }, { unique: true });

module.exports = mongoose.model('Workflow', workflowSchema);

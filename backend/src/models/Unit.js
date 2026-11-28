const mongoose = require('mongoose');

const unitSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    code: { type: String, required: true, unique: true },
    millCategory: {
      type: String,
      enum: ['APPL', 'BUTLER_MILL', 'DESI_MILL', 'LEGACY'],
      default: 'LEGACY',
    },
    description: { type: String, default: null },
    activeWorkflowVersion: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WorkflowVersion',
      default: null,
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Unit', unitSchema);

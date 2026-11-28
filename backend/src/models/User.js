const mongoose = require('mongoose');

const ALL_PERMISSIONS = [
  'PRODUCTION_TRANSFER',
  'LAB_YIELD_ENTRY',
  'INTAKE_CREATE',
  'STOCK_ADJUST',
  'STOCK_REVERSE',
  'REJECTION_MANAGE',
  'REPROCESSING_MANAGE',
  'WORKFLOW_VIEW',
  'WORKFLOW_EDIT',
  'WORKFLOW_APPROVE',
  'USER_MANAGE',
  'REPORTS_VIEW',
  'REPORTS_EXPORT',
  'AUDIT_VIEW',
];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['ADMIN', 'SUPERVISOR', 'OPERATOR'],
      required: true,
    },
    // Primary unit/mill for backward compatibility with single-unit operators/supervisors
    unit: { type: mongoose.Schema.Types.ObjectId, ref: 'Unit', required: false },
    // Multi-mill access list; empty + ADMIN implies all active mills, otherwise scoped to allowedMills + unit
    allowedMills: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Unit' }],
    permissions: [{ type: String, enum: ALL_PERMISSIONS }],
    isActive: { type: Boolean, default: true },
    refreshTokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true }
);

userSchema.statics.ALL_PERMISSIONS = ALL_PERMISSIONS;

module.exports = mongoose.model('User', userSchema);

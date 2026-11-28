const mongoose = require('mongoose');

const NODE_TYPES = [
  'INTAKE',
  'MACHINE',
  'TROLLY',
  'CONVEYOR',
  'PATTI',
  'STORAGE',
  'TANK',
  'SORTEX',
  'POLISHER',
  'RETURN_POINT',
  'REJECTION_POINT',
  'MATERIAL_OUTPUT',
  'EQUIPMENT',
];

const MANUAL_STATUSES = ['IDLE', 'ACTIVE', 'MAINTENANCE', 'HOLD', 'UNKNOWN'];

const workflowNodeSchema = new mongoose.Schema(
  {
    workflowVersion: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowVersion', required: true },
    mill: { type: mongoose.Schema.Types.ObjectId, ref: 'Unit', required: true },
    nodeCode: { type: String, required: true }, // Scoped unique per mill + workflowVersion
    label: { type: String, required: true },
    machineNumber: { type: String, default: null }, // Preserved client number (e.g. '7', '23', '53'), NOT globally unique
    nodeType: {
      type: String,
      enum: NODE_TYPES,
      required: true,
    },
    clusterGroup: { type: String, default: 'GENERAL' }, // Used for collapsible clusters (e.g. Desi Mill sections)
    stageOrder: { type: Number, default: 0 }, // Topological layout column for visualization
    laneOrder: { type: Number, default: 0 },  // Vertical lane order within column
    locationRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', default: null },
    capacityKg: { type: mongoose.Schema.Types.Decimal128, default: null },
    manualStatus: { type: String, enum: MANUAL_STATUSES, default: 'IDLE' },
    statusRecordedAt: { type: Date, default: null },
    statusRecordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    lastActivityAt: { type: Date, default: null },
    clientNotes: { type: String, default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

// Machine identifiers are strictly scoped to mill and workflowVersion
workflowNodeSchema.index({ workflowVersion: 1, mill: 1, nodeCode: 1 }, { unique: true });
workflowNodeSchema.index({ mill: 1, machineNumber: 1 });
workflowNodeSchema.statics.NODE_TYPES = NODE_TYPES;

module.exports = mongoose.model('WorkflowNode', workflowNodeSchema);

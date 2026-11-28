/**
 * Development / Staging Seed Script for Porwal Agro Multi-Mill Production System.
 * Seeds APPL (15 steps), Butler Mill (21 steps), Desi Mill (24 steps),
 * materials, shifts, users, and initial sample intake batches.
 *
 * WARNING: Only run on development/staging databases (cleans existing collections).
 * For existing production databases, use `npm run migrate` instead.
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const connectDB = require('../config/db');

const Unit = require('../models/Unit');
const User = require('../models/User');
const Location = require('../models/Location');
const Material = require('../models/Material');
const Shift = require('../models/Shift');
const Process = require('../models/Process');
const Configuration = require('../models/Configuration');
const StockTransaction = require('../models/StockTransaction');
const StockAdjustment = require('../models/StockAdjustment');
const ProductionTransfer = require('../models/ProductionTransfer');
const Workflow = require('../models/Workflow');
const WorkflowVersion = require('../models/WorkflowVersion');
const WorkflowNode = require('../models/WorkflowNode');
const WorkflowConnection = require('../models/WorkflowConnection');
const WorkflowClarification = require('../models/WorkflowClarification');
const ProductionBatch = require('../models/ProductionBatch');
const MaterialLot = require('../models/MaterialLot');
const BatchProcessingEvent = require('../models/BatchProcessingEvent');
const RejectionRecord = require('../models/RejectionRecord');
const ReprocessingRecord = require('../models/ReprocessingRecord');
const Intake = require('../models/Intake');
const AuditLog = require('../models/AuditLog');

const { ensurePorwalWorkflowsSeeded } = require('../services/workflowSeedService');
const { createBatchFromIntake } = require('../services/batchService');

async function seed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run destructive seed in NODE_ENV=production. Use npm run migrate.');
  }

  await connectDB();

  console.log('[seed] Cleaning development database collections...');
  await Promise.all([
    Unit.deleteMany({}),
    User.deleteMany({}),
    Location.deleteMany({}),
    Material.deleteMany({}),
    Shift.deleteMany({}),
    Process.deleteMany({}),
    Configuration.deleteMany({}),
    StockTransaction.deleteMany({}),
    StockAdjustment.deleteMany({}),
    ProductionTransfer.deleteMany({}),
    Workflow.deleteMany({}),
    WorkflowVersion.deleteMany({}),
    WorkflowNode.deleteMany({}),
    WorkflowConnection.deleteMany({}),
    WorkflowClarification.deleteMany({}),
    ProductionBatch.deleteMany({}),
    MaterialLot.deleteMany({}),
    BatchProcessingEvent.deleteMany({}),
    RejectionRecord.deleteMany({}),
    ReprocessingRecord.deleteMany({}),
    Intake.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);

  console.log('[seed] Seeding APPL, Butler Mill, and Desi Mill workflows...');
  const seededMills = await ensurePorwalWorkflowsSeeded();
  const appl = seededMills.find((m) => m.mill.code === 'APPL').mill;
  const butler = seededMills.find((m) => m.mill.code === 'BUTLER_MILL').mill;
  const desi = seededMills.find((m) => m.mill.code === 'DESI_MILL').mill;

  console.log('[seed] Creating Shifts...');
  await Shift.insertMany([
    { code: 'SHIFT_MORNING', name: 'Morning Shift (06:00 - 14:00)', startTime: '06:00', endTime: '14:00', isActive: true },
    { code: 'SHIFT_EVENING', name: 'Evening Shift (14:00 - 22:00)', startTime: '14:00', endTime: '22:00', isActive: true },
    { code: 'SHIFT_NIGHT', name: 'Night Shift (22:00 - 06:00)', startTime: '22:00', endTime: '06:00', isActive: true },
  ]);

  console.log('[seed] Creating Porwal Agro Users...');
  const passwordHash = await bcrypt.hash('password123', 10);

  const users = await User.insertMany([
    {
      name: 'Porwal Admin',
      email: 'admin@porwalagro.test',
      passwordHash,
      role: 'ADMIN',
      unit: appl._id,
      allowedMills: [appl._id, butler._id, desi._id],
      permissions: User.ALL_PERMISSIONS,
      isActive: true,
    },
    {
      name: 'Ramesh Supervisor (All Mills)',
      email: 'supervisor@porwalagro.test',
      passwordHash,
      role: 'SUPERVISOR',
      unit: appl._id,
      allowedMills: [appl._id, butler._id, desi._id],
      permissions: User.ALL_PERMISSIONS,
      isActive: true,
    },
    {
      name: 'Suresh Operator (APPL)',
      email: 'operator.appl@porwalagro.test',
      passwordHash,
      role: 'OPERATOR',
      unit: appl._id,
      allowedMills: [appl._id],
      permissions: ['PRODUCTION_TRANSFER', 'INTAKE_CREATE', 'WORKFLOW_VIEW', 'REJECTION_MANAGE', 'REPROCESSING_MANAGE', 'REPORTS_VIEW'],
      isActive: true,
    },
    {
      name: 'Ganesh Operator (Butler)',
      email: 'operator.butler@porwalagro.test',
      passwordHash,
      role: 'OPERATOR',
      unit: butler._id,
      allowedMills: [butler._id],
      permissions: ['PRODUCTION_TRANSFER', 'INTAKE_CREATE', 'WORKFLOW_VIEW', 'REJECTION_MANAGE', 'REPROCESSING_MANAGE', 'REPORTS_VIEW'],
      isActive: true,
    },
    {
      name: 'Prakash Operator (Desi)',
      email: 'operator.desi@porwalagro.test',
      passwordHash,
      role: 'OPERATOR',
      unit: desi._id,
      allowedMills: [desi._id],
      permissions: ['PRODUCTION_TRANSFER', 'INTAKE_CREATE', 'WORKFLOW_VIEW', 'REJECTION_MANAGE', 'REPROCESSING_MANAGE', 'REPORTS_VIEW'],
      isActive: true,
    },
    // Backward-compatible legacy test logins scoped to APPL
    {
      name: 'Unit 1 Supervisor',
      email: 'supervisor.unit_1@toordal.test',
      passwordHash,
      role: 'SUPERVISOR',
      unit: appl._id,
      allowedMills: [appl._id, butler._id, desi._id],
      permissions: User.ALL_PERMISSIONS,
      isActive: true,
    },
    {
      name: 'Unit 1 Operator',
      email: 'operator.unit_1@toordal.test',
      passwordHash,
      role: 'OPERATOR',
      unit: appl._id,
      allowedMills: [appl._id],
      permissions: ['PRODUCTION_TRANSFER', 'INTAKE_CREATE', 'WORKFLOW_VIEW', 'REJECTION_MANAGE', 'REPROCESSING_MANAGE'],
      isActive: true,
    },
  ]);

  // Create basic silo Location entries per mill for legacy /silos screen compatibility
  await Location.insertMany([
    { unit: appl._id, code: 'APPL_INTAKE_BIN', name: 'APPL Intake Bin', type: 'SILO', capacityKg: 50000, lastActivityAt: new Date() },
    { unit: butler._id, code: 'BUTLER_INTAKE_BIN', name: 'Butler Intake Bin', type: 'SILO', capacityKg: 50000, lastActivityAt: new Date() },
    { unit: desi._id, code: 'DESI_INTAKE_BIN', name: 'Desi Intake Bin', type: 'SILO', capacityKg: 50000, lastActivityAt: new Date() },
  ]);

  await Configuration.create({
    key: 'TARGET_BASE_MOISTURE',
    value: 10,
    scope: 'GLOBAL',
    unit: null,
    setBy: users[0]._id,
  });

  // Seed 1 sample active batch per mill using the workflow engine
  const rawMat = await Material.findOne({ code: 'RAW_TOOR' });
  await createBatchFromIntake({
    millId: appl._id,
    rawMaterialId: rawMat._id,
    initialQtyKg: 1000,
    batchNumber: 'APPL-B001',
    notes: 'Sample APPL raw batch',
    userId: users[2]._id,
  });

  await createBatchFromIntake({
    millId: butler._id,
    rawMaterialId: rawMat._id,
    initialQtyKg: 1500,
    batchNumber: 'BUTLER-B001',
    notes: 'Sample Butler Mill raw batch',
    userId: users[3]._id,
  });

  await createBatchFromIntake({
    millId: desi._id,
    rawMaterialId: rawMat._id,
    initialQtyKg: 2000,
    batchNumber: 'DESI-B001',
    notes: 'Sample Desi Mill raw batch',
    userId: users[4]._id,
  });

  console.log('\n✅ PORWAL AGRO SEED COMPLETED!');
  console.log('Mills: APPL (15 steps), Butler Mill (21 steps), Desi Mill (24 steps)');
  console.log('Logins (password: password123):');
  console.log('  Admin:             admin@porwalagro.test');
  console.log('  Supervisor (All):  supervisor@porwalagro.test');
  console.log('  Operator (APPL):   operator.appl@porwalagro.test');
  console.log('  Operator (Butler): operator.butler@porwalagro.test');
  console.log('  Operator (Desi):   operator.desi@porwalagro.test');
  process.exit(0);
}

seed().catch((err) => {
  console.error('[seed error]:', err);
  process.exit(1);
});

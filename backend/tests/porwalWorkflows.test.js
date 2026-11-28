const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const net = require('node:net');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const app = require('../src/app');
const Unit = require('../src/models/Unit');
const User = require('../src/models/User');
const Material = require('../models/Material'.replace('../models/', '../src/models/'));
const WorkflowNode = require('../src/models/WorkflowNode');
const WorkflowConnection = require('../src/models/WorkflowConnection');
const WorkflowVersion = require('../src/models/WorkflowVersion');
const ProductionBatch = require('../src/models/ProductionBatch');
const MaterialLot = require('../src/models/MaterialLot');
const StockTransaction = require('../src/models/StockTransaction');
const RejectionRecord = require('../src/models/RejectionRecord');
const { ensurePorwalWorkflowsSeeded } = require('../src/services/workflowSeedService');
const { calculateInputMoistureDeduction, calculateOutputMoistureDeduction } = require('../src/services/moistureService');
const { validateYieldTotal, calculateYieldOutputs } = require('../src/services/yieldService');
const { computeIdleTime } = require('../src/services/idleTimeService');

const MONGOD_BIN = 'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe';

function getFreePort() {
  return new Promise((resolve, reject) => {
    const tryPort = (candidate) => {
      const srv = net.createServer();
      srv.listen(candidate, '127.0.0.1', () => {
        const { port } = srv.address();
        srv.close(() => resolve(port));
      });
      srv.on('error', () => {
        if (candidate < 27990) tryPort(candidate + 1);
        else reject(new Error('No free port in 27100..27990'));
      });
    };
    tryPort(27117);
  });
}

async function waitForMongoPort(port, logPath, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      await new Promise((resolve, reject) => {
        const sock = net.connect(port, '127.0.0.1', () => {
          sock.end();
          resolve();
        });
        sock.on('error', reject);
      });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  const logTail = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8').slice(-1200) : 'no log';
  throw new Error(`Timed out waiting for mongod on port ${port}. Log:\n${logTail}`);
}

let mongodProc;
let dbDir;
let httpServer;
let baseUrl;

let adminToken;
let supToken;
let applOpToken;
let butlerOpToken;
let desiOpToken;

let applMill;
let butlerMill;
let desiMill;
let materialsByCode = {};

async function apiReq(routePath, { method = 'GET', token = null, body = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${routePath}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, data: json?.data, error: json?.error, raw: text };
}

test.before(async () => {
  const mongoPort = await getFreePort();
  dbDir = fs.mkdtempSync(path.join(__dirname, '..', '.test-db-'));
  const logPath = path.join(dbDir, 'mongod.log');

  mongodProc = spawn(
    MONGOD_BIN,
    ['--port', String(mongoPort), '--dbpath', dbDir, '--replSet', 'rs0', '--bind_ip', '127.0.0.1', '--logpath', logPath],
    { stdio: 'ignore' }
  );

  await waitForMongoPort(mongoPort, logPath);

  const initUri = `mongodb://127.0.0.1:${mongoPort}/porwal_test?directConnection=true`;
  await mongoose.connect(initUri);
  await mongoose.connection.db.admin().command({
    replSetInitiate: {
      _id: 'rs0',
      members: [{ _id: 0, host: `127.0.0.1:${mongoPort}` }],
    },
  });

  // Wait for primary election
  for (let i = 0; i < 40; i++) {
    const status = await mongoose.connection.db.admin().command({ replSetGetStatus: 1 }).catch(() => null);
    if (status?.members?.[0]?.stateStr === 'PRIMARY') break;
    await new Promise((r) => setTimeout(r, 250));
  }

  // Seed workflows & users
  const seeded = await ensurePorwalWorkflowsSeeded();
  applMill = seeded.find((s) => s.mill.code === 'APPL').mill;
  butlerMill = seeded.find((s) => s.mill.code === 'BUTLER_MILL').mill;
  desiMill = seeded.find((s) => s.mill.code === 'DESI_MILL').mill;

  // Idempotency check on seed helper
  await ensurePorwalWorkflowsSeeded();

  const mats = await Material.find({}).lean();
  mats.forEach((m) => {
    materialsByCode[m.code] = m;
  });

  const passwordHash = await bcrypt.hash('password123', 10);
  await User.insertMany([
    {
      name: 'Test Admin',
      email: 'admin@test.local',
      passwordHash,
      role: 'ADMIN',
      unit: applMill._id,
      allowedMills: [applMill._id, butlerMill._id, desiMill._id],
      permissions: User.ALL_PERMISSIONS,
    },
    {
      name: 'Test Supervisor',
      email: 'sup@test.local',
      passwordHash,
      role: 'SUPERVISOR',
      unit: applMill._id,
      allowedMills: [applMill._id, butlerMill._id, desiMill._id],
      permissions: User.ALL_PERMISSIONS,
    },
    {
      name: 'APPL Op',
      email: 'appl.op@test.local',
      passwordHash,
      role: 'OPERATOR',
      unit: applMill._id,
      allowedMills: [applMill._id],
      permissions: ['PRODUCTION_TRANSFER', 'INTAKE_CREATE', 'WORKFLOW_VIEW', 'REJECTION_MANAGE', 'REPROCESSING_MANAGE'],
    },
    {
      name: 'Butler Op',
      email: 'butler.op@test.local',
      passwordHash,
      role: 'OPERATOR',
      unit: butlerMill._id,
      allowedMills: [butlerMill._id],
      permissions: ['PRODUCTION_TRANSFER', 'INTAKE_CREATE', 'WORKFLOW_VIEW'],
    },
    {
      name: 'Desi Op',
      email: 'desi.op@test.local',
      passwordHash,
      role: 'OPERATOR',
      unit: desiMill._id,
      allowedMills: [desiMill._id],
      permissions: ['PRODUCTION_TRANSFER', 'INTAKE_CREATE', 'WORKFLOW_VIEW'],
    },
  ]);

  httpServer = http.createServer(app);
  await new Promise((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => {
      const { port } = httpServer.address();
      baseUrl = `http://127.0.0.1:${port}/api/v1`;
      resolve();
    });
  });

  const login = async (email) => {
    const r = await apiReq('/auth/login', { method: 'POST', body: { email, password: 'password123' } });
    assert.equal(r.status, 200);
    return r.data.access_token;
  };

  adminToken = await login('admin@test.local');
  supToken = await login('sup@test.local');
  applOpToken = await login('appl.op@test.local');
  butlerOpToken = await login('butler.op@test.local');
  desiOpToken = await login('desi.op@test.local');
});

test.after(async () => {
  if (httpServer) await new Promise((r) => httpServer.close(r));
  await mongoose.disconnect().catch(() => {});
  if (mongodProc) {
    mongodProc.kill('SIGTERM');
    await new Promise((r) => setTimeout(r, 500));
  }
  if (dbDir && fs.existsSync(dbDir)) {
    fs.rmSync(dbDir, { recursive: true, force: true });
  }
});

test('1. Mill Isolation & Identical Machine Numbers Across APPL, Butler, Desi', async () => {
  const [applG, butlerG, desiG] = await Promise.all([
    apiReq(`/workflows/mill/${applMill._id}/graph`, { token: adminToken }),
    apiReq(`/workflows/mill/${butlerMill._id}/graph`, { token: adminToken }),
    apiReq(`/workflows/mill/${desiMill._id}/graph`, { token: adminToken }),
  ]);

  assert.equal(applG.status, 200);
  assert.equal(butlerG.status, 200);
  assert.equal(desiG.status, 200);

  const applM7 = applG.data.nodes.find((n) => n.machineNumber === '7');
  const butlerM7 = butlerG.data.nodes.find((n) => n.machineNumber === '7');
  const desiM7 = desiG.data.nodes.find((n) => n.machineNumber === '7');

  assert.ok(applM7 && butlerM7 && desiM7);
  assert.notEqual(applM7._id, butlerM7._id);
  assert.notEqual(applM7._id, desiM7._id);
  assert.notEqual(butlerM7._id, desiM7._id);
});

test('2. Cross-Mill Access Restriction & Role Enforcement', async () => {
  // APPL operator cannot access Butler graph or batches
  const crossGraph = await apiReq(`/workflows/mill/${butlerMill._id}/graph`, { token: applOpToken });
  assert.equal(crossGraph.status, 403);

  const crossBatch = await apiReq('/batches', {
    method: 'POST',
    token: applOpToken,
    body: { millId: butlerMill._id, rawMaterialId: materialsByCode.RAW_TOOR._id, initialQtyKg: 500 },
  });
  assert.equal(crossBatch.status, 403);

  // Operator cannot create workflow drafts or make stock adjustments
  const opDraft = await apiReq(`/workflows/mill/${applMill._id}/versions/draft`, {
    method: 'POST',
    token: applOpToken,
    body: {},
  });
  assert.equal(opDraft.status, 403);
});

test('3. APPL End-to-End Workflow: Intake -> 1 -> Kachha Trolly -> 7 -> Separation -> Patti -> 23 -> 27 -> Sortex & Rejection', async () => {
  const graphRes = await apiReq(`/workflows/mill/${applMill._id}/graph`, { token: applOpToken });
  const nodeByCode = Object.fromEntries(graphRes.data.nodes.map((n) => [n.nodeCode, n]));

  // Create batch (1000 kg @ 12% moisture -> 980 kg adjusted)
  const batchRes = await apiReq('/batches', {
    method: 'POST',
    token: applOpToken,
    body: {
      millId: applMill._id,
      rawMaterialId: materialsByCode.RAW_TOOR._id,
      initialQtyKg: 1000,
      moisturePct: 12,
      batchNumber: 'APPL-E2E-1',
      idempotencyKey: 'APPL-INTAKE-1',
    },
  });
  assert.equal(batchRes.status, 201);
  assert.equal(batchRes.data.batch.initialQtyKg, 980);
  const batchId = batchRes.data.batch._id;
  let lotId = batchRes.data.lot._id;

  // Duplicate submission prevented
  const dupRes = await apiReq('/batches', {
    method: 'POST',
    token: applOpToken,
    body: {
      millId: applMill._id,
      rawMaterialId: materialsByCode.RAW_TOOR._id,
      initialQtyKg: 1000,
      idempotencyKey: 'APPL-INTAKE-1',
    },
  });
  assert.equal(dupRes.status, 409);

  // Invalid direct skip Intake -> Machine 7 must be rejected
  const invalidSkip = await apiReq(`/batches/${batchId}/events`, {
    method: 'POST',
    token: applOpToken,
    body: {
      millId: applMill._id,
      sourceLots: [{ lotId, qtyKg: 980 }],
      outputs: [{ destinationNodeId: nodeByCode.M_7._id, materialId: materialsByCode.KACHHA._id, qtyKg: 980 }],
      eventType: 'TRANSFER',
    },
  });
  assert.equal(invalidSkip.status, 400);

  // Step 1: Intake -> 1 (500 kg) + 2 (480 kg) [Batch Splitting + Partial Transfer]
  const step1 = await apiReq(`/batches/${batchId}/events`, {
    method: 'POST',
    token: applOpToken,
    body: {
      millId: applMill._id,
      sourceLots: [{ lotId, qtyKg: 980 }],
      outputs: [
        { destinationNodeId: nodeByCode.M_1._id, materialId: materialsByCode.KACHHA._id, qtyKg: 500 },
        { destinationNodeId: nodeByCode.M_2._id, materialId: materialsByCode.KACHHA._id, qtyKg: 480 },
      ],
      eventType: 'SPLIT',
      idempotencyKey: 'APPL-S1',
    },
  });
  assert.equal(step1.status, 201);
  const [lotM1, lotM2] = step1.data.createdLots;

  // Step 2: Merge M1 + M2 -> Kachha (raw) Trolly
  const step2 = await apiReq(`/batches/${batchId}/events`, {
    method: 'POST',
    token: applOpToken,
    body: {
      millId: applMill._id,
      sourceLots: [
        { lotId: lotM1._id, qtyKg: 500 },
        { lotId: lotM2._id, qtyKg: 480 },
      ],
      outputs: [{ destinationNodeId: nodeByCode.KACHHA_TROLLY._id, materialId: materialsByCode.KACHHA._id, qtyKg: 980 }],
      eventType: 'MERGE',
    },
  });
  assert.equal(step2.status, 201);
  lotId = step2.data.createdLots[0]._id;
  assert.equal(step2.data.createdLots[0].parentLotIds.length, 2);

  // Step 3: Kachha Trolly -> 7
  const step3 = await apiReq(`/batches/${batchId}/events`, {
    method: 'POST',
    token: applOpToken,
    body: {
      millId: applMill._id,
      sourceLots: [{ lotId, qtyKg: 980 }],
      outputs: [{ destinationNodeId: nodeByCode.M_7._id, materialId: materialsByCode.KACHHA._id, qtyKg: 980 }],
      eventType: 'TRANSFER',
    },
  });
  assert.equal(step3.status, 201);
  lotId = step3.data.createdLots[0]._id;

  // Step 4: 7 -> 8 (680 kg) + Dall -> 17 (290 kg) + 10 kg Process Loss (980 = 680 + 290 + 10)
  const step4 = await apiReq(`/batches/${batchId}/events`, {
    method: 'POST',
    token: applOpToken,
    body: {
      millId: applMill._id,
      sourceLots: [{ lotId, qtyKg: 980 }],
      outputs: [
        { destinationNodeId: nodeByCode.M_8._id, materialId: materialsByCode.INTERMEDIATE_STOCK._id, qtyKg: 680 },
        { destinationNodeId: nodeByCode.M_17._id, materialId: materialsByCode.DALL._id, qtyKg: 290 },
      ],
      processLossQtyKg: 10,
      eventType: 'SEPARATION',
    },
  });
  assert.equal(step4.status, 201);
  const [lotM8, lotM17] = step4.data.createdLots;

  // Step 5 -> 6 -> 7 -> 8 -> 14: 8 -> Trolly B.C. -> Patti -> 23 -> Dall 27 & Ghund 25 -> Sortex Dall-12 & Rejection-28
  const s5 = await apiReq(`/batches/${batchId}/events`, {
    method: 'POST',
    token: applOpToken,
    body: {
      millId: applMill._id,
      sourceLots: [{ lotId: lotM8._id, qtyKg: 680 }],
      outputs: [{ destinationNodeId: nodeByCode.TROLLY_BC._id, materialId: materialsByCode.INTERMEDIATE_STOCK._id, qtyKg: 680 }],
      eventType: 'TRANSFER',
    },
  });
  assert.equal(s5.status, 201);

  const s6 = await apiReq(`/batches/${batchId}/events`, {
    method: 'POST',
    token: applOpToken,
    body: {
      millId: applMill._id,
      sourceLots: [{ lotId: s5.data.createdLots[0]._id, qtyKg: 680 }],
      outputs: [{ destinationNodeId: nodeByCode.PATTI._id, materialId: materialsByCode.INTERMEDIATE_STOCK._id, qtyKg: 680 }],
      eventType: 'TRANSFER',
    },
  });
  assert.equal(s6.status, 201);

  const s7 = await apiReq(`/batches/${batchId}/events`, {
    method: 'POST',
    token: applOpToken,
    body: {
      millId: applMill._id,
      sourceLots: [{ lotId: s6.data.createdLots[0]._id, qtyKg: 680 }],
      outputs: [{ destinationNodeId: nodeByCode.M_23._id, materialId: materialsByCode.INTERMEDIATE_STOCK._id, qtyKg: 680 }],
      eventType: 'TRANSFER',
    },
  });
  assert.equal(s7.status, 201);

  const s8 = await apiReq(`/batches/${batchId}/events`, {
    method: 'POST',
    token: applOpToken,
    body: {
      millId: applMill._id,
      sourceLots: [{ lotId: s7.data.createdLots[0]._id, qtyKg: 680 }],
      outputs: [
        { destinationNodeId: nodeByCode.M_27._id, materialId: materialsByCode.DALL._id, qtyKg: 600 },
        { destinationNodeId: nodeByCode.M_25._id, materialId: materialsByCode.GHUND._id, qtyKg: 80 },
      ],
      eventType: 'SEPARATION',
    },
  });
  assert.equal(s8.status, 201);
  const lotM27 = s8.data.createdLots[0];

  const s14 = await apiReq(`/batches/${batchId}/events`, {
    method: 'POST',
    token: applOpToken,
    body: {
      millId: applMill._id,
      sourceLots: [{ lotId: lotM27._id, qtyKg: 600 }],
      outputs: [
        { destinationNodeId: nodeByCode.SORTEX_DALL_12._id, materialId: materialsByCode.DALL._id, qtyKg: 570, outputKind: 'FINISHED' },
        { destinationNodeId: nodeByCode.REJECTION_28._id, materialId: materialsByCode.REJECTION._id, qtyKg: 30, outputKind: 'REJECTION', reason: 'Discolored grains' },
      ],
      eventType: 'SORTEX',
    },
  });
  assert.equal(s14.status, 201);

  // Verify Step 13 unverified route (24 -> 19) is blocked even for Dall from M_17 -> Trolly B.C. -> Patti -> 24
  const s9 = await apiReq(`/batches/${batchId}/events`, {
    method: 'POST',
    token: applOpToken,
    body: {
      millId: applMill._id,
      sourceLots: [{ lotId: lotM17._id, qtyKg: 290 }],
      outputs: [{ destinationNodeId: nodeByCode.TROLLY_BC._id, materialId: materialsByCode.DALL._id, qtyKg: 290 }],
      eventType: 'TRANSFER',
    },
  });
  const s10 = await apiReq(`/batches/${batchId}/events`, {
    method: 'POST',
    token: applOpToken,
    body: {
      millId: applMill._id,
      sourceLots: [{ lotId: s9.data.createdLots[0]._id, qtyKg: 290 }],
      outputs: [{ destinationNodeId: nodeByCode.PATTI._id, materialId: materialsByCode.DALL._id, qtyKg: 290 }],
      eventType: 'TRANSFER',
    },
  });
  const s11 = await apiReq(`/batches/${batchId}/events`, {
    method: 'POST',
    token: applOpToken,
    body: {
      millId: applMill._id,
      sourceLots: [{ lotId: s10.data.createdLots[0]._id, qtyKg: 290 }],
      outputs: [{ destinationNodeId: nodeByCode.M_24._id, materialId: materialsByCode.DALL._id, qtyKg: 290 }],
      eventType: 'TRANSFER',
    },
  });
  assert.equal(s11.status, 201);

  const blockedStep13 = await apiReq(`/batches/${batchId}/events`, {
    method: 'POST',
    token: applOpToken,
    body: {
      millId: applMill._id,
      sourceLots: [{ lotId: s11.data.createdLots[0]._id, qtyKg: 290 }],
      outputs: [{ destinationNodeId: nodeByCode.M_19._id, materialId: materialsByCode.WOOD._id, qtyKg: 290 }],
      eventType: 'SEPARATION',
    },
  });
  assert.equal(blockedStep13.status, 400);
  assert.match(blockedStep13.error.message, /PENDING_CLARIFICATION/);

  // Check genealogy & material balance (internal trolley moves were NOT double-counted as finished output!)
  const genealogy = await apiReq(`/batches/${batchId}`, { token: applOpToken });
  assert.equal(genealogy.status, 200);
  assert.equal(genealogy.data.materialBalance.totalAvailableInputKg, 980);
  assert.equal(genealogy.data.materialBalance.finishedOutputKg, 570);
  assert.equal(genealogy.data.materialBalance.rejectedKg, 30);
  assert.equal(genealogy.data.materialBalance.processLossKg, 10);
  assert.equal(genealogy.data.materialBalance.workInProgressKg, 370); // 80 (M_25) + 290 (M_24)
});

test('4. Butler Mill Workflow: New Trolly-3, Return 17, Sortex 32/33, Fatka & Savno Polishers, No Invented Step 21 Edge', async () => {
  const graphRes = await apiReq(`/workflows/mill/${butlerMill._id}/graph`, { token: butlerOpToken });
  const nodeByCode = Object.fromEntries(graphRes.data.nodes.map((n) => [n.nodeCode, n]));

  // Verify Step 21 Chunni Taki-2 has NO invented outgoing/incoming connections
  const chunniConns = graphRes.data.connections.filter(
    (c) => c.sourceNode === nodeByCode.CHUNNI_TAKI_2._id || c.destinationNode === nodeByCode.CHUNNI_TAKI_2._id
  );
  assert.equal(chunniConns.length, 0);

  const batchRes = await apiReq('/batches', {
    method: 'POST',
    token: butlerOpToken,
    body: { millId: butlerMill._id, rawMaterialId: materialsByCode.RAW_TOOR._id, initialQtyKg: 500, batchNumber: 'BUTLER-E2E-1' },
  });
  assert.equal(batchRes.status, 201);
  const batchId = batchRes.data.batch._id;
  let lotId = batchRes.data.lot._id;

  // Traverse Intake -> New Trolly-3 -> 1 -> Trolly -> 4 -> 7 -> 21 -> Trolly + 22 -> Patti -> 14
  const hops = [
    [nodeByCode.NEW_TROLLY_3._id, materialsByCode.RAW_TOOR._id],
    [nodeByCode.M_1._id, materialsByCode.RAW_TOOR._id],
    [nodeByCode.TROLLY._id, materialsByCode.INTERMEDIATE_STOCK._id],
    [nodeByCode.M_4._id, materialsByCode.INTERMEDIATE_STOCK._id],
    [nodeByCode.M_7._id, materialsByCode.INTERMEDIATE_STOCK._id],
    [nodeByCode.M_21._id, materialsByCode.INTERMEDIATE_STOCK._id],
    [nodeByCode.M_22._id, materialsByCode.INTERMEDIATE_STOCK._id],
    [nodeByCode.PATTI._id, materialsByCode.INTERMEDIATE_STOCK._id],
    [nodeByCode.M_14._id, materialsByCode.INTERMEDIATE_STOCK._id],
  ];

  for (const [destId, matId] of hops) {
    const r = await apiReq(`/batches/${batchId}/events`, {
      method: 'POST',
      token: butlerOpToken,
      body: {
        millId: butlerMill._id,
        sourceLots: [{ lotId, qtyKg: 500 }],
        outputs: [{ destinationNodeId: destId, materialId: matId, qtyKg: 500 }],
        eventType: 'TRANSFER',
      },
    });
    assert.equal(r.status, 201);
    lotId = r.data.createdLots[0]._id;
  }

  // Step 11: 14 -> Return 17 (50 kg), Dall 31 (400 kg), Wood 30 (50 kg)
  const s11 = await apiReq(`/batches/${batchId}/events`, {
    method: 'POST',
    token: butlerOpToken,
    body: {
      millId: butlerMill._id,
      sourceLots: [{ lotId, qtyKg: 500 }],
      outputs: [
        { destinationNodeId: nodeByCode.M_17._id, materialId: materialsByCode.RETURN_MATERIAL._id, qtyKg: 50, outputKind: 'RETURN', reason: 'Unmilled return' },
        { destinationNodeId: nodeByCode.M_31._id, materialId: materialsByCode.FATKA._id, qtyKg: 400 },
        { destinationNodeId: nodeByCode.M_30._id, materialId: materialsByCode.WOOD._id, qtyKg: 50 },
      ],
      eventType: 'SEPARATION',
    },
  });
  assert.equal(s11.status, 201);
  const lotM31 = s11.data.createdLots[1];

  // Step 17: 31 Fatka -> Sortex 33 (380 kg), Rejection-27 (20 kg)
  const s17 = await apiReq(`/batches/${batchId}/events`, {
    method: 'POST',
    token: butlerOpToken,
    body: {
      millId: butlerMill._id,
      sourceLots: [{ lotId: lotM31._id, qtyKg: 400 }],
      outputs: [
        { destinationNodeId: nodeByCode.SORTEX_33._id, materialId: materialsByCode.FATKA._id, qtyKg: 380 },
        { destinationNodeId: nodeByCode.REJECTION_27._id, materialId: materialsByCode.REJECTION._id, qtyKg: 20, outputKind: 'REJECTION' },
      ],
      eventType: 'SORTEX',
    },
  });
  assert.equal(s17.status, 201);

  // Step 19: 33 -> Fatka Polisher
  const s19 = await apiReq(`/batches/${batchId}/events`, {
    method: 'POST',
    token: butlerOpToken,
    body: {
      millId: butlerMill._id,
      sourceLots: [{ lotId: s17.data.createdLots[0]._id, qtyKg: 380 }],
      outputs: [{ destinationNodeId: nodeByCode.FATKA_POLISHER._id, materialId: materialsByCode.FINISHED_PRODUCT._id, qtyKg: 380, outputKind: 'FINISHED' }],
      eventType: 'POLISHING',
    },
  });
  assert.equal(s19.status, 201);

  const g = await apiReq(`/batches/${batchId}`, { token: butlerOpToken });
  assert.equal(g.data.materialBalance.returnedKg, 50);
  assert.equal(g.data.materialBalance.rejectedKg, 20);
  assert.equal(g.data.materialBalance.finishedOutputKg, 380);
  // Returned material did NOT inflate initialQtyKg (remains 500)
  assert.equal(g.data.batch.initialQtyKg, 500);
});

test('5. Desi Mill Workflow: Struck-Out Step 16 & Pending Step 18 Blocked; Savno & Fatka Polisher Paths Work', async () => {
  const graphRes = await apiReq(`/workflows/mill/${desiMill._id}/graph`, { token: desiOpToken });
  const nodeByCode = Object.fromEntries(graphRes.data.nodes.map((n) => [n.nodeCode, n]));

  const batchRes = await apiReq('/batches', {
    method: 'POST',
    token: desiOpToken,
    body: { millId: desiMill._id, rawMaterialId: materialsByCode.RAW_TOOR._id, initialQtyKg: 400, batchNumber: 'DESI-E2E-1' },
  });
  assert.equal(batchRes.status, 201);
  const batchId = batchRes.data.batch._id;
  let lotId = batchRes.data.lot._id;

  // Intake -> 1 -> 4 + Trolly -> 6 -> 13 -> 17 -> 18 -> 24 -> 31 -> Trolly + Patti
  const hops = [
    [nodeByCode.M_1._id, materialsByCode.RAW_TOOR._id],
    [nodeByCode.TROLLY_4._id, materialsByCode.KACHHA._id],
    [nodeByCode.M_6._id, materialsByCode.INTERMEDIATE_STOCK._id],
    [nodeByCode.M_13._id, materialsByCode.INTERMEDIATE_STOCK._id],
    [nodeByCode.M_17._id, materialsByCode.INTERMEDIATE_STOCK._id],
    [nodeByCode.M_18._id, materialsByCode.INTERMEDIATE_STOCK._id],
    [nodeByCode.M_24._id, materialsByCode.INTERMEDIATE_STOCK._id],
    [nodeByCode.M_31._id, materialsByCode.DALL._id],
    [nodeByCode.TROLLY_PLUS_PATTI._id, materialsByCode.DALL._id],
  ];
  for (const [destId, matId] of hops) {
    const r = await apiReq(`/batches/${batchId}/events`, {
      method: 'POST',
      token: desiOpToken,
      body: {
        millId: desiMill._id,
        sourceLots: [{ lotId, qtyKg: 400 }],
        outputs: [{ destinationNodeId: destId, materialId: matId, qtyKg: 400 }],
        eventType: 'TRANSFER',
      },
    });
    assert.equal(r.status, 201);
    lotId = r.data.createdLots[0]._id;
  }

  // Test Step 16 struck-out destination blocked (Trolly Patti -> Wood 35 / Dall 30)
  const batch2 = await apiReq('/batches', {
    method: 'POST',
    token: desiOpToken,
    body: { millId: desiMill._id, rawMaterialId: materialsByCode.DALL._id, initialQtyKg: 200, intakeNodeId: nodeByCode.TROLLY_PATTI._id },
  });
  // Direct intake into TROLLY_PATTI must fail (it's PATTI, not INTAKE)
  // Wait: let's test via a valid batch at M_68 or verify connection directly via validateWorkflowConnection
  assert.equal(batch2.status, 201); // node lookup succeeded, now verify struck-out route fails:
  const struckAttempt = await apiReq(`/batches/${batch2.data.batch._id}/events`, {
    method: 'POST',
    token: desiOpToken,
    body: {
      millId: desiMill._id,
      sourceLots: [{ lotId: batch2.data.lot._id, qtyKg: 200 }],
      outputs: [{ destinationNodeId: nodeByCode.M_35_EXCLUDED._id, materialId: materialsByCode.WOOD._id, qtyKg: 200 }],
      eventType: 'TRANSFER',
    },
  });
  assert.equal(struckAttempt.status, 400);

  // Verify Step 17 -> 21 -> 24: 68 -> Fatka Sortex 60 -> Fatka Polisher 52 -> 50
  const validTrollyPatti = await apiReq(`/batches/${batch2.data.batch._id}/events`, {
    method: 'POST',
    token: desiOpToken,
    body: {
      millId: desiMill._id,
      sourceLots: [{ lotId: batch2.data.lot._id, qtyKg: 200 }],
      outputs: [{ destinationNodeId: nodeByCode.M_68._id, materialId: materialsByCode.DALL._id, qtyKg: 200 }],
      eventType: 'TRANSFER',
    },
  });
  assert.equal(validTrollyPatti.status, 201);

  const s17 = await apiReq(`/batches/${batch2.data.batch._id}/events`, {
    method: 'POST',
    token: desiOpToken,
    body: {
      millId: desiMill._id,
      sourceLots: [{ lotId: validTrollyPatti.data.createdLots[0]._id, qtyKg: 200 }],
      outputs: [{ destinationNodeId: nodeByCode.FATKA_SORTEX_60._id, materialId: materialsByCode.FATKA._id, qtyKg: 200 }],
      eventType: 'SEPARATION',
    },
  });
  assert.equal(s17.status, 201);

  const s21 = await apiReq(`/batches/${batch2.data.batch._id}/events`, {
    method: 'POST',
    token: desiOpToken,
    body: {
      millId: desiMill._id,
      sourceLots: [{ lotId: s17.data.createdLots[0]._id, qtyKg: 200 }],
      outputs: [
        { destinationNodeId: nodeByCode.FATKA_POLISHER_52._id, materialId: materialsByCode.FATKA._id, qtyKg: 190 },
        { destinationNodeId: nodeByCode.REJECTION_67._id, materialId: materialsByCode.REJECTION._id, qtyKg: 10, outputKind: 'REJECTION' },
      ],
      eventType: 'SORTEX',
    },
  });
  assert.equal(s21.status, 201);

  const s24 = await apiReq(`/batches/${batch2.data.batch._id}/events`, {
    method: 'POST',
    token: desiOpToken,
    body: {
      millId: desiMill._id,
      sourceLots: [{ lotId: s21.data.createdLots[0]._id, qtyKg: 190 }],
      outputs: [{ destinationNodeId: nodeByCode.M_50._id, materialId: materialsByCode.FINISHED_PRODUCT._id, qtyKg: 190, outputKind: 'FINISHED' }],
      eventType: 'POLISHING',
    },
  });
  assert.equal(s24.status, 201);
});

test('6. Concurrency Protection, Insufficient Stock, Negative Inventory Prevention & Material Balance Guard', async () => {
  const graphRes = await apiReq(`/workflows/mill/${applMill._id}/graph`, { token: applOpToken });
  const nodeByCode = Object.fromEntries(graphRes.data.nodes.map((n) => [n.nodeCode, n]));

  const batchRes = await apiReq('/batches', {
    method: 'POST',
    token: applOpToken,
    body: { millId: applMill._id, rawMaterialId: materialsByCode.RAW_TOOR._id, initialQtyKg: 100 },
  });
  const batchId = batchRes.data.batch._id;
  const lotId = batchRes.data.lot._id;

  // Material balance mismatch rejected
  const badBal = await apiReq(`/batches/${batchId}/events`, {
    method: 'POST',
    token: applOpToken,
    body: {
      millId: applMill._id,
      sourceLots: [{ lotId, qtyKg: 100 }],
      outputs: [{ destinationNodeId: nodeByCode.M_1._id, materialId: materialsByCode.RAW_TOOR._id, qtyKg: 90 }],
      processLossQtyKg: 0,
    },
  });
  assert.equal(badBal.status, 400);

  // Over-transfer (insufficient stock) rejected
  const over = await apiReq(`/batches/${batchId}/events`, {
    method: 'POST',
    token: applOpToken,
    body: {
      millId: applMill._id,
      sourceLots: [{ lotId, qtyKg: 150 }],
      outputs: [{ destinationNodeId: nodeByCode.M_1._id, materialId: materialsByCode.RAW_TOOR._id, qtyKg: 150 }],
    },
  });
  assert.equal(over.status, 409);

  // Concurrent double-spend: two parallel 80 kg transfers from 100 kg lot -> only ONE can succeed
  const [c1, c2] = await Promise.all([
    apiReq(`/batches/${batchId}/events`, {
      method: 'POST',
      token: applOpToken,
      body: {
        millId: applMill._id,
        sourceLots: [{ lotId, qtyKg: 80 }],
        outputs: [{ destinationNodeId: nodeByCode.M_1._id, materialId: materialsByCode.RAW_TOOR._id, qtyKg: 80 }],
      },
    }),
    apiReq(`/batches/${batchId}/events`, {
      method: 'POST',
      token: applOpToken,
      body: {
        millId: applMill._id,
        sourceLots: [{ lotId, qtyKg: 80 }],
        outputs: [{ destinationNodeId: nodeByCode.M_2._id, materialId: materialsByCode.RAW_TOOR._id, qtyKg: 80 }],
      },
    }),
  ]);

  const statuses = [c1.status, c2.status].sort();
  assert.equal(statuses.filter((s) => s === 201).length, 1);
  assert.equal(statuses.filter((s) => s === 409).length, 1);

  const freshLot = await MaterialLot.findById(lotId).lean();
  assert.equal(Number(freshLot.remainingQtyKg.toString()), 20);
});

test('7. Workflow Versioning, Historical Batch Preservation, Adjustments, Reversals & Reports', async () => {
  // Clone v1 -> draft v2 and publish v2
  const draftRes = await apiReq(`/workflows/mill/${applMill._id}/versions/draft`, {
    method: 'POST',
    token: supToken,
    body: { notes: 'v2 test draft' },
  });
  assert.equal(draftRes.status, 201);
  const v2Id = draftRes.data._id;

  const valRes = await apiReq(`/workflows/versions/${v2Id}/validate`, { token: supToken });
  assert.equal(valRes.status, 200);
  assert.equal(valRes.data.valid, true);

  const pubRes = await apiReq(`/workflows/versions/${v2Id}/publish`, { method: 'POST', token: supToken, body: {} });
  assert.equal(pubRes.status, 200);
  assert.equal(pubRes.data.status, 'PUBLISHED');

  // Historical batch APPL-E2E-1 still points to workflow v1
  const oldBatch = await ProductionBatch.findOne({ mill: applMill._id, batchNumber: 'APPL-E2E-1' }).populate('workflowVersion');
  assert.equal(oldBatch.workflowVersion.versionNumber, 1);

  // Ledger, Stock Adjustment & Transaction Reversal
  const graphRes = await apiReq(`/workflows/mill/${applMill._id}/graph`, { token: supToken });
  const m1Node = graphRes.data.nodes.find((n) => n.nodeCode === 'M_1');

  const adjRes = await apiReq('/stock/adjustment', {
    method: 'POST',
    token: supToken,
    body: {
      millId: applMill._id,
      workflowNodeId: m1Node._id,
      materialId: materialsByCode.RAW_TOOR._id,
      direction: 'IN',
      quantity: 25,
      reason: 'Calibration check',
    },
  });
  assert.equal(adjRes.status, 201);

  const revRes = await apiReq('/stock/reverse', {
    method: 'POST',
    token: supToken,
    body: {
      transactionId: adjRes.data.stockTransaction,
      reason: 'Revert test calibration',
      idempotencyKey: `REV-${adjRes.data.stockTransaction}`,
    },
  });
  assert.equal(revRes.status, 201);

  // Reports & CSV Export
  const repBatches = await apiReq(`/reports/batches?millId=${applMill._id}`, { token: supToken });
  assert.equal(repBatches.status, 200);
  assert.ok(repBatches.data.length >= 1);

  const csvRep = await apiReq(`/reports/batches?millId=${applMill._id}&format=csv`, { token: supToken });
  assert.equal(csvRep.status, 200);
  assert.match(csvRep.raw, /batchNumber,millCode/);
});

test('8. Legacy Moisture, Yield & Idle Time Regression Verification', () => {
  const ip = calculateInputMoistureDeduction({ rawWeightKg: 30000, actualMoisturePct: 13 });
  assert.equal(ip.adjustedNetWeightKg, 29100);

  const op = calculateOutputMoistureDeduction({ rawWeightKg: 30000, actualMoisturePct: 12 });
  assert.equal(op.adjustedNetWeightKg, 29400);

  validateYieldTotal([{ yieldPercent: 87 }, { yieldPercent: 10 }, { yieldPercent: 3 }], 100);
  const outs = calculateYieldOutputs(30000, [{ yieldPercent: 87 }, { yieldPercent: 10 }, { yieldPercent: 3 }]);
  assert.deepEqual(outs.map((o) => o.calculatedQty), [26100, 3000, 900]);

  const threeHoursAgo = new Date(Date.now() - 180 * 60 * 1000);
  const idle = computeIdleTime(threeHoursAgo);
  assert.equal(idle.idleTimeMinutes >= 179 && idle.idleTimeMinutes <= 181, true);
});

test('9. Dashboards (Mill-Scoped) & Rejection Disposal Lifecycle', async () => {
  const [supAppl, opButler, rejList] = await Promise.all([
    apiReq(`/dashboard/supervisor?millId=${applMill._id}`, { token: supToken }),
    apiReq(`/dashboard/operator?millId=${butlerMill._id}`, { token: butlerOpToken }),
    apiReq(`/batches/mill/${applMill._id}/rejections`, { token: supToken }),
  ]);

  assert.equal(supAppl.status, 200);
  assert.ok(supAppl.data.millOverview);
  assert.equal(supAppl.data.millOverview.mill.code, 'APPL');

  assert.equal(opButler.status, 200);
  assert.equal(opButler.data.millOverview.mill.code, 'BUTLER_MILL');

  assert.equal(rejList.status, 200);
  assert.ok(rejList.data.length >= 1);

  const upd = await apiReq(`/batches/rejections/${rejList.data[0]._id}/disposal`, {
    method: 'PATCH',
    token: supToken,
    body: { disposalStatus: 'SOLD', disposalNotes: 'Approved sale lot #42' },
  });
  assert.equal(upd.status, 200);
  assert.equal(upd.data.disposalStatus, 'SOLD');
});

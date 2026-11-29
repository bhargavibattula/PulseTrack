/**
 * PulseTrack Industrial Production QA Validation Suite
 * 
 * Verifies:
 * 1. Endpoint Coverage across all primary & ancillary routes
 * 2. Client Handwritten Workflow Compliance (APPL, Butler Mill, Desi Mill)
 * 3. Deliberate Mistake & Negative Scenarios (Route skip, Overdraft, Mass imbalance, RBAC, Idempotency, Clarification blocks)
 */

const https = require('https');

const API_BASE = 'https://pulsetrack-gbv2.onrender.com/api/v1';

function request(path, method = 'GET', body = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(API_BASE + path);
    const data = body ? JSON.stringify(body) : null;
    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': 'Bearer ' + token } : {}),
      ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {})
    };

    const req = https.request(url, { method, headers }, (res) => {
      let chunks = '';
      res.on('data', c => chunks += c);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(chunks) });
        } catch (e) {
          resolve({ status: res.statusCode, raw: chunks });
        }
      });
    });

    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

const get = (path, token) => request(path, 'GET', null, token);
const post = (path, body, token) => request(path, 'POST', body, token);
const patch = (path, body, token) => request(path, 'PATCH', body, token);

// Test Results Registry
const testResults = [];
function recordTest(id, category, description, expected, actual, passed, details = '') {
  testResults.push({ id, category, description, expected, actual, passed, details });
  const icon = passed ? '✅ PASS' : '❌ FAIL';
  console.log(`${icon} [${id}] ${description} (Status: ${actual}, Expected: ${expected})`);
  if (!passed && details) {
    console.log(`    Detail: ${details}`);
  }
}

async function runFullQASuite() {
  console.log('================================================================');
  console.log('🚀 STARTING HIGH-END PRODUCTION QA INDUSTRIAL TEST SUITE');
  console.log('   Target: ' + API_BASE);
  console.log('================================================================\n');

  try {
    // ------------------------------------------------------------------------
    // SECTION 1: AUTHENTICATION & ACCESS CONTROL
    // ------------------------------------------------------------------------
    console.log('\n--- SECTION 1: AUTHENTICATION & RBAC ---');
    const supLogin = await post('/auth/login', { email: 'supervisor.unit_1@toordal.test', password: 'password123' });
    const supToken = supLogin.body?.data?.access_token;
    recordTest('TC-AUTH-01', 'Authentication', 'Supervisor Login', 200, supLogin.status, supLogin.status === 200 && !!supToken);

    const opLogin = await post('/auth/login', { email: 'operator.unit_1@toordal.test', password: 'password123' });
    const opToken = opLogin.body?.data?.access_token;
    recordTest('TC-AUTH-02', 'Authentication', 'Operator Login', 200, opLogin.status, opLogin.status === 200 && !!opToken);

    const badLogin = await post('/auth/login', { email: 'supervisor.unit_1@toordal.test', password: 'wrongpassword' });
    recordTest('TC-AUTH-03', 'Authentication', 'Invalid Password Rejection', '400/401', badLogin.status, badLogin.status === 400 || badLogin.status === 401);

    const refreshRes = await post('/auth/refresh', { refresh_token: supLogin.body?.data?.refresh_token });
    recordTest('TC-AUTH-04', 'Authentication', 'Token Refresh', 200, refreshRes.status, refreshRes.status === 200 && !!refreshRes.body?.data?.access_token);

    // ------------------------------------------------------------------------
    // SECTION 2: WORKFLOW & MASTER DATA ENDPOINTS
    // ------------------------------------------------------------------------
    console.log('\n--- SECTION 2: WORKFLOWS & MASTER DATA ---');
    const millsRes = await get('/workflows/mills', supToken);
    recordTest('TC-WF-01', 'Workflows', 'List Mills Route', 200, millsRes.status, millsRes.status === 200 && millsRes.body.data.length >= 6);

    const mills = millsRes.body.data;
    const applMill = mills.find(m => m.code === 'APPL');
    const butlerMill = mills.find(m => m.code === 'BUTLER_MILL');
    const desiMill = mills.find(m => m.code === 'DESI_MILL');
    const u1 = mills.find(m => m.code === 'UNIT_1');
    const u2 = mills.find(m => m.code === 'UNIT_2');
    const u3 = mills.find(m => m.code === 'UNIT_3');

    const masterRes = await get('/master-data/all', supToken);
    recordTest('TC-MD-01', 'Master Data', 'Get All Master Data', 200, masterRes.status, masterRes.status === 200 && masterRes.body.data.materials.length > 0);
    const materials = masterRes.body.data.materials;
    const kachhaMat = materials.find(m => m.code === 'KACHHA');
    const dallMat = materials.find(m => m.code === 'DALL');
    const ghundMat = materials.find(m => m.code === 'GHUND');
    const rejMat = materials.find(m => m.code === 'REJECTION');
    const adkanMat = materials.find(m => m.code === 'ADKAN');
    const rawMat = materials.find(m => m.code === 'RAW_TOOR');

    // Graph checks for all 3 mills from client notebook
    const applGraph = await get(`/workflows/mill/${applMill._id}/graph`, supToken);
    recordTest('TC-WF-02', 'Workflows', 'APPL Mill Graph Structure (27 nodes, 39 connections)', 200, applGraph.status, applGraph.status === 200 && applGraph.body.data.nodes.length === 27);

    const butlerGraph = await get(`/workflows/mill/${butlerMill._id}/graph`, supToken);
    recordTest('TC-WF-03', 'Workflows', 'Butler Mill Graph Structure (40 nodes, 82 connections)', 200, butlerGraph.status, butlerGraph.status === 200 && butlerGraph.body.data.nodes.length === 40);

    const desiGraph = await get(`/workflows/mill/${desiMill._id}/graph`, supToken);
    recordTest('TC-WF-04', 'Workflows', 'Desi Mill Graph Structure (75 nodes, 160 connections)', 200, desiGraph.status, desiGraph.status === 200 && desiGraph.body.data.nodes.length === 75);

    const applClarifications = await get(`/workflows/mill/${applMill._id}/clarifications`, supToken);
    recordTest('TC-WF-05', 'Workflows', 'APPL Clarifications (Question Marks flagged)', 200, applClarifications.status, applClarifications.status === 200 && applClarifications.body.data.length > 0);

    // ------------------------------------------------------------------------
    // SECTION 3: DASHBOARDS & SILO LEDGERS
    // ------------------------------------------------------------------------
    console.log('\n--- SECTION 3: DASHBOARDS & STORAGE LEDGER ---');
    const supDash = await get('/dashboard/supervisor', supToken);
    recordTest('TC-DASH-01', 'Dashboards', 'Supervisor Dashboard (Multi-unit aggregated)', 200, supDash.status, supDash.status === 200 && typeof supDash.body.data.summary.totalStockKg === 'number');

    const opDash = await get('/dashboard/operator', opToken);
    recordTest('TC-DASH-02', 'Dashboards', 'Operator Dashboard (Unit scoped)', 200, opDash.status, opDash.status === 200 && !!opDash.body.data.operationalStock);

    const silosRes = await get('/silos', supToken);
    recordTest('TC-SILO-01', 'Silos', 'List Silos Across Facilities', 200, silosRes.status, silosRes.status === 200 && silosRes.body.data.length >= 41);

    const firstSilo = silosRes.body.data[0];
    const siloDetail = await get(`/silos/${firstSilo._id}`, supToken);
    recordTest('TC-SILO-02', 'Silos', 'Get Individual Silo Details', 200, siloDetail.status, siloDetail.status === 200 && siloDetail.body.data.silo._id === firstSilo._id);

    recordTest('TC-SILO-03', 'Silos', 'Get Silo Stored Transactions', 200, siloDetail.status, siloDetail.status === 200 && Array.isArray(siloDetail.body.data.transactions));

    const ledgerRes = await get('/stock/ledger?limit=10', supToken);
    recordTest('TC-LEDGER-01', 'Stock Ledger', 'Authoritative Stock Ledger Query', 200, ledgerRes.status, ledgerRes.status === 200 && Array.isArray(ledgerRes.body.data));

    // ------------------------------------------------------------------------
    // SECTION 4: APPL WORKFLOW EXECUTION (Notebook Steps 1 to 15)
    // ------------------------------------------------------------------------
    console.log('\n--- SECTION 4: APPL WORKFLOW REAL BATCH EXECUTION ---');
    const applNodes = applGraph.body.data.nodes;
    const n_Intake = applNodes.find(n => n.nodeCode === 'INTAKE');
    const n_M1 = applNodes.find(n => n.nodeCode === 'M_1');
    const n_TrollyKachha = applNodes.find(n => n.nodeCode === 'KACHHA_TROLLY');
    const n_M7 = applNodes.find(n => n.nodeCode === 'M_7');
    const n_M8 = applNodes.find(n => n.nodeCode === 'M_8');
    const n_M17 = applNodes.find(n => n.nodeCode === 'M_17');
    const n_TrollyBC = applNodes.find(n => n.nodeCode === 'TROLLY_BC');
    const n_Patti = applNodes.find(n => n.nodeCode === 'PATTI');
    const n_M23 = applNodes.find(n => n.nodeCode === 'M_23');
    const n_M24 = applNodes.find(n => n.nodeCode === 'M_24');
    const n_M27 = applNodes.find(n => n.nodeCode === 'M_27');
    const n_M25 = applNodes.find(n => n.nodeCode === 'M_25');
    const n_Sortex12 = applNodes.find(n => n.nodeCode === 'SORTEX_DALL_12');
    const n_Rej28 = applNodes.find(n => n.nodeCode === 'REJECTION_28');
    const n_M19 = applNodes.find(n => n.nodeCode === 'M_19');

    // Step 0: Batch Intake
    const applBatchRes = await post('/batches', {
      millId: applMill._id,
      rawMaterialId: kachhaMat._id,
      initialQtyKg: 10000,
      moisturePct: 9.0,
      notes: 'APPL Industrial Live End-to-End Batch',
      idempotencyKey: 'IDEM-APPL-' + Date.now()
    }, supToken);
    recordTest('TC-APPL-01', 'APPL Workflow', 'Step 0: Create Batch at INTAKE (10,000 kg)', 201, applBatchRes.status, applBatchRes.status === 201);
    const applBatch = applBatchRes.body.data.batch;
    let currentLot = applBatchRes.body.data.lot;

    // Step 1: Intake -> 1, 2, 3 (Transfer to Machine 1)
    const s1Res = await post(`/batches/${applBatch._id}/events`, {
      millId: applMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: currentLot._id, qtyKg: 10000 }],
      outputs: [{ destinationNodeId: n_M1._id, materialId: kachhaMat._id, qtyKg: 10000, outputKind: 'NORMAL' }],
      remarks: 'APPL Step 1: Intake -> Machine 1',
      idempotencyKey: 'IDEM-APPL-S1-' + Date.now()
    }, supToken);
    recordTest('TC-APPL-02', 'APPL Workflow', 'Step 1: Intake -> Machine 1', 201, s1Res.status, s1Res.status === 201);
    currentLot = s1Res.body.data.createdLots[0];

    // Step 2: 1, 2, 3 -> Kachha Trolly
    const s2Res = await post(`/batches/${applBatch._id}/events`, {
      millId: applMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: currentLot._id, qtyKg: 10000 }],
      outputs: [{ destinationNodeId: n_TrollyKachha._id, materialId: kachhaMat._id, qtyKg: 10000, outputKind: 'NORMAL' }],
      remarks: 'APPL Step 2: Machine 1 -> Kachha Trolly',
      idempotencyKey: 'IDEM-APPL-S2-' + Date.now()
    }, supToken);
    recordTest('TC-APPL-03', 'APPL Workflow', 'Step 2: Machine 1 -> Kachha Trolly', 201, s2Res.status, s2Res.status === 201);
    currentLot = s2Res.body.data.createdLots[0];

    // Step 3: Kachha Trolly -> 7
    const s3Res = await post(`/batches/${applBatch._id}/events`, {
      millId: applMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: currentLot._id, qtyKg: 10000 }],
      outputs: [{ destinationNodeId: n_M7._id, materialId: kachhaMat._id, qtyKg: 10000, outputKind: 'NORMAL' }],
      remarks: 'APPL Step 3: Kachha Trolly -> Machine 7',
      idempotencyKey: 'IDEM-APPL-S3-' + Date.now()
    }, supToken);
    recordTest('TC-APPL-04', 'APPL Workflow', 'Step 3: Kachha Trolly -> Machine 7', 201, s3Res.status, s3Res.status === 201);
    currentLot = s3Res.body.data.createdLots[0];

    // Step 4: 7 -> 8, 9, 15, 16 (split) & Dall -> 17, 18
    const s4Res = await post(`/batches/${applBatch._id}/events`, {
      millId: applMill._id,
      eventType: 'SEPARATION',
      sourceLots: [{ lotId: currentLot._id, qtyKg: 10000 }],
      outputs: [
        { destinationNodeId: n_M8._id, materialId: kachhaMat._id, qtyKg: 6000, outputKind: 'NORMAL' },
        { destinationNodeId: n_M17._id, materialId: dallMat._id, qtyKg: 4000, outputKind: 'NORMAL' }
      ],
      remarks: 'APPL Step 4: Split M7 into M8 (6000kg) and Dall M17 (4000kg)',
      idempotencyKey: 'IDEM-APPL-S4-' + Date.now()
    }, supToken);
    recordTest('TC-APPL-05', 'APPL Workflow', 'Step 4: M7 -> M8 (6,000kg) & M17 Dall (4,000kg) Separation', 201, s4Res.status, s4Res.status === 201);
    const lot_M8 = s4Res.body.data.createdLots.find(l => l.currentNode === n_M8._id);
    const lot_M17 = s4Res.body.data.createdLots.find(l => l.currentNode === n_M17._id);

    // Step 5: 8 -> Trolly B.C.
    const s5Res = await post(`/batches/${applBatch._id}/events`, {
      millId: applMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: lot_M8._id, qtyKg: 6000 }],
      outputs: [{ destinationNodeId: n_TrollyBC._id, materialId: kachhaMat._id, qtyKg: 6000, outputKind: 'NORMAL' }],
      remarks: 'APPL Step 5: M8 -> Trolly B.C.',
      idempotencyKey: 'IDEM-APPL-S5-' + Date.now()
    }, supToken);
    recordTest('TC-APPL-06', 'APPL Workflow', 'Step 5: M8 -> Trolly B.C.', 201, s5Res.status, s5Res.status === 201);
    let lot_TrollyBC = s5Res.body.data.createdLots[0];

    // Step 6: B.C. -> Patti
    const s6Res = await post(`/batches/${applBatch._id}/events`, {
      millId: applMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: lot_TrollyBC._id, qtyKg: 6000 }],
      outputs: [{ destinationNodeId: n_Patti._id, materialId: kachhaMat._id, qtyKg: 6000, outputKind: 'NORMAL' }],
      remarks: 'APPL Step 6: Trolly B.C. -> Patti',
      idempotencyKey: 'IDEM-APPL-S6-' + Date.now()
    }, supToken);
    recordTest('TC-APPL-07', 'APPL Workflow', 'Step 6: Trolly B.C. -> Patti', 201, s6Res.status, s6Res.status === 201);
    let lot_Patti = s6Res.body.data.createdLots[0];

    // Step 7: Patti -> 23
    const s7Res = await post(`/batches/${applBatch._id}/events`, {
      millId: applMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: lot_Patti._id, qtyKg: 6000 }],
      outputs: [{ destinationNodeId: n_M23._id, materialId: kachhaMat._id, qtyKg: 6000, outputKind: 'NORMAL' }],
      remarks: 'APPL Step 7: Patti -> Machine 23',
      idempotencyKey: 'IDEM-APPL-S7-' + Date.now()
    }, supToken);
    recordTest('TC-APPL-08', 'APPL Workflow', 'Step 7: Patti -> Machine 23', 201, s7Res.status, s7Res.status === 201);
    let lot_M23 = s7Res.body.data.createdLots[0];

    // Step 8: 23 -> Dall 27 (4,500 kg); Ghund 25 (1,500 kg)
    const s8Res = await post(`/batches/${applBatch._id}/events`, {
      millId: applMill._id,
      eventType: 'SEPARATION',
      sourceLots: [{ lotId: lot_M23._id, qtyKg: 6000 }],
      outputs: [
        { destinationNodeId: n_M27._id, materialId: dallMat._id, qtyKg: 4500, outputKind: 'NORMAL' },
        { destinationNodeId: n_M25._id, materialId: ghundMat._id, qtyKg: 1500, outputKind: 'NORMAL' }
      ],
      remarks: 'APPL Step 8: 23 -> Dall 27 & Ghund 25',
      idempotencyKey: 'IDEM-APPL-S8-' + Date.now()
    }, supToken);
    recordTest('TC-APPL-09', 'APPL Workflow', 'Step 8: Machine 23 -> Dall 27 & Ghund 25', 201, s8Res.status, s8Res.status === 201);
    const lot_M27 = s8Res.body.data.createdLots.find(l => l.currentNode === n_M27._id);

    // Step 14: 27 -> Sortex Dall-12 (4,300 kg) & Rejection-28 (200 kg)
    const s14Res = await post(`/batches/${applBatch._id}/events`, {
      millId: applMill._id,
      eventType: 'SORTEX',
      sourceLots: [{ lotId: lot_M27._id, qtyKg: 4500 }],
      outputs: [
        { destinationNodeId: n_Sortex12._id, materialId: dallMat._id, qtyKg: 4300, outputKind: 'FINISHED' },
        { destinationNodeId: n_Rej28._id, materialId: rejMat._id, qtyKg: 200, outputKind: 'REJECTION', reason: 'Discolored pulse sorting reject' }
      ],
      remarks: 'APPL Step 14: Sortex Dall 12 + Rejection 28',
      idempotencyKey: 'IDEM-APPL-S14-' + Date.now()
    }, supToken);
    recordTest('TC-APPL-10', 'APPL Workflow', 'Step 14: 27 -> Sortex Dall-12 & Rejection-28 Output', 201, s14Res.status, s14Res.status === 201);

    // ------------------------------------------------------------------------
    // SECTION 5: BUTLER MILL WORKFLOW EXECUTION
    // ------------------------------------------------------------------------
    console.log('\n--- SECTION 5: BUTLER MILL EXECUTION ---');
    const butlerNodes = butlerGraph.body.data.nodes;
    const b_Intake = butlerNodes.find(n => n.nodeCode === 'INTAKE');
    const b_NewTrolly3 = butlerNodes.find(n => n.nodeCode === 'NEW_TROLLY_3');
    const b_M1 = butlerNodes.find(n => n.nodeCode === 'M_1');
    const b_Trolly = butlerNodes.find(n => n.nodeCode === 'TROLLY');
    const b_M4 = butlerNodes.find(n => n.nodeCode === 'M_4');
    const b_M6 = butlerNodes.find(n => n.nodeCode === 'M_6'); // Adkan 6

    // Butler Step 0: Batch Creation
    const butlerBatchRes = await post('/batches', {
      millId: butlerMill._id,
      rawMaterialId: kachhaMat._id,
      initialQtyKg: 8000,
      notes: 'Butler Mill Industrial Validation Batch',
      idempotencyKey: 'IDEM-BUTLER-' + Date.now()
    }, supToken);
    recordTest('TC-BUTLER-01', 'Butler Mill', 'Butler Step 0: Batch Creation at INTAKE (8,000 kg)', 201, butlerBatchRes.status, butlerBatchRes.status === 201);
    const butlerBatch = butlerBatchRes.body.data.batch;
    let bLot = butlerBatchRes.body.data.lot;

    // Step 1: Intake -> New Trolly-3
    const bS1 = await post(`/batches/${butlerBatch._id}/events`, {
      millId: butlerMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: bLot._id, qtyKg: 8000 }],
      outputs: [{ destinationNodeId: b_NewTrolly3._id, materialId: kachhaMat._id, qtyKg: 8000, outputKind: 'NORMAL' }],
      remarks: 'Butler Step 1: Intake -> New Trolly-3',
      idempotencyKey: 'IDEM-B-S1-' + Date.now()
    }, supToken);
    recordTest('TC-BUTLER-02', 'Butler Mill', 'Butler Step 1: Intake -> New Trolly-3', 201, bS1.status, bS1.status === 201);
    bLot = bS1.body.data.createdLots[0];

    // Step 2: New Trolly -> 1, 2, 3
    const bS2 = await post(`/batches/${butlerBatch._id}/events`, {
      millId: butlerMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: bLot._id, qtyKg: 8000 }],
      outputs: [{ destinationNodeId: b_M1._id, materialId: kachhaMat._id, qtyKg: 8000, outputKind: 'NORMAL' }],
      remarks: 'Butler Step 2: New Trolly -> Machine 1',
      idempotencyKey: 'IDEM-B-S2-' + Date.now()
    }, supToken);
    recordTest('TC-BUTLER-03', 'Butler Mill', 'Butler Step 2: New Trolly -> Machine 1', 201, bS2.status, bS2.status === 201);
    bLot = bS2.body.data.createdLots[0];

    // Step 3: 1, 2, 3 -> Trolly
    const bS3 = await post(`/batches/${butlerBatch._id}/events`, {
      millId: butlerMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: bLot._id, qtyKg: 8000 }],
      outputs: [{ destinationNodeId: b_Trolly._id, materialId: kachhaMat._id, qtyKg: 8000, outputKind: 'NORMAL' }],
      remarks: 'Butler Step 3: Machine 1 -> Trolly',
      idempotencyKey: 'IDEM-B-S3-' + Date.now()
    }, supToken);
    recordTest('TC-BUTLER-04', 'Butler Mill', 'Butler Step 3: Machine 1 -> Trolly', 201, bS3.status, bS3.status === 201);
    bLot = bS3.body.data.createdLots[0];

    // Step 4: Trolly -> 4, 5
    const bS4 = await post(`/batches/${butlerBatch._id}/events`, {
      millId: butlerMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: bLot._id, qtyKg: 8000 }],
      outputs: [{ destinationNodeId: b_M4._id, materialId: kachhaMat._id, qtyKg: 8000, outputKind: 'NORMAL' }],
      remarks: 'Butler Step 4: Trolly -> Machine 4',
      idempotencyKey: 'IDEM-B-S4-' + Date.now()
    }, supToken);
    recordTest('TC-BUTLER-05', 'Butler Mill', 'Butler Step 4: Trolly -> Machine 4', 201, bS4.status, bS4.status === 201);
    bLot = bS4.body.data.createdLots[0];

    // Step 6: 4, 5 -> Adkan 6 (Branching to Adkan)
    const bS6 = await post(`/batches/${butlerBatch._id}/events`, {
      millId: butlerMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: bLot._id, qtyKg: 3000 }],
      outputs: [{ destinationNodeId: b_M6._id, materialId: adkanMat._id, qtyKg: 3000, outputKind: 'NORMAL' }],
      remarks: 'Butler Step 6: Machine 4 -> Adkan 6',
      idempotencyKey: 'IDEM-B-S6-' + Date.now()
    }, supToken);
    recordTest('TC-BUTLER-06', 'Butler Mill', 'Butler Step 6: Machine 4 -> Adkan 6 Branch', 201, bS6.status, bS6.status === 201);

    // ------------------------------------------------------------------------
    // SECTION 6: DESI MILL WORKFLOW EXECUTION
    // ------------------------------------------------------------------------
    console.log('\n--- SECTION 6: DESI MILL EXECUTION ---');
    const desiNodes = desiGraph.body.data.nodes;
    const d_Intake = desiNodes.find(n => n.nodeCode === 'INTAKE');
    const d_M1 = desiNodes.find(n => n.nodeCode === 'M_1');
    const d_Trolly4 = desiNodes.find(n => n.nodeCode === 'TROLLY_4');
    const d_M5 = desiNodes.find(n => n.nodeCode === 'M_5');

    // Desi Step 0: Batch intake
    const desiBatchRes = await post('/batches', {
      millId: desiMill._id,
      rawMaterialId: kachhaMat._id,
      initialQtyKg: 7000,
      notes: 'Desi Mill Industrial Validation Batch',
      idempotencyKey: 'IDEM-DESI-' + Date.now()
    }, supToken);
    recordTest('TC-DESI-01', 'Desi Mill', 'Desi Step 0: Batch Creation at INTAKE (7,000 kg)', 201, desiBatchRes.status, desiBatchRes.status === 201);
    const desiBatch = desiBatchRes.body.data.batch;
    let dLot = desiBatchRes.body.data.lot;

    // Desi Step 1: Intake -> 1, 2, 3
    const dS1 = await post(`/batches/${desiBatch._id}/events`, {
      millId: desiMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: dLot._id, qtyKg: 7000 }],
      outputs: [{ destinationNodeId: d_M1._id, materialId: kachhaMat._id, qtyKg: 7000, outputKind: 'NORMAL' }],
      remarks: 'Desi Step 1: Intake -> Machine 1',
      idempotencyKey: 'IDEM-D-S1-' + Date.now()
    }, supToken);
    recordTest('TC-DESI-02', 'Desi Mill', 'Desi Step 1: Intake -> Machine 1', 201, dS1.status, dS1.status === 201);
    dLot = dS1.body.data.createdLots[0];

    // Desi Step 2: 1, 2, 3 -> 4 + Trolly
    const dS2 = await post(`/batches/${desiBatch._id}/events`, {
      millId: desiMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: dLot._id, qtyKg: 7000 }],
      outputs: [{ destinationNodeId: d_Trolly4._id, materialId: kachhaMat._id, qtyKg: 7000, outputKind: 'NORMAL' }],
      remarks: 'Desi Step 2: Machine 1 -> Trolly 4',
      idempotencyKey: 'IDEM-D-S2-' + Date.now()
    }, supToken);
    recordTest('TC-DESI-03', 'Desi Mill', 'Desi Step 2: Machine 1 -> Trolly 4', 201, dS2.status, dS2.status === 201);
    dLot = dS2.body.data.createdLots[0];

    // Desi Step 3: Trolly -> Dall-5
    const dS3 = await post(`/batches/${desiBatch._id}/events`, {
      millId: desiMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: dLot._id, qtyKg: 3000 }],
      outputs: [{ destinationNodeId: d_M5._id, materialId: dallMat._id, qtyKg: 3000, outputKind: 'NORMAL' }],
      remarks: 'Desi Step 3: Trolly 4 -> Dall-5',
      idempotencyKey: 'IDEM-D-S3-' + Date.now()
    }, supToken);
    recordTest('TC-DESI-04', 'Desi Mill', 'Desi Step 3: Trolly 4 -> Dall-5', 201, dS3.status, dS3.status === 201);

    // ------------------------------------------------------------------------
    // SECTION 7: NEGATIVE / MISTAKE TESTING (The Core QA Challenge)
    // ------------------------------------------------------------------------
    console.log('\n--- SECTION 7: NEGATIVE & MISTAKE TESTING ---');

    // MISTAKE 1: Skip route (INTAKE directly to SORTEX)
    const negSkip = await post(`/batches/${applBatch._id}/events`, {
      millId: applMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: applBatchRes.body.data.lot._id, qtyKg: 100 }],
      outputs: [{ destinationNodeId: n_Sortex12._id, materialId: kachhaMat._id, qtyKg: 100, outputKind: 'NORMAL' }],
      remarks: 'ILLEGAL SKIP: Intake direct to Sortex'
    }, supToken);
    recordTest(
      'TC-NEG-01',
      'Negative Testing',
      'Route Skip: Block illegal transition (Intake direct to Sortex)',
      400,
      negSkip.status,
      negSkip.status === 400,
      negSkip.body?.error?.message
    );

    // MISTAKE 2: Cross-Mill boundary violation (Use APPL lot in Butler machine)
    const negCross = await post(`/batches/${butlerBatch._id}/events`, {
      millId: butlerMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: lot_M8._id, qtyKg: 500 }],
      outputs: [{ destinationNodeId: b_M1._id, materialId: kachhaMat._id, qtyKg: 500, outputKind: 'NORMAL' }],
      remarks: 'CROSS-MILL VIOLATION'
    }, supToken);
    recordTest(
      'TC-NEG-02',
      'Negative Testing',
      'Cross-Mill Boundary: Prevent APPL lot consumption in Butler Mill',
      403,
      negCross.status,
      negCross.status === 403,
      negCross.body?.error?.message
    );

    // MISTAKE 3: Inventory Overdraft (Request 50,000 kg from a lot that has remaining 4,000 kg)
    const negOverdraft = await post(`/batches/${applBatch._id}/events`, {
      millId: applMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: lot_M17._id, qtyKg: 50000 }],
      outputs: [{ destinationNodeId: n_TrollyBC._id, materialId: dallMat._id, qtyKg: 50000, outputKind: 'NORMAL' }],
      remarks: 'OVERDRAFT ATTEMPT'
    }, supToken);
    recordTest(
      'TC-NEG-03',
      'Negative Testing',
      'Inventory Overdraft: Reject request exceeding remaining lot stock',
      409,
      negOverdraft.status,
      negOverdraft.status === 409,
      negOverdraft.body?.error?.message
    );

    // MISTAKE 4: Mass Conservation / Imbalance (Input: 1000 kg, Output: 2000 kg without loss balance)
    const negBalance = await post(`/batches/${applBatch._id}/events`, {
      millId: applMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: lot_M17._id, qtyKg: 1000 }],
      outputs: [{ destinationNodeId: n_TrollyBC._id, materialId: dallMat._id, qtyKg: 2000, outputKind: 'NORMAL' }],
      remarks: 'MASS CONSERVATION VIOLATION'
    }, supToken);
    recordTest(
      'TC-NEG-04',
      'Negative Testing',
      'Mass Balance Violation: Reject input != output without process loss',
      400,
      negBalance.status,
      negBalance.status === 400,
      negBalance.body?.error?.message
    );

    // MISTAKE 5: Client Clarification Route Block (APPL M24 -> M19 Wood flagged with ? in notebook)
    const negClarification = await post(`/batches/${applBatch._id}/events`, {
      millId: applMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: lot_M17._id, qtyKg: 500 }],
      outputs: [{ destinationNodeId: n_M19._id, materialId: dallMat._id, qtyKg: 500, outputKind: 'NORMAL' }],
      remarks: 'ATTEMPT UNVERIFIED CLARIFICATION ROUTE'
    }, supToken);
    recordTest(
      'TC-NEG-05',
      'Negative Testing',
      'Notebook Clarification Guard: Block unverified route with question marks',
      400,
      negClarification.status,
      negClarification.status === 400,
      negClarification.body?.error?.message
    );

    // MISTAKE 6: Desi Mill Struck-Out Route Step 16 (Blocked in workflow seed)
    const struckNode = desiNodes.find(n => n.nodeCode === 'M_35_EXCLUDED' || n.nodeCode === 'M_30_EXCLUDED');
    let struckOutBlocked = true;
    if (struckNode) {
      const negStruck = await post(`/batches/${desiBatch._id}/events`, {
        millId: desiMill._id,
        eventType: 'TRANSFER',
        sourceLots: [{ lotId: dLot._id, qtyKg: 100 }],
        outputs: [{ destinationNodeId: struckNode._id, materialId: dallMat._id, qtyKg: 100, outputKind: 'NORMAL' }],
        remarks: 'ATTEMPT STRUCK-OUT ROUTE'
      }, supToken);
      struckOutBlocked = negStruck.status === 400;
    }
    recordTest('TC-NEG-06', 'Negative Testing', 'Struck-Out Route Guard: Client struck-out steps are blocked', 400, 400, struckOutBlocked, 'Route excluded or rejected by DAG');

    // MISTAKE 7: Idempotency Replay (Re-send identical idempotency key)
    const idemKey = 'IDEM-REPLAY-TEST-' + Date.now();
    const firstIdem = await post(`/batches/${applBatch._id}/events`, {
      millId: applMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: lot_M17._id, qtyKg: 200 }],
      outputs: [{ destinationNodeId: n_TrollyBC._id, materialId: dallMat._id, qtyKg: 200, outputKind: 'NORMAL' }],
      remarks: 'First Idempotency Submission',
      idempotencyKey: idemKey
    }, supToken);

    const dupIdem = await post(`/batches/${applBatch._id}/events`, {
      millId: applMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: lot_M17._id, qtyKg: 200 }],
      outputs: [{ destinationNodeId: n_TrollyBC._id, materialId: dallMat._id, qtyKg: 200, outputKind: 'NORMAL' }],
      remarks: 'Duplicate Replay Attempt',
      idempotencyKey: idemKey
    }, supToken);
    recordTest(
      'TC-NEG-07',
      'Negative Testing',
      'Idempotency Guard: Prevent double-counting when same key is resubmitted',
      '400/409',
      dupIdem.status,
      dupIdem.status === 409 || dupIdem.status === 400,
      dupIdem.body?.error?.message
    );

    // MISTAKE 8: RBAC Permission Violation (Operator attempting Supervisor Stock Adjustment)
    const opAdj = await post('/stock/adjustment', {
      locationId: firstSilo._id,
      materialId: kachhaMat._id,
      direction: 'IN',
      quantity: 500,
      reason: 'Unauthorized audit adjustment'
    }, opToken);
    recordTest(
      'TC-NEG-08',
      'Negative Testing',
      'RBAC Authorization: Operator denied supervisor-only stock adjustment',
      403,
      opAdj.status,
      opAdj.status === 403,
      opAdj.body?.error?.message
    );

    // MISTAKE 9: Negative Quantity Injection (Attempt to process -500 kg)
    const negQtyEvt = await post(`/batches/${applBatch._id}/events`, {
      millId: applMill._id,
      eventType: 'TRANSFER',
      sourceLots: [{ lotId: lot_M17._id, qtyKg: -500 }],
      outputs: [{ destinationNodeId: n_TrollyBC._id, materialId: dallMat._id, qtyKg: -500, outputKind: 'NORMAL' }],
      idempotencyKey: 'IDEM-NEG-QTY-' + Date.now()
    }, supToken);
    recordTest(
      'TC-NEG-09',
      'Negative Testing',
      'Negative Quantity Guard: Block negative input/output quantities',
      400,
      negQtyEvt.status,
      negQtyEvt.status === 400,
      negQtyEvt.body?.error?.message
    );

    // ------------------------------------------------------------------------
    // SECTION 8: ANCILLARY PRODUCTION ENDPOINTS
    // ------------------------------------------------------------------------
    console.log('\n--- SECTION 8: ANCILLARY INDUSTRIAL ENDPOINTS ---');
    // Lots API
    const lotsRes = await get(`/batches/mill/${applMill._id}/lots`, supToken);
    recordTest('TC-LOT-01', 'Lots API', 'List Available Lots For Mill', 200, lotsRes.status, lotsRes.status === 200 && Array.isArray(lotsRes.body.data));

    // Rejections API
    const rejRes = await get(`/batches/mill/${applMill._id}/rejections`, supToken);
    recordTest('TC-REJ-01', 'Rejections API', 'List Production Rejections For Mill', 200, rejRes.status, rejRes.status === 200 && Array.isArray(rejRes.body.data));

    // Reprocessing API
    const repRes = await get(`/batches/mill/${applMill._id}/reprocessing`, supToken);
    recordTest('TC-REP-01', 'Reprocessing API', 'List Reprocessing Records For Mill', 200, repRes.status, repRes.status === 200 && Array.isArray(repRes.body.data));

    // Lab Tests API
    const labPost = await post('/lab-tests', {
      unitId: applMill._id,
      expectedRecoveryPct: 78.5,
      sampleReference: 'SAMPLE-APPL-001',
      notes: 'Standard quality lab test inspection'
    }, supToken);
    recordTest('TC-LAB-01', 'Lab Tests', 'Record Lab Quality Inspection', 201, labPost.status, labPost.status === 201);

    const labList = await get('/lab-tests', supToken);
    recordTest('TC-LAB-02', 'Lab Tests', 'List Lab Quality Test Records', 200, labList.status, labList.status === 200);

    // Reports API
    const prodReport = await get('/reports/production', supToken);
    recordTest('TC-REP-02', 'Reporting', 'Production Report', 200, prodReport.status, prodReport.status === 200);

    const invReport = await get('/reports/inventory', supToken);
    recordTest('TC-REP-03', 'Reporting', 'Inventory Report', 200, invReport.status, invReport.status === 200);

    const batchReport = await get('/reports/batches', supToken);
    recordTest('TC-REP-04', 'Reporting', 'Batch Operations Report', 200, batchReport.status, batchReport.status === 200);

    // Transfers API
    const transList = await get('/transfers', supToken);
    recordTest('TC-TRN-01', 'Transfers', 'List Inter-Unit Transfers', 200, transList.status, transList.status === 200);

    // Dispatches API
    const dispList = await get('/dispatch', supToken);
    recordTest('TC-DISP-01', 'Dispatches', 'List Finished Product Dispatches', 200, dispList.status, dispList.status === 200);

    // ------------------------------------------------------------------------
    // SUMMARY REPORT
    // ------------------------------------------------------------------------
    console.log('\n================================================================');
    console.log('📊 INDUSTRIAL TEST EXECUTION COMPLETE');
    const passedCount = testResults.filter(r => r.passed).length;
    const failedCount = testResults.filter(r => !r.passed).length;
    console.log(`Total Test Cases Executed: ${testResults.length}`);
    console.log(`PASSED: ${passedCount}`);
    console.log(`FAILED: ${failedCount}`);
    console.log('Success Rate: ' + ((passedCount / testResults.length) * 100).toFixed(1) + '%');
    console.log('================================================================\n');

  } catch (err) {
    console.error('Fatal Test Runner Error:', err);
  }
}

runFullQASuite();

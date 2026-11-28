/**
 * Non-destructive, idempotent database migration script for Porwal Agro.
 * Safe to run against existing databases:
 *   - Never drops collections or deletes operational data.
 *   - Adds APPL, Butler Mill, and Desi Mill workflow definitions (if not already present).
 *   - Upserts Porwal Agro material classifications.
 *   - Backfills User.allowedMills from existing User.unit where missing.
 *   - Backfills StockTransaction.quantityDecimal from existing quantity where missing.
 *
 * Run with: npm run migrate
 */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const StockTransaction = require('../models/StockTransaction');
const StockAdjustment = require('../models/StockAdjustment');
const Location = require('../models/Location');
const { toDecimal128 } = require('../utils/decimal');
const { ensurePorwalWorkflowsSeeded } = require('../services/workflowSeedService');

async function migrate() {
  await connectDB();
  console.log('[migrate] Starting non-destructive Porwal Agro migration...');

  // 1. Ensure APPL, Butler Mill, Desi Mill workflows and materials exist
  const seeded = await ensurePorwalWorkflowsSeeded();
  console.log(`[migrate] Verified workflows for ${seeded.length} mills:`, seeded.map((s) => s.mill.code).join(', '));

  // 2. Backfill User.allowedMills from User.unit
  const users = await User.find({});
  let usersUpdated = 0;
  for (const user of users) {
    if (user.unit && (!user.allowedMills || user.allowedMills.length === 0)) {
      user.allowedMills = [user.unit];
      await user.save();
      usersUpdated += 1;
    }
  }
  console.log(`[migrate] Backfilled allowedMills on ${usersUpdated} users.`);

  // 3. Backfill StockTransaction.quantityDecimal
  const txsWithoutDec = await StockTransaction.find({ quantityDecimal: null }).limit(5000);
  for (const tx of txsWithoutDec) {
    tx.quantityDecimal = toDecimal128(tx.quantity);
    await tx.save();
  }
  console.log(`[migrate] Backfilled quantityDecimal on ${txsWithoutDec.length} stock transactions.`);

  // 4. Backfill StockAdjustment.unit from Location if missing
  const adjsWithoutUnit = await StockAdjustment.find({ unit: null, location: { $ne: null } });
  let adjsUpdated = 0;
  for (const adj of adjsWithoutUnit) {
    const loc = await Location.findById(adj.location).select('unit').lean();
    if (loc?.unit) {
      adj.unit = loc.unit;
      adj.quantityDecimal = adj.quantityDecimal || toDecimal128(adj.quantity);
      await adj.save();
      adjsUpdated += 1;
    }
  }
  console.log(`[migrate] Backfilled unit on ${adjsUpdated} stock adjustments.`);

  console.log('[migrate] Migration complete. Zero records deleted.');
  await mongoose.disconnect();
  process.exit(0);
}

migrate().catch((err) => {
  console.error('[migrate error]:', err);
  process.exit(1);
});

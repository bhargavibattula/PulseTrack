const mongoose = require('mongoose');

const SCALE = 1000; // 0.001 kg (1 gram) fixed-precision integer scaling

/**
 * Converts a Mongoose Decimal128, string, or number to a finite JS number rounded to 3 decimal places.
 */
function toNumber(val) {
  if (val == null) return 0;
  if (typeof val === 'object' && typeof val.toString === 'function') {
    const parsed = Number(val.toString());
    return Number.isFinite(parsed) ? Math.round(parsed * SCALE) / SCALE : 0;
  }
  const parsed = Number(val);
  return Number.isFinite(parsed) ? Math.round(parsed * SCALE) / SCALE : 0;
}

/**
 * Converts a numeric/string quantity to scaled integer thousandths for exact fixed-precision math.
 */
function toScaledInt(val) {
  const num = toNumber(val);
  return Math.round(num * SCALE);
}

function fromScaledInt(intVal) {
  return Math.round(intVal) / SCALE;
}

function toDecimal128(val) {
  const num = toNumber(val);
  return mongoose.Types.Decimal128.fromString(num.toFixed(3));
}

function addQty(a, b) {
  return fromScaledInt(toScaledInt(a) + toScaledInt(b));
}

function subQty(a, b) {
  return fromScaledInt(toScaledInt(a) - toScaledInt(b));
}

function sumQty(values) {
  const totalInt = values.reduce((acc, v) => acc + toScaledInt(v), 0);
  return fromScaledInt(totalInt);
}

function cmpQty(a, b) {
  const diff = toScaledInt(a) - toScaledInt(b);
  if (diff < 0) return -1;
  if (diff > 0) return 1;
  return 0;
}

module.exports = {
  SCALE,
  toNumber,
  toScaledInt,
  fromScaledInt,
  toDecimal128,
  addQty,
  subQty,
  sumQty,
  cmpQty,
};

const AuditLog = require('../models/AuditLog');
const { ok } = require('../utils/response');
const { userHasMillAccess } = require('../middleware/authorize');
const { Errors } = require('../utils/errors');

async function listAuditLogs(req, res, next) {
  try {
    const requestedMill = req.query.millId || req.query.unit_id || req.user.unit;
    if (requestedMill && !userHasMillAccess(req.user, requestedMill)) {
      throw Errors.unauthorizedUnit();
    }
    const filter = requestedMill ? { unit: requestedMill } : req.user.role === 'ADMIN' ? {} : { unit: req.user.unit };
    if (req.query.entity_type) filter.entityType = req.query.entity_type;
    if (req.query.user_id) filter.user = req.query.user_id;

    const logs = await AuditLog.find(filter)
      .populate('user unit')
      .sort({ createdAt: -1 })
      .limit(200);
    return ok(res, logs);
  } catch (err) {
    next(err);
  }
}

module.exports = { listAuditLogs };

const { Errors } = require('../utils/errors');

/**
 * Checks whether the authenticated user has access to the given mill/unit ID.
 */
function userHasMillAccess(user, targetMillId) {
  if (!user || !targetMillId) return false;
  if (user.role === 'ADMIN') return true;
  const target = String(targetMillId);
  if (user.unit && String(user.unit) === target) return true;
  if (Array.isArray(user.allowedMills) && user.allowedMills.some((m) => String(m) === target)) {
    return true;
  }
  // If user has no explicit unit or allowedMills restriction (e.g., global supervisor), allow
  if (!user.unit && (!user.allowedMills || user.allowedMills.length === 0) && user.role === 'SUPERVISOR') {
    return true;
  }
  return false;
}

/**
 * Resolves the active millId from request (query, params, body, or user default).
 */
function resolveMillIdFromReq(req) {
  return (
    req.params?.millId ||
    req.query?.millId ||
    req.query?.unitId ||
    req.query?.unit_id ||
    req.body?.millId ||
    req.body?.unitId ||
    req.user?.unit ||
    (Array.isArray(req.user?.allowedMills) && req.user.allowedMills[0]) ||
    null
  );
}

// Restrict to a set of roles.
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(Errors.unauthenticated());
    // ADMIN implicitly satisfies SUPERVISOR checks unless explicitly excluded
    const hasRole =
      roles.includes(req.user.role) ||
      (req.user.role === 'ADMIN' && roles.includes('SUPERVISOR'));
    if (!hasRole) return next(Errors.forbidden());
    next();
  };
}

// Restrict to specific granular permissions (ADMIN and SUPERVISOR inherit unit operational permissions).
function requirePermission(...permissions) {
  return (req, res, next) => {
    if (!req.user) return next(Errors.unauthenticated());
    if (req.user.role === 'ADMIN') return next();
    const userPerms = req.user.permissions || [];
    if (req.user.role === 'SUPERVISOR' && userPerms.length === 0) {
      return next();
    }
    const ok = permissions.some((p) => userPerms.includes(p));
    if (!ok) return next(Errors.forbidden());
    next();
  };
}

// Enforce mill/unit-level isolation on backend routes.
function requireUnitAccess(resolveUnitId = resolveMillIdFromReq) {
  return async (req, res, next) => {
    try {
      if (!req.user) return next(Errors.unauthenticated());

      const targetUnitId = await resolveUnitId(req);
      if (!targetUnitId) return next(Errors.validation('millId / unitId is required.'));

      if (!userHasMillAccess(req.user, targetUnitId)) {
        return next(Errors.unauthorizedUnit('You are not authorized to access this mill.'));
      }
      req.targetMillId = targetUnitId;
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = {
  userHasMillAccess,
  resolveMillIdFromReq,
  requireRole,
  requirePermission,
  requireUnitAccess,
};

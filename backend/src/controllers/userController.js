const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { ok, created } = require('../utils/response');
const { Errors } = require('../utils/errors');
const { writeAudit } = require('../services/auditService');

async function listUsers(req, res, next) {
  try {
    const filter = {};
    if (req.user.role !== 'ADMIN' && req.user.unit) {
      filter.$or = [{ unit: req.user.unit }, { allowedMills: req.user.unit }];
    }
    const users = await User.find(filter)
      .select('-passwordHash')
      .populate('unit allowedMills')
      .sort({ createdAt: -1 });
    return ok(res, users);
  } catch (err) {
    next(err);
  }
}

async function createUser(req, res, next) {
  try {
    const { name, email, password, role, unitId, allowedMills, permissions } = req.body;
    if (!name || !email || !password || !role) {
      throw Errors.validation('name, email, password, role are required.');
    }
    if (role === 'ADMIN' && req.user.role !== 'ADMIN') {
      throw Errors.forbidden('Only ADMIN users can create ADMIN accounts.');
    }

    const assignedUnit = unitId || req.user.unit || (Array.isArray(allowedMills) && allowedMills[0]) || null;
    if (!assignedUnit && role !== 'ADMIN') {
      throw Errors.validation('unit or allowedMills is required for non-admin user creation.');
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) throw Errors.validation('A user with this email already exists.');

    const passwordHash = await bcrypt.hash(password, 10);
    const millsList = Array.isArray(allowedMills) && allowedMills.length
      ? allowedMills
      : assignedUnit
      ? [assignedUnit]
      : [];

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      role,
      unit: assignedUnit,
      allowedMills: millsList,
      permissions: Array.isArray(permissions) ? permissions : [],
    });

    await writeAudit({
      userId: req.user.id,
      action: 'USER_CREATED',
      entityType: 'User',
      entityId: user._id,
      newValue: { name: user.name, email: user.email, role: user.role, unit: user.unit, allowedMills: user.allowedMills },
      unitId: assignedUnit,
    });

    const { passwordHash: _, ...safeUser } = user.toObject();
    return created(res, safeUser);
  } catch (err) {
    next(err);
  }
}

async function updateUser(req, res, next) {
  try {
    const { name, role, unitId, allowedMills, permissions, isActive } = req.body;
    const existing = await User.findById(req.params.id);
    if (!existing) throw Errors.notFound('User not found.');

    if (role === 'ADMIN' && req.user.role !== 'ADMIN') {
      throw Errors.forbidden('Only ADMIN users can assign ADMIN role.');
    }

    const previous = {
      role: existing.role,
      unit: existing.unit,
      allowedMills: existing.allowedMills,
      permissions: existing.permissions,
      isActive: existing.isActive,
    };

    if (name !== undefined) existing.name = name;
    if (role !== undefined) existing.role = role;
    if (unitId !== undefined) existing.unit = unitId;
    if (allowedMills !== undefined) existing.allowedMills = allowedMills;
    if (permissions !== undefined) existing.permissions = permissions;
    if (isActive !== undefined) existing.isActive = isActive;

    await existing.save();

    await writeAudit({
      userId: req.user.id,
      action: 'USER_UPDATED',
      entityType: 'User',
      entityId: existing._id,
      previousValue: previous,
      newValue: {
        role: existing.role,
        unit: existing.unit,
        allowedMills: existing.allowedMills,
        permissions: existing.permissions,
        isActive: existing.isActive,
      },
      unitId: existing.unit || req.user.unit,
    });

    const safe = await User.findById(existing._id).select('-passwordHash').populate('unit allowedMills');
    return ok(res, safe);
  } catch (err) {
    next(err);
  }
}

module.exports = { listUsers, createUser, updateUser };

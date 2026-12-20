'use strict';
const prisma = require('../prisma');

/**
 * Logs admin/staff actions to audit_log table.
 */
async function audit(actor, method, path, status = 200) {
  try {
    const actorId = typeof actor === 'object' ? actor?.id : actor;
    const actorEmail = typeof actor === 'object' ? actor?.email || 'unknown' : 'system';
    const actorRole = typeof actor === 'object' ? actor?.role || 'ADMIN' : 'ADMIN';

    await prisma.audit_log.create({
      data: {
        actorId: actorId ? String(actorId) : null,
        actorEmail: String(actorEmail).slice(0, 100),
        actorRole: String(actorRole).slice(0, 50),
        method: String(method).slice(0, 8),
        path: String(path).slice(0, 300),
        status: parseInt(status, 10) || 200,
      },
    });
  } catch (err) {
    console.error('[Audit] Failed to record audit log:', err.message);
  }
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const ADMIN_ROLES = new Set(['ADMIN', 'OWNER', 'STAFF', 'SUPER_ADMIN']);

/**
 * Global middleware: automatically logs every mutating API action performed
 * by an authenticated admin/staff operator to the `audit_log` table.
 */
function auditAdminMutations(req, res, next) {
  if (!MUTATING_METHODS.has(req.method)) return next();
  res.on('finish', () => {
    if (!req.user) return;
    const role = String(req.user.role || '').toUpperCase();
    if (req.user.principalType === 'admin' || ADMIN_ROLES.has(role)) {
      audit(req.user, req.method, req.originalUrl || req.path, res.statusCode);
    }
  });
  next();
}

module.exports = { audit, auditAdminMutations };

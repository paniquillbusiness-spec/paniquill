'use strict';

/**
 * Role-based access control middleware factory.
 * Usage:  router.get('/admin/orders', authenticate, requireRole('ADMIN','OWNER','STAFF'), handler)
 */
function requireRole(...roles) {
  const upperRoles = roles.map((r) => String(r).toUpperCase());
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: 'Not authenticated.' });
    const userRole = String(req.user.role || '').toUpperCase();
    if (!upperRoles.includes(userRole)) {
      return res.status(403).json({ message: 'Access denied. Insufficient permissions.' });
    }
    next();
  };
}

const STAFF_PERMISSIONS = {
  OPS_FULFILMENT: ['orders:read', 'orders:write', 'shipments:write', 'returns:read', 'returns:write', 'products:read', 'inventory:write'],
  SUPPORT_AGENT: ['orders:read', 'returns:read', 'returns:write', 'support:read', 'support:write', 'crm:read', 'crm:write', 'bookings:read'],
  CONTENT_EDITOR: ['blog:read', 'blog:write', 'products:read', 'products:write', 'prompts:write', 'reviews:moderate', 'careers:read'],
  FINANCE: ['orders:read', 'orders:refund', 'returns:read', 'payouts:read', 'payouts:write', 'coupons:read'],
  MARKETING: ['crm:read', 'coupons:read', 'coupons:write', 'blog:read', 'marketing:read', 'marketing:write', 'newsletter:read', 'collaborations:read'],
};

function getPermissionsForUser(user) {
  if (!user) return [];
  const role = String(user.role || '').toUpperCase();
  if (role === 'OWNER' || role === 'ADMIN') return ['*'];
  if (role === 'STAFF') {
    const staffRole = String(user.staffRole || '').toUpperCase();
    return STAFF_PERMISSIONS[staffRole] || [];
  }
  return [];
}

/**
 * Checks staff role for fine-grained permissions.
 * OWNER and ADMIN always pass regardless of staffRole (case-insensitive).
 */
function requireStaffRole(...staffRoles) {
  const allowed = staffRoles.map((r) => String(r).toUpperCase());
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: 'Not authenticated.' });
    const role = String(req.user.role || '').toUpperCase();
    const staffRole = String(req.user.staffRole || '').toUpperCase();
    if (role === 'OWNER' || role === 'ADMIN') return next();
    if (role === 'STAFF' && allowed.includes(staffRole)) return next();
    return res.status(403).json({ message: 'Access denied. Insufficient staff permissions.' });
  };
}

/**
 * Checks granular Shopify-style permission string (e.g. 'orders:refund', 'support:write').
 * OWNER and ADMIN always pass.
 */
function requirePermission(...perms) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: 'Not authenticated.' });
    const role = String(req.user.role || '').toUpperCase();
    if (role === 'OWNER' || role === 'ADMIN') return next();
    const staffRole = String(req.user.staffRole || '').toUpperCase();
    const granted = STAFF_PERMISSIONS[staffRole] || [];
    if (role === 'STAFF' && perms.some((p) => granted.includes(p))) return next();
    return res.status(403).json({ message: 'Access denied. Missing required permission.' });
  };
}

/**
 * Checks that req.user.id === req.params.userId or user is admin/owner.
 * Prevents users from accessing other users' private data.
 */
function requireSelf(req, res, next) {
  if (!req.user) return res.status(401).json({ message: 'Not authenticated.' });
  const role = String(req.user.role || '').toUpperCase();
  if (role === 'ADMIN' || role === 'OWNER' || req.user.id === req.params.userId) return next();
  return res.status(403).json({ message: 'Access denied.' });
}

module.exports = { requireRole, requireStaffRole, requirePermission, requireSelf, STAFF_PERMISSIONS, getPermissionsForUser };


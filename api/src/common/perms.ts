/**
 * Staff permissions. The owner (role "admin") can do everything.
 * Staff (role "staff") get one staff role, and each admin endpoint says which area it belongs to with @Perm(...).
 * An admin endpoint WITHOUT @Perm is owner-only (for example managing staff and the action log).
 */
export type StaffRole = 'full' | 'orders' | 'content' | 'support';
export const STAFF_ROLES: StaffRole[] = ['full', 'orders', 'content', 'support'];

/** Areas an endpoint can belong to. "any" = every staff role, "full" = only full-access staff (and the owner). */
export type Perm = 'orders' | 'content' | 'support' | 'full' | 'any';

export function can(user: { role: string; staffRole?: string | null } | null | undefined, perm: Perm | undefined): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'staff' || !user.staffRole || !perm) return false;
  if (perm === 'any' || user.staffRole === 'full') return true;
  return user.staffRole === perm;
}

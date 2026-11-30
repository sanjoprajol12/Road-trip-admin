import { KeyRound, LayoutDashboard, UserRound, type LucideIcon } from 'lucide-react';
import { t } from '../../i18n/en';
import type { components } from '../../lib/api/schema';

// Permission-filtered navigation (S1.2b, E5). Navigation only: every API route checks the permission itself
// (SA-6), so hiding an item never protects anything. S1.3 adds its screens here, each with its permission.
type Staff = components['schemas']['StaffSelf'];
export type Permission = Staff['permissions'][number];
export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  permission?: Permission;
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: t.nav.overview, icon: LayoutDashboard },
  // S1.3a. Reading roles needs roles.manage (owner decision, 2026-11-30).
  { to: '/roles', label: t.nav.roles, icon: KeyRound, permission: 'roles.manage' },
  { to: '/account', label: t.nav.account, icon: UserRound },
];

/** Administrators see everything; others see items whose permission they hold, and items without one. */
export const canSee = (staff: Pick<Staff, 'isAdmin' | 'permissions'>, permission?: Permission) =>
  !permission || staff.isAdmin || staff.permissions.includes(permission);

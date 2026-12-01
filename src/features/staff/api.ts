import { useQuery } from '@tanstack/react-query';
import { apiGet, apiSend } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
import { t } from '../../i18n/en';

// Staff list (S1.3b-P4): GET /admin/staff (users.view), sorted by name, unpaginated (owner decision F8: staff
// counts are small). Roles come as identifiers (slugs); their names need roles.manage (owner decision 1).
export type StaffList = components['schemas']['StaffList'];
export type StaffMember = StaffList['data'][number];
export const STAFF_KEY = ['admin', 'staff'] as const;

/**
 * Why this person cannot grant the role, or null when they can (S1.3b-P5). Mirrors the API's grant rule
 * (assertCanGrant) only to explain; the API decides.
 */
export function grantBlock(
  staff: { isAdmin: boolean; permissions: readonly string[] },
  role: { slug: string; permissions: readonly string[] },
): string | null {
  if (staff.isAdmin) return null;
  if (role.slug === 'admin') return t.staff.inviteAdminOnly;
  return role.permissions.every((p) => staff.permissions.includes(p)) ? null : t.staff.inviteNotHeld;
}

// Staff status (S1.3b-P6): PATCH /admin/staff/:id/status, users.manage_staff plus users.suspend (suspend,
// deactivate) or users.activate (reactivate), a recent password and a reason (3 to 500 characters).
export type StaffStatus = StaffMember['status'];
export const staffApi = {
  setStatus: (id: string, status: StaffStatus, reason: string, csrf: string | null) =>
    apiSend<unknown>('PATCH', `/admin/staff/${id}/status`, { status, reason }, csrf),
  // S1.3b-P7: replaces the roles; the person's sessions end (G20).
  setRoles: (id: string, roleIds: string[], csrf: string | null) =>
    apiSend<unknown>('PUT', `/admin/staff/${id}/roles`, { roleIds }, csrf),
};

// Other staff actions (S1.3b-P8). Only the MFA reset needs a recent password; none takes a body.
export type MoreAction = 'signOut' | 'resetLink' | 'mfaReset';
const MORE_PATH: Record<MoreAction, string> = {
  signOut: 'sessions/revoke',
  resetLink: 'password-reset',
  mfaReset: 'mfa/reset',
};
export const runMoreAction = (action: MoreAction, id: string, csrf: string | null) =>
  apiSend<unknown>('POST', `/admin/staff/${id}/${MORE_PATH[action]}`, undefined, csrf);

/** The other actions this person may offer for this staff member (the API checks again). */
export function moreChoices(staff: Self, member: Pick<StaffMember, 'id' | 'status'>): MoreAction[] {
  if (member.id === staff.id) return [];
  const out: MoreAction[] = [];
  if (holds(staff, 'users.sessions.revoke')) out.push('signOut');
  if (
    member.status === 'active' &&
    holds(staff, 'users.password_reset') &&
    holds(staff, 'users.manage_staff')
  )
    out.push('resetLink');
  if (holds(staff, 'users.manage_staff')) out.push('mfaReset');
  return out;
}

type Self = { id: string; isAdmin: boolean; permissions: readonly string[] };
const holds = (staff: Self, p: string) => staff.isAdmin || staff.permissions.includes(p);

/**
 * Whether this person may change staff roles from the screen (S1.3b-P7): the API needs users.roles.manage and
 * users.manage_staff; listing the roles needs roles.manage (owner decision 1).
 */
export const canChangeRoles = (staff: Self) =>
  holds(staff, 'users.roles.manage') && holds(staff, 'users.manage_staff') && holds(staff, 'roles.manage');

/** True when the API needs roles the screen cannot list: the person is told why there is no button. */
export const missingRoleList = (staff: Self) =>
  holds(staff, 'users.roles.manage') && holds(staff, 'users.manage_staff') && !holds(staff, 'roles.manage');

/** The status changes this person may offer for this staff member (the API checks again). */
export function statusChoices(
  staff: { id: string; isAdmin: boolean; permissions: readonly string[] },
  member: Pick<StaffMember, 'id' | 'status'>,
): StaffStatus[] {
  const has = (p: string) => staff.isAdmin || staff.permissions.includes(p);
  if (member.id === staff.id || !has('users.manage_staff')) return [];
  const out: StaffStatus[] = [];
  if (member.status === 'active' && has('users.suspend')) out.push('suspended');
  if (member.status !== 'active' && has('users.activate')) out.push('active');
  if (member.status !== 'deactivated' && has('users.suspend')) out.push('deactivated');
  return out;
}

export const useStaffList = () =>
  useQuery({
    queryKey: STAFF_KEY,
    queryFn: ({ signal }) => apiGet<StaffList>('/admin/staff', signal).then((r) => r.data),
  });

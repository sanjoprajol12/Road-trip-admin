import { useQuery } from '@tanstack/react-query';
import { apiGet, apiSend } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
import type { Permission } from '../nav/items';

// Roles and the permission catalogue (S1.3a). Types are generated from the API's OpenAPI document. Writes are
// plain calls (run through useRecentPassword), not TanStack mutations. The API decides every rule; the screens
// only explain them before the person tries.
export type Role = components['schemas']['Role'];
export type PermissionGroup = components['schemas']['PermissionCatalogue']['data'][number];

export const ROLES_KEY = ['admin', 'roles'] as const;
export const CATALOGUE_KEY = ['admin', 'permissions'] as const;

export const useRoles = () =>
  useQuery({
    queryKey: ROLES_KEY,
    queryFn: ({ signal }) =>
      apiGet<components['schemas']['RoleList']>('/admin/roles', signal).then((r) => r.data),
  });

export const usePermissionCatalogue = () =>
  useQuery({
    queryKey: CATALOGUE_KEY,
    queryFn: ({ signal }) =>
      apiGet<components['schemas']['PermissionCatalogue']>('/admin/permissions', signal).then((r) => r.data),
    staleTime: Infinity, // the registry changes only with a new API version
  });

type RoleBody = { name: string; permissions: Permission[] };
export const rolesApi = {
  create: (body: RoleBody, csrf: string | null) =>
    apiSend<components['schemas']['RoleOne']>('POST', '/admin/roles', body, csrf).then((r) => r.data),
  update: (id: string, body: Partial<RoleBody>, csrf: string | null) =>
    apiSend<components['schemas']['RoleOne']>('PATCH', `/admin/roles/${id}`, body, csrf).then((r) => r.data),
  remove: (id: string, csrf: string | null) =>
    apiSend<unknown>('DELETE', `/admin/roles/${id}`, undefined, csrf),
};

/** Whether this staff member may change or delete the role (SECURITY_ARCHITECTURE §3.5; the API decides). */
export const canManage = (
  staff: { isAdmin: boolean; permissions: readonly string[] },
  role: Pick<Role, 'slug' | 'permissions'>,
) => role.slug !== 'admin' && (staff.isAdmin || role.permissions.every((p) => staff.permissions.includes(p)));

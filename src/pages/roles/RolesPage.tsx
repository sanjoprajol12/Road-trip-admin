import { RequirePermission } from '../../features/nav/nav';
import { RolesList } from '../../features/roles/RolesList';

// Roles (S1.3a): reading and changing roles both need roles.manage (owner decision, 2026-11-30).
export function Component() {
  return (
    <RequirePermission permission="roles.manage">
      <RolesList />
    </RequirePermission>
  );
}

import { RequirePermission } from '../../features/nav/nav';
import { RoleEditor } from '../../features/roles/RoleEditor';

// Role editor (S1.3a): /roles/new and /roles/:id. Needs roles.manage; the API checks every rule again.
export function Component() {
  return (
    <RequirePermission permission="roles.manage">
      <RoleEditor />
    </RequirePermission>
  );
}

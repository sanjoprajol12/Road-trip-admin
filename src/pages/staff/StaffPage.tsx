import { RequirePermission } from '../../features/nav/nav';
import { StaffTable } from '../../features/staff/StaffTable';

// Staff (S1.3b-P4): needs users.view, like GET /admin/staff.
export function Component() {
  return (
    <RequirePermission permission="users.view">
      <StaffTable />
    </RequirePermission>
  );
}

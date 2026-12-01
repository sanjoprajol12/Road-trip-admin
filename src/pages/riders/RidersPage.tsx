import { RequirePermission } from '../../features/nav/nav';
import { RidersList } from '../../features/riders/RidersList';

// Riders (S1.3b-P2): needs users.view, like GET /admin/riders.
export function Component() {
  return (
    <RequirePermission permission="users.view">
      <RidersList />
    </RequirePermission>
  );
}

import { AuditLog } from '../../features/audit/AuditLog';
import { RequirePermission } from '../../features/nav/nav';

// Audit log (S1.3b-P1): needs audit.view, like GET /admin/audit-logs.
export function Component() {
  return (
    <RequirePermission permission="audit.view">
      <AuditLog />
    </RequirePermission>
  );
}

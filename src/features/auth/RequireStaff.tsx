import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { StatusPanel } from '../../components/StatusPanel';
import { t } from '../../i18n/en';
import { useStaffSession } from './session';

// Route guard for the portal. Navigation only: every API route checks the session and permission itself (SA-6).
export function RequireStaff({ children }: { children: ReactNode }) {
  const session = useStaffSession();
  const location = useLocation();
  if (session.isPending) return <StatusPanel kind="loading" message={t.loading} />;
  if (session.isError)
    return <StatusPanel kind="error" error={session.error} onRetry={() => session.refetch()} />;
  if (!session.data.staff || session.data.mfa !== 'verified')
    return <Navigate to="/sign-in" replace state={{ from: location.pathname }} />;
  return children;
}

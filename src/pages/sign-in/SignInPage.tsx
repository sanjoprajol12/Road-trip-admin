import { Navigate, useLocation } from 'react-router';
import { useStaffSession } from '../../features/auth/session';
import { SignInForms } from '../../features/auth/SignInForms';
import { ApiStatus } from '../../features/system/ApiStatus';
import { t } from '../../i18n/en';
import { PublicLayout } from '../../layouts/PublicLayout';

// Staff sign-in (SA-1): password, then an authenticator code or a one-time recovery code (Q-27).
export function Component() {
  const session = useStaffSession();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  if (session.data?.staff && session.data.mfa === 'verified') return <Navigate to={from} replace />;
  return (
    <PublicLayout title={t.signIn.title}>
      <SignInForms from={from} />
      <section aria-labelledby="status-heading" className="rounded-md border border-line bg-page p-4">
        <h2 id="status-heading" className="mb-3 text-xs font-semibold tracking-[0.06em] text-muted uppercase">
          {t.signIn.serviceStatus}
        </h2>
        <ApiStatus />
      </section>
    </PublicLayout>
  );
}

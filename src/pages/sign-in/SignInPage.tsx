import { Link, Navigate, useLocation } from 'react-router';
import { StatusPanel } from '../../components/StatusPanel';
import { sessionEndReason, useStaffSession } from '../../features/auth/session';
import { SignInForms } from '../../features/auth/SignInForms';
import { ApiStatus } from '../../features/system/ApiStatus';
import { t } from '../../i18n/en';
import { PublicLayout } from '../../layouts/PublicLayout';

// Staff sign-in (SA-1): password, then an authenticator code or a one-time recovery code (Q-27).
export function Component() {
  const session = useStaffSession();
  const location = useLocation();
  const navState = location.state as { from?: string; ended?: 'idle' | 'absolute' } | null;
  const from = navState?.from ?? '/';
  const ended = navState?.ended ?? sessionEndReason();
  if (session.data?.staff && session.data.mfa === 'verified') return <Navigate to={from} replace />;
  return (
    <PublicLayout title={t.signIn.title}>
      {ended && (
        <StatusPanel kind="notice" title={t.signIn.endedTitle}>
          {ended === 'absolute' ? t.signIn.endedAbsolute : t.signIn.endedIdle}
        </StatusPanel>
      )}
      <SignInForms from={from} />
      <Link
        to="/forgot-password"
        className="self-start font-semibold text-crimson-deep underline underline-offset-4"
      >
        {t.signIn.forgot}
      </Link>
      <section aria-labelledby="status-heading" className="rounded-md border border-line bg-page p-4">
        <h2 id="status-heading" className="mb-3 text-xs font-semibold tracking-[0.06em] text-muted uppercase">
          {t.signIn.serviceStatus}
        </h2>
        <ApiStatus />
      </section>
    </PublicLayout>
  );
}

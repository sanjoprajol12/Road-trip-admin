import { useQueryClient } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router';
import { api, setSession, signedOut, useStaffSession } from '../features/auth/session';
import { t } from '../i18n/en';

// Staff portal shell (DESIGN_SYSTEM §11): dark sidebar, content on a subtle neutral surface. Rendered only
// inside RequireStaff, so a verified staff session exists. Permission-filtered navigation is S1.2b.
export function StaffLayout() {
  const session = useStaffSession();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const staff = session.data?.staff;

  async function signOut() {
    setBusy(true);
    // Signed out locally even if the session had already ended on the server.
    await api.logout(session.data?.csrfToken ?? null).catch(() => undefined);
    setSession(client, signedOut);
    navigate('/sign-in', { replace: true });
  }

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:bg-page focus:px-3 focus:py-2"
      >
        {t.skipToContent}
      </a>
      <aside className="flex flex-col gap-6 bg-night px-5 py-6 text-night-text">
        <div>
          <p className="font-semibold tracking-[0.02em]">{t.brand}</p>
          <p className="mt-1 text-xs font-semibold tracking-[0.06em] text-marigold uppercase">{t.portal}</p>
        </div>
        {staff && (
          <div className="flex flex-col gap-3 md:mt-auto">
            <p className="text-sm text-night-muted">{t.signedInAs(staff.name)}</p>
            <button
              type="button"
              onClick={signOut}
              disabled={busy}
              className="inline-flex min-h-11 items-center gap-2 self-start rounded-sm border border-night-muted px-4 font-semibold text-night-text hover:bg-ink focus-visible:outline-marigold disabled:opacity-60"
            >
              <LogOut aria-hidden="true" size={20} strokeWidth={1.75} />
              {busy ? t.signingOut : t.signOut}
            </button>
          </div>
        )}
      </aside>
      <div className="bg-surface-subtle">
        <Outlet />
      </div>
    </div>
  );
}

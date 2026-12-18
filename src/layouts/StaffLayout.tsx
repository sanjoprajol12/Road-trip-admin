import { AccountAppearance } from '../components/AccountAppearance';
import { useContext } from 'react';
import { SiteBrand } from '../app/site-brand';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, LockKeyhole, LogOut, Menu, MountainSnow, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { IdleWarning } from '../features/auth/IdleWarning';
import { api, noteSessionEnd, setSession, signedOut, useStaffSession } from '../features/auth/session';
import { NAV_ITEMS } from '../features/nav/items';
import { StaffNav } from '../features/nav/nav';
import { t } from '../i18n/en';
import { previewNav, previewSection } from '../preview/entry';

const topPaths = new Set(['/', '/publishing', '/contact', '/settings']);
const topLinks = NAV_ITEMS.filter(({ to }) => topPaths.has(to));
const sideLinks = NAV_ITEMS.filter(({ to }) => !topPaths.has(to) && to !== '/account');

// Staff portal shell (DESIGN_SYSTEM §11): dark sidebar, content on a subtle neutral surface. Rendered only
// inside RequireStaff, so a verified staff session exists. Navigation is filtered by permission (S1.2b) and the
// session time-limit warnings live here.
export function StaffLayout() {
  const session = useStaffSession();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const staff = session.data?.staff;

  const { key } = useLocation();
  const [openedAt, setOpenedAt] = useState<string>();
  const [sidebarAt, setSidebarAt] = useState<string>();
  const sidebarOpen = sidebarAt === key;
  const expanded = openedAt === key;
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!expanded) return;
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) setOpenedAt(undefined);
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || !menu.current?.contains(document.activeElement)) return;
      setOpenedAt(undefined);
      trigger.current?.focus();
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [expanded]);

  async function signOut() {
    setBusy(true);
    // Signed out locally even if the session had already ended on the server.
    await api.logout(session.data?.csrfToken ?? null).catch(() => undefined);
    noteSessionEnd(null);
    setSession(client, signedOut);
    navigate('/sign-in', { replace: true });
  }

  const brand = useContext(SiteBrand);
  const logo = brand?.front?.images?.logo;
  return (
    <div className="flex min-h-dvh flex-col md:grid md:grid-cols-[12rem_minmax(0,1fr)] md:grid-rows-[auto_1fr] lg:grid-cols-[14rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:bg-page focus:px-3 focus:py-2"
      >
        {t.skipToContent}
      </a>

      {staff && (
        <header className="col-span-2 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-b border-line bg-page px-3 py-2 sm:px-5 lg:grid-cols-[auto_minmax(0,1fr)_auto]">
          <div className="flex items-center min-w-0 gap-2">
            {logo ? (
              <img
                src={'/api/v1/media/' + logo + '/image'}
                className="size-10 shrink-0 rounded-sm object-contain"
                alt=""
              />
            ) : (
              <MountainSnow aria-hidden="true" size={26} className="shrink-0 text-marigold" />
            )}
            <div>
              <p className="text-base font-bold tracking-tight wrap-anywhere">{brand?.name ?? t.brand}</p>
              <p className="hidden text-xs sm:block font-semibold tracking-[0.06em] text-muted uppercase">
                {t.portal}
              </p>
            </div>
          </div>
          <div className="col-span-2 row-start-2 flex flex-wrap items-center gap-2 lg:col-span-1 lg:row-auto">
            <button
              type="button"
              aria-expanded={sidebarOpen}
              aria-controls="staff-sidebar"
              onClick={() => setSidebarAt(sidebarOpen ? undefined : key)}
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-line px-2 text-sm font-semibold md:hidden"
            >
              <Menu size={17} aria-hidden="true" />
              {t.nav.menu}
            </button>
            <StaffNav items={topLinks} label={t.nav.top} horizontal />
          </div>
          <div
            ref={menu}
            className="relative col-start-2 row-start-1 min-w-0 max-w-full justify-self-end lg:col-start-3"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setOpenedAt(undefined);
            }}
          >
            <button
              ref={trigger}
              type="button"
              aria-label={staff.name}
              aria-expanded={expanded}
              aria-controls={expanded ? 'staff-account-links' : undefined}
              onClick={() => setOpenedAt(expanded ? undefined : key)}
              className="flex min-h-11 max-w-full items-center gap-2 rounded-full border border-line bg-page py-1 pr-3 pl-1 text-sm font-semibold text-ink transition-none! hover:bg-surface-subtle"
            >
              <span
                aria-hidden="true"
                className="grid size-8 shrink-0 place-items-center rounded-full bg-crimson-wash text-crimson-deep"
              >
                <UserRound size={17} />
              </span>
              <span className="max-w-24 truncate sm:max-w-48">{staff.name}</span>
              <ChevronDown
                size={15}
                aria-hidden="true"
                className={expanded ? 'shrink-0 rotate-180' : 'shrink-0'}
              />
            </button>
            {expanded && (
              <div
                id="staff-account-links"
                className="absolute right-0 z-30 mt-2 flex max-h-[70dvh] flex-col w-72 max-w-[calc(100vw-2rem)] gap-1 overflow-x-hidden overflow-y-auto rounded-md border border-line bg-page p-2 shadow-lg"
              >
                <div className="flex min-w-0 shrink-0 items-center gap-3 rounded-sm bg-surface-subtle px-3 py-3">
                  <span
                    aria-hidden="true"
                    className="grid size-10 shrink-0 place-items-center rounded-md bg-crimson-wash font-bold text-crimson-deep"
                  >
                    {Array.from(staff.name.trim())[0]?.toLocaleUpperCase()}
                  </span>
                  <div className="min-w-0 wrap-anywhere">
                    <p className="text-xs font-semibold tracking-wide text-muted uppercase">Signed in as</p>
                    <p className="font-bold"> {staff.name}</p>
                    <p className="text-sm text-muted">{staff.email}</p>
                    <p className="text-xs font-semibold text-crimson-deep">
                      {staff.isAdmin ? 'Administrator' : t.portal}
                    </p>
                  </div>
                </div>
                <AccountAppearance />
                <Link
                  to="/account"
                  onClick={() => setOpenedAt(undefined)}
                  className="flex min-h-11 items-center gap-2 rounded-sm px-3 font-semibold hover:bg-surface-subtle"
                >
                  <LockKeyhole size={18} aria-hidden="true" />
                  {t.account.security}
                </Link>
                <div className="border-t border-line pt-1">
                  <button
                    type="button"
                    onClick={signOut}
                    disabled={busy}
                    className="flex min-h-11 w-full items-center gap-2 rounded-sm px-3 bg-surface-subtle font-semibold text-danger hover:bg-surface-sunken disabled:opacity-60"
                  >
                    <LogOut size={18} aria-hidden="true" />
                    {busy ? t.signingOut : t.signOut}
                  </button>
                </div>
              </div>
            )}
          </div>
        </header>
      )}
      <aside
        id="staff-sidebar"
        className={`min-w-0 bg-night p-2 text-night-text md:block ${sidebarOpen ? 'block' : 'hidden'}`}
      >
        <StaffNav items={sideLinks} />
        {previewSection && (
          <div className="flex flex-col gap-2 border-t border-ink pt-4">
            <p className="px-3 text-xs font-semibold tracking-[0.06em] text-muted uppercase">
              {previewSection}
            </p>
            <StaffNav items={previewNav} label={previewSection} />
          </div>
        )}
      </aside>
      <div className="staff-workspace flex min-w-0 flex-1 flex-col bg-surface-subtle">
        <Outlet />
        <footer className="site-footer ">
          © {new Date().getFullYear()} {brand?.name ?? t.brand} · {t.portal}
        </footer>
      </div>
      <IdleWarning />
    </div>
  );
}

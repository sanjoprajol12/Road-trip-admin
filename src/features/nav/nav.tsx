import type { ReactNode } from 'react';
import { NavLink } from 'react-router';
import { StatusPanel } from '../../components/StatusPanel';
import { permissionLabel, t } from '../../i18n/en';
import { useStaffSession } from '../auth/session';
import { canSee, NAV_ITEMS, type NavItem, type Permission } from './items';

export function StaffNav({
  items = NAV_ITEMS,
  label = t.nav.label,
  horizontal = false,
}: {
  items?: NavItem[];
  label?: string;
  horizontal?: boolean;
}) {
  const staff = useStaffSession().data?.staff;
  if (!staff) return null;
  return (
    <nav aria-label={label}>
      <ul className={horizontal ? 'flex flex-wrap gap-1' : 'grid grid-cols-2 gap-1 md:grid-cols-1'}>
        {items
          .filter((item) => canSee(staff, item.permission))
          .map(({ to, label, icon: Icon }) => (
            <li key={to} className="min-w-0">
              <NavLink
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  horizontal
                    ? `flex min-h-11 items-center gap-2 rounded-md px-2 text-sm font-semibold ${isActive ? 'bg-crimson-wash text-crimson-deep' : 'text-ink hover:bg-surface-subtle'}`
                    : `flex min-h-11 items-center gap-2 wrap-anywhere text-sm rounded-sm border-l-2 px-3 font-semibold focus-visible:outline-marigold ${
                        isActive
                          ? 'border-marigold bg-white/15 text-white'
                          : 'border-transparent text-night-muted hover:bg-white/10 hover:text-night-text'
                      }`
                }
              >
                <Icon aria-hidden="true" size={17} className="shrink-0" strokeWidth={1.75} />
                {label}
              </NavLink>
            </li>
          ))}
      </ul>
    </nav>
  );
}

/** For a page opened directly: says which permission is needed instead of a blank screen (DESIGN_SYSTEM §8). */
export function RequirePermission({
  permission,
  children,
}: {
  permission?: Permission | Permission[];
  children: ReactNode;
}) {
  const staff = useStaffSession().data?.staff;
  // Nothing until the session is known, so a page never asks the API for what it may not read (S1.3a).
  // Inside the portal RequireStaff has loaded it already, so this only matters for a page rendered alone.
  if (!staff) return null;
  if (!canSee(staff, permission)) {
    const needed = [permission!].flat()[0]!;
    return (
      <main id="main" className="max-w-[78rem] px-4 py-10 sm:px-6 lg:px-8">
        <StatusPanel kind="notice" tone="danger" title={t.permission.title}>
          {t.permission.body(permissionLabel(needed), needed)}
        </StatusPanel>
      </main>
    );
  }
  return children;
}

import { screen } from '@testing-library/react';
import { LayoutDashboard } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { json, mockApi, renderAt } from '../../test/render';
import { canSee, type Permission } from './items';
import { RequirePermission, StaffNav } from './nav';

const staff = (over: { isAdmin?: boolean; permissions?: Permission[] } = {}) => ({
  id: 'f6b4ef1e-1111-4111-8111-111111111111',
  email: 's@example.test',
  name: 'Sita',
  isAdmin: false,
  permissions: ['users.view'] as Permission[],
  ...over,
});
const withSession = (s: object) =>
  mockApi({
    'GET /admin/auth/session': () =>
      json(200, { data: { staff: s, mfa: 'verified', csrfToken: 'c', expiresAt: null } }),
  });
const items = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/staff', label: 'Staff', icon: LayoutDashboard, permission: 'users.view' as const },
  { to: '/audit', label: 'Audit log', icon: LayoutDashboard, permission: 'audit.view' as const },
];

describe('permission-filtered navigation (S1.2b, E5)', () => {
  it('shows items without a permission and those the person holds; administrators see all', () => {
    expect(canSee(staff(), undefined)).toBe(true);
    expect(canSee(staff(), 'users.view')).toBe(true);
    expect(canSee(staff(), 'audit.view')).toBe(false);
    expect(canSee(staff({ isAdmin: true, permissions: [] }), 'audit.view')).toBe(true);
  });

  it('renders only the permitted links and marks the current page', async () => {
    withSession(staff());
    renderAt('/', <StaffNav items={items} />);
    const nav = await screen.findByRole('navigation', { name: 'Staff portal' });
    expect(nav).toHaveTextContent('Overview');
    expect(screen.getByRole('link', { name: 'Staff' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Audit log' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
  });

  it('says which permission a page opened directly needs (the API still decides)', async () => {
    withSession(staff());
    renderAt(
      '/audit',
      <RequirePermission permission="audit.view">
        <p>audit page</p>
      </RequirePermission>,
    );
    expect(await screen.findByText('You do not have access to this page')).toBeInTheDocument();
    // Named by the text catalogue, with the key (S1.3a, F2).
    expect(screen.getByText(/You need the permission “Audit log: view” \(audit.view\)/)).toBeInTheDocument();
    expect(screen.queryByText('audit page')).toBeNull();
  });
});

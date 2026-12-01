import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { Permission } from '../../features/nav/items';
import { err, json, mockApi, renderAt } from '../../test/render';
import { Component as StaffPage } from './StaffPage';

const ME = 'f6b4ef1e-1111-4111-8111-111111111111';
const staff = (permissions: Permission[] = ['users.view']) => ({
  id: ME,
  email: 's@example.test',
  name: 'Sita',
  isAdmin: false,
  permissions,
});
const session =
  (s = staff()) =>
  () =>
    json(200, { data: { staff: s, mfa: 'verified', csrfToken: 'c1', expiresAt: null } });
const member = (over: object = {}) => ({
  id: '0192f0c8-7777-7000-8000-00000000000f',
  email: 'bikash@example.test',
  name: 'Bikash Gurung',
  status: 'active',
  mfaEnrolled: true,
  roles: ['admin'],
  createdAt: '2026-11-29T20:00:00.000Z',
  ...over,
});
const LIST = 'GET /admin/staff';
const list = (data: object[]) => () => json(200, { data });
const rowOf = (name: string) => screen.getByRole('rowheader', { name: new RegExp(name) }).closest('tr')!;

describe('StaffPage (S1.3b-P4)', () => {
  it('lists every staff account with email, status, two-step verification, roles and Nepal join date', async () => {
    mockApi({
      'GET /admin/auth/session': session(),
      [LIST]: list([
        member(),
        member({
          id: ME,
          email: 's@example.test',
          name: 'Sita',
          roles: ['moderator', 'content_team'],
        }),
        member({
          id: '0192f0c8-8888-7000-8000-000000000010',
          email: 'new@example.test',
          name: 'New Person',
          status: 'suspended',
          mfaEnrolled: false,
          roles: [],
        }),
      ]),
    });
    renderAt('/staff', <StaffPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Staff' })).toBeInTheDocument();
    await screen.findByRole('table', { name: 'Staff' });
    expect(screen.getByText(/3 staff accounts/)).toBeInTheDocument();
    const bikash = rowOf('Bikash Gurung');
    expect(bikash).toHaveTextContent('bikash@example.test');
    expect(bikash).toHaveTextContent('Active');
    expect(bikash).toHaveTextContent('Set up');
    expect(bikash).toHaveTextContent('admin');
    expect(within(bikash).getByText('30 Nov 2026').tagName).toBe('TIME');
    expect(within(bikash).queryByText('You')).toBeNull();
    const me = rowOf('Sita');
    expect(within(me).getByText('You')).toBeInTheDocument();
    expect(me).toHaveTextContent('moderator, content_team');
    const fresh = rowOf('New Person');
    expect(fresh).toHaveTextContent('Suspended');
    expect(fresh).toHaveTextContent('Not set up');
    expect(fresh).toHaveTextContent('No roles');
    // Read-only in this part: no actions yet.
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Pages' })).toBeNull(); // unpaginated (F8)
  });

  it('shows a failed load with the request id and loads again on Try again', async () => {
    mockApi({
      'GET /admin/auth/session': session(),
      [LIST]: [() => err(500, 'internal_error'), list([member()])],
    });
    renderAt('/staff', <StaffPage />);
    expect(await screen.findByText('Reference: req-1')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('table', { name: 'Staff' })).toBeInTheDocument();
  });

  it('explains an empty list', async () => {
    mockApi({ 'GET /admin/auth/session': session(), [LIST]: list([]) });
    renderAt('/staff', <StaffPage />);
    expect(await screen.findByText('No staff accounts')).toBeInTheDocument();
  });

  it('names the permission needed and asks the API nothing without users.view', async () => {
    const calls = mockApi({ 'GET /admin/auth/session': session(staff(['audit.view'])) });
    renderAt('/staff', <StaffPage />);
    expect(await screen.findByText(/“Users: view” \(users.view\)/)).toBeInTheDocument();
    expect(calls.some((c) => c.key === LIST)).toBe(false);
  });

  it('shows names as text', async () => {
    mockApi({ 'GET /admin/auth/session': session(), [LIST]: list([member({ name: '<b>Bold</b>' })]) });
    renderAt('/staff', <StaffPage />);
    expect(await screen.findByText('<b>Bold</b>')).toBeInTheDocument();
    expect(document.querySelector('b')).toBeNull();
  });
});

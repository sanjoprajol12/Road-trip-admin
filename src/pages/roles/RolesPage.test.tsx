import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { Permission } from '../../features/nav/items';
import { err, json, mockApi, renderAt } from '../../test/render';
import { Component as RolesPage } from './RolesPage';

const staff = (over: { isAdmin?: boolean; permissions?: Permission[] } = {}) => ({
  id: 'f6b4ef1e-1111-4111-8111-111111111111',
  email: 's@example.test',
  name: 'Sita',
  isAdmin: true,
  permissions: [] as Permission[],
  ...over,
});
const session =
  (s = staff(), csrf = 'c1') =>
  () =>
    json(200, { data: { staff: s, mfa: 'verified', csrfToken: csrf, expiresAt: null } });
const ALL = ['users.view', 'roles.manage', 'audit.view'] as Permission[];
const role = (over: object) => ({
  id: '0192f0c8-0000-7000-8000-00000000000a',
  slug: 'custom',
  name: 'Custom',
  isSystem: false,
  permissions: [] as Permission[],
  staffCount: 0,
  ...over,
});
const ROLES = [
  role({ id: 'a', slug: 'admin', name: 'Administrator', isSystem: true, permissions: ALL, staffCount: 2 }),
  role({ id: 'b', slug: 'content_team', name: 'Content team', permissions: ['users.view'] }),
  role({
    id: 'c',
    slug: 'moderator',
    name: 'Moderator',
    isSystem: true,
    permissions: ['users.view'],
    staffCount: 3,
  }),
  role({ id: 'd', slug: 'auditors', name: 'Auditors', permissions: ['audit.view'], staffCount: 1 }),
];
const list =
  (data = ROLES) =>
  () =>
    json(200, { data });
const rowOf = (name: string) => screen.getByRole('rowheader', { name: new RegExp(name) }).closest('tr')!;

describe('RolesPage (S1.3a)', () => {
  it('lists every role and says, in the row, why an action is not available', async () => {
    mockApi({ 'GET /admin/auth/session': session(), 'GET /admin/roles': list() });
    renderAt('/roles', <RolesPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Roles' })).toBeInTheDocument();
    const table = await screen.findByRole('table', { name: 'Roles' });
    expect(within(table).getAllByRole('row')).toHaveLength(5);

    const admin = rowOf('Administrator');
    expect(admin).toHaveTextContent('Built in');
    expect(admin).toHaveTextContent('All 3');
    expect(admin).toHaveTextContent('Holds every permission; cannot be changed or deleted.');
    expect(within(admin).queryByRole('link')).toBeNull();
    expect(within(admin).queryByRole('button')).toBeNull();

    const moderator = rowOf('Moderator');
    expect(within(moderator).getByRole('link', { name: 'Edit Moderator' })).toHaveAttribute(
      'href',
      '/roles/c',
    );
    const modDelete = within(moderator).getByRole('button', { name: 'Delete Moderator' });
    expect(modDelete).toBeDisabled();
    expect(modDelete).toHaveAccessibleDescription('Built-in roles cannot be deleted.');

    const held = within(rowOf('Auditors')).getByRole('button', { name: 'Delete Auditors' });
    expect(held).toBeDisabled();
    expect(held).toHaveAccessibleDescription('Cannot be deleted while 1 person holds it.');
    expect(rowOf('Auditors')).toHaveTextContent('1 person');

    const free = within(rowOf('Content team')).getByRole('button', { name: 'Delete Content team' });
    expect(free).toBeEnabled();
    expect(screen.getByRole('link', { name: 'New role' })).toHaveAttribute('href', '/roles/new');
  });

  it('lets a non-administrator manage only roles made of permissions they hold', async () => {
    mockApi({
      'GET /admin/auth/session': session(
        staff({ isAdmin: false, permissions: ['roles.manage', 'users.view'] }),
      ),
      'GET /admin/roles': list(),
    });
    renderAt('/roles', <RolesPage />);
    await screen.findByRole('table', { name: 'Roles' });
    expect(
      within(rowOf('Content team')).getByRole('link', { name: 'Edit Content team' }),
    ).toBeInTheDocument();
    for (const name of ['Auditors'])
      expect(rowOf(name)).toHaveTextContent(
        'Has permissions you do not hold, so you cannot change or delete it.',
      );
    expect(within(rowOf('Auditors')).queryByRole('button')).toBeNull();
  });

  it('shows the permission needed, and asks the API nothing, without roles.manage', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(staff({ isAdmin: false, permissions: ['users.view'] })),
    });
    renderAt('/roles', <RolesPage />);
    expect(await screen.findByText('You do not have access to this page')).toBeInTheDocument();
    expect(screen.getByText(/You need the permission “Roles: manage” \(roles.manage\)/)).toBeInTheDocument();
    expect(calls.some((c) => c.key === 'GET /admin/roles')).toBe(false);
  });

  it('shows a failed load with the request id, and loads again on Try again', async () => {
    mockApi({
      'GET /admin/auth/session': session(),
      'GET /admin/roles': [() => err(500, 'internal_error'), list()],
    });
    renderAt('/roles', <RolesPage />);
    expect(await screen.findByText('Something went wrong. Please try again.')).toBeInTheDocument();
    expect(screen.getByText('Reference: req-1')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('table', { name: 'Roles' })).toBeInTheDocument();
  });

  it('deletes after a confirmation naming the role, asking for the password once if needed', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(),
      'GET /admin/roles': [list(), list(ROLES.filter((r) => r.id !== 'b'))],
      'DELETE /admin/roles/b': [
        () => err(403, 'password_confirmation_required'),
        () => json(200, { data: { status: 'ok' } }),
      ],
      'POST /admin/auth/confirm-password': () => json(200, { data: { status: 'ok' } }),
    });
    renderAt('/roles', <RolesPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Content team' }));
    const confirm = screen.getByRole('dialog', { name: 'Delete the role “Content team”?' });
    expect(confirm).toHaveAccessibleDescription(/This cannot be undone/);
    // The safest action comes first and has focus.
    expect(within(confirm).getByRole('button', { name: 'Keep the role' })).toHaveFocus();
    await userEvent.click(within(confirm).getByRole('button', { name: 'Delete role' }));
    await userEvent.type(await screen.findByLabelText('Your password'), 'my passphrase');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm and continue' }));
    expect(await screen.findByText('Role “Content team” deleted.')).toBeInTheDocument();
    const deletes = calls.filter((c) => c.key === 'DELETE /admin/roles/b');
    expect(deletes).toHaveLength(2);
    expect((deletes[0]!.init.headers as Record<string, string>)['X-CSRF-Token']).toBe('c1');
    // The session is read again after the change (the idle warning stays accurate), and so is the list.
    const lastDelete = calls.lastIndexOf(deletes[1]!);
    expect(calls.slice(lastDelete).map((c) => c.key)).toEqual(
      expect.arrayContaining(['GET /admin/auth/session', 'GET /admin/roles']),
    );
    expect(await screen.findAllByRole('row')).toHaveLength(4);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps the dialog open with the reason when the API refuses the deletion', async () => {
    mockApi({
      'GET /admin/auth/session': session(),
      'GET /admin/roles': list(),
      'DELETE /admin/roles/b': () => err(409, 'role_in_use'),
    });
    renderAt('/roles', <RolesPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Content team' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete role' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /staff members hold it or an open invitation offers it/,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Keep the role' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Content team')).toBeInTheDocument();
  });

  it('announces a result passed by the editor', async () => {
    mockApi({ 'GET /admin/auth/session': session(), 'GET /admin/roles': list() });
    renderAt('/roles', <RolesPage />, [
      { pathname: '/roles', state: { status: 'Role “Content team” created.' } },
    ] as never);
    expect(await screen.findByText('Role “Content team” created.')).toBeInTheDocument();
  });
});

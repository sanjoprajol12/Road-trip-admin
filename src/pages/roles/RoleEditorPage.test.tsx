import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { Permission } from '../../features/nav/items';
import { err, json, mockApi, renderAt } from '../../test/render';
import { Component as RoleEditorPage } from './RoleEditorPage';

const staff = (over: { isAdmin?: boolean; permissions?: Permission[] } = {}) => ({
  id: 'f6b4ef1e-1111-4111-8111-111111111111',
  email: 's@example.test',
  name: 'Sita',
  isAdmin: true,
  permissions: [] as Permission[],
  ...over,
});
const session =
  (s = staff()) =>
  () =>
    json(200, { data: { staff: s, mfa: 'verified', csrfToken: 'c1', expiresAt: null } });
const CATALOGUE = {
  data: [
    { module: 'users', permissions: ['users.view', 'users.suspend'] },
    { module: 'roles', permissions: ['roles.manage'] },
    { module: 'contributions', permissions: ['contributions.moderate', 'moderation.evidence.view'] },
    { module: 'settings', permissions: ['settings.security.manage', 'system.cache.manage'] },
  ],
};
const ROLES = [
  {
    id: 'a',
    slug: 'admin',
    name: 'Administrator',
    isSystem: true,
    permissions: ['users.view'],
    staffCount: 1,
  },
  {
    id: 'b',
    slug: 'content_team',
    name: 'Content team',
    isSystem: false,
    permissions: ['users.view'],
    staffCount: 2,
  },
  {
    id: 'c',
    slug: 'security',
    name: 'Security',
    isSystem: false,
    permissions: ['settings.security.manage'],
    staffCount: 0,
  },
];
const base = (s = staff()) => ({
  'GET /admin/auth/session': session(s),
  'GET /admin/roles': () => json(200, { data: ROLES }),
  'GET /admin/permissions': () => json(200, CATALOGUE),
});

describe('RoleEditorPage (S1.3a)', () => {
  it('groups permissions by module with their names and keys, and disables those you lack', async () => {
    mockApi(base(staff({ isAdmin: false, permissions: ['roles.manage', 'users.view'] })));
    renderAt('/roles/new', <RoleEditorPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'New role' })).toBeInTheDocument();
    const users = await screen.findByRole('group', { name: 'Users' });
    const view = within(users).getByRole('checkbox', { name: /Users: view/ });
    expect(view).toBeEnabled();
    expect(within(users).getByText('users.view')).toBeInTheDocument();
    const suspend = within(users).getByRole('checkbox', { name: /Users: suspend accounts/ });
    expect(suspend).toBeDisabled();
    expect(within(users).getByText(/users.suspend · you do not hold this permission/)).toBeInTheDocument();
    // Keys grouped under another module keep their own name.
    const contributions = screen.getByRole('group', { name: 'Contributions' });
    expect(within(contributions).getByRole('checkbox', { name: /Moderation: view evidence/ })).toBeDisabled();
    expect(
      within(screen.getByRole('group', { name: 'Settings' })).getByRole('checkbox', {
        name: /System: manage the cache/,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('0 of 7 selected')).toBeInTheDocument();
  });

  it('validates the name, then creates the role and returns to the list with a status', async () => {
    const calls = mockApi({
      ...base(),
      'POST /admin/roles': [
        () => err(409, 'conflict', { fields: { name: ['A role with this name already exists.'] } }),
        (body) =>
          json(201, {
            data: { id: 'n', slug: 'reviewers', isSystem: false, staffCount: 0, ...(body as object) },
          }),
      ],
    });
    const { router } = renderAt('/roles/new', <RoleEditorPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Create role' }));
    expect(screen.getByRole('link', { name: 'Enter a name for the role.' })).toBeInTheDocument();
    expect(calls.some((c) => c.key === 'POST /admin/roles')).toBe(false);

    await userEvent.type(screen.getByLabelText('Role name'), 'Reviewers');
    await userEvent.click(screen.getByRole('checkbox', { name: /System: manage the cache/ }));
    await userEvent.click(screen.getByRole('checkbox', { name: /Users: view/ }));
    expect(screen.getByText('2 of 7 selected')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Create role' }));
    expect(await screen.findAllByText('A role with this name already exists.')).not.toHaveLength(0);
    expect(screen.getByLabelText('Role name')).toHaveAttribute('aria-invalid', 'true');

    await userEvent.click(screen.getByRole('button', { name: 'Create role' }));
    await screen.findByText('at:other');
    const posts = calls.filter((c) => c.key === 'POST /admin/roles');
    // In the catalogue's order, whatever the order of clicks.
    expect(posts[1]!.body).toEqual({ name: 'Reviewers', permissions: ['users.view', 'system.cache.manage'] });
    expect((posts[1]!.init.headers as Record<string, string>)['X-CSRF-Token']).toBe('c1');
    expect(router.state.location.pathname).toBe('/roles');
    expect(router.state.location.state).toEqual({ status: 'Role “Reviewers” created.' });
  });

  it('edits a role: prefilled, with its fixed identifier, saved with PATCH after a password check', async () => {
    const calls = mockApi({
      ...base(),
      'PATCH /admin/roles/b': [
        () => err(403, 'password_confirmation_required'),
        (body) => json(200, { data: { ...ROLES[1], ...(body as object) } }),
      ],
      'POST /admin/auth/confirm-password': () => json(200, { data: { status: 'ok' } }),
    });
    const { router } = renderAt('/roles/:id', <RoleEditorPage />, ['/roles/b']);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Edit role: Content team' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Role name')).toHaveValue('Content team');
    expect(screen.getByText(/Identifier: content_team/)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Users: view/ })).toBeChecked();
    await userEvent.clear(screen.getByLabelText('Role name'));
    await userEvent.type(screen.getByLabelText('Role name'), 'Content editors');
    await userEvent.click(screen.getByRole('checkbox', { name: /Users: view/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save role' }));
    await userEvent.type(await screen.findByLabelText('Your password'), 'my passphrase');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm and continue' }));
    await screen.findByText('at:other');
    const patches = calls.filter((c) => c.key === 'PATCH /admin/roles/b');
    expect(patches).toHaveLength(2);
    expect(patches[1]!.body).toEqual({ name: 'Content editors', permissions: [] });
    expect(router.state.location.state).toEqual({ status: 'Role “Content editors” saved.' });
  });

  it('explains instead of showing a form: the administrator role, a role beyond you, an unknown role', async () => {
    mockApi(base(staff({ isAdmin: false, permissions: ['roles.manage', 'users.view'] })));
    renderAt('/roles/:id', <RoleEditorPage />, ['/roles/a']);
    expect(await screen.findByText('The administrator role cannot be changed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save role' })).toBeNull();
  });

  it('refuses to open a role holding permissions you lack', async () => {
    mockApi(base(staff({ isAdmin: false, permissions: ['roles.manage', 'users.view'] })));
    renderAt('/roles/:id', <RoleEditorPage />, ['/roles/c']);
    expect(await screen.findByText('You cannot change this role')).toBeInTheDocument();
    expect(screen.queryByLabelText('Role name')).toBeNull();
  });

  it('says when the role does not exist, with a way back', async () => {
    mockApi(base());
    renderAt('/roles/:id', <RoleEditorPage />, ['/roles/zzz']);
    expect(await screen.findByRole('heading', { level: 1, name: 'Role not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to roles' })).toHaveAttribute('href', '/roles');
  });
});

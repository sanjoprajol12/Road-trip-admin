import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { canChangeRoles, missingRoleList } from '../../features/staff/api';
import type { Permission } from '../../features/nav/items';
import { err, json, mockApi, renderAt } from '../../test/render';
import { Component as StaffPage } from './StaffPage';

// S1.3b-P7: changing a staff member's roles from the staff list.
const ME = 'f6b4ef1e-1111-4111-8111-111111111111';
const BIKASH = '0192f0c8-9999-7000-8000-000000000001';
const ADMIN_PERSON = '0192f0c8-9999-7000-8000-000000000004';
const R = {
  admin: '0192f0c8-aaaa-7000-8000-000000000001',
  moderator: '0192f0c8-aaaa-7000-8000-000000000002',
  auditors: '0192f0c8-aaaa-7000-8000-000000000003',
  editors: '0192f0c8-aaaa-7000-8000-000000000005',
};
const staff = (permissions: Permission[], isAdmin = false) => ({
  id: ME,
  email: 's@example.test',
  name: 'Sita',
  isAdmin,
  permissions,
});
const session = (s: object) => () =>
  json(200, { data: { staff: s, mfa: 'verified', csrfToken: 'c1', expiresAt: null } });
const member = (over: object) => ({
  id: BIKASH,
  email: 'bikash@example.test',
  name: 'Bikash Gurung',
  status: 'active',
  mfaEnrolled: true,
  roles: ['moderator', 'auditors'],
  createdAt: '2026-11-29T20:00:00.000Z',
  ...over,
});
const MEMBERS = [
  member({}),
  member({ id: ME, email: 's@example.test', name: 'Sita', roles: ['manager'] }),
  member({ id: ADMIN_PERSON, email: 'boss@example.test', name: 'Boss Admin', roles: ['admin'] }),
];
const role = (id: string, slug: string, name: string, permissions: string[]) => ({
  id,
  slug,
  name,
  isSystem: slug === 'admin' || slug === 'moderator',
  permissions,
  staffCount: 1,
});
const ROLES = () =>
  json(200, {
    data: [
      role(R.admin, 'admin', 'Administrator', ['users.view', 'audit.view']),
      role(R.auditors, 'auditors', 'Auditors', ['audit.view']),
      role(R.editors, 'editors', 'Editors', ['users.view']),
      role(R.moderator, 'moderator', 'Moderator', ['users.view']),
    ],
  });
const ROLE_PERMS: Permission[] = ['users.view', 'users.roles.manage', 'users.manage_staff', 'roles.manage'];
const PUT = (id: string) => `PUT /admin/staff/${id}/roles`;
const ok = () => json(200, { data: { status: 'ok' } });
const rowOf = (name: string) => screen.getByRole('rowheader', { name: new RegExp(name) }).closest('tr')!;

async function openRoles(name: string) {
  await userEvent.click(await screen.findByRole('button', { name: `Change roles for ${name}` }));
  return screen.getByRole('dialog', { name: `Change roles for ${name}` });
}

describe('change staff roles (S1.3b-P7)', () => {
  it('needs users.roles.manage, users.manage_staff and roles.manage; explains a missing roles.manage', () => {
    const s = (permissions: string[]) => ({ id: ME, isAdmin: false, permissions });
    expect(canChangeRoles(s(ROLE_PERMS))).toBe(true);
    expect(canChangeRoles(s(['users.roles.manage', 'users.manage_staff']))).toBe(false);
    expect(missingRoleList(s(['users.roles.manage', 'users.manage_staff']))).toBe(true);
    expect(missingRoleList(s(['users.view']))).toBe(false);
    expect(canChangeRoles({ id: ME, isAdmin: true, permissions: [] })).toBe(true);
  });

  it('shows the button on other rows only, and explains when roles.manage is missing', async () => {
    mockApi({
      'GET /admin/auth/session': session(staff(ROLE_PERMS)),
      'GET /admin/staff': () => json(200, { data: MEMBERS }),
    });
    renderAt('/staff', <StaffPage />);
    await screen.findByRole('table', { name: 'Staff' });
    expect(
      within(rowOf('Bikash Gurung')).getByRole('button', { name: 'Change roles for Bikash Gurung' }),
    ).toBeInTheDocument();
    expect(within(rowOf('Sita')).queryByRole('button')).toBeNull();
  });

  it('tells staff without roles.manage why there is no Change roles button', async () => {
    mockApi({
      'GET /admin/auth/session': session(staff(['users.view', 'users.roles.manage', 'users.manage_staff'])),
      'GET /admin/staff': () => json(200, { data: MEMBERS }),
    });
    renderAt('/staff', <StaffPage />);
    await screen.findByRole('table', { name: 'Staff' });
    expect(screen.queryByRole('button', { name: /Change roles/ })).toBeNull();
    expect(
      screen.getByText(/also needs the permission “Roles: manage” \(roles.manage\)/),
    ).toBeInTheDocument();
  });

  it('starts from their roles; roles you cannot give are disabled, held ones can only be removed', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(staff(ROLE_PERMS)),
      'GET /admin/staff': () => json(200, { data: MEMBERS }),
      'GET /admin/roles': ROLES,
      [PUT(BIKASH)]: ok,
    });
    renderAt('/staff', <StaffPage />);
    const dialog = await openRoles('Bikash Gurung');
    expect(dialog).toHaveAccessibleDescription(/signs them out on every device/);
    const box = (name: RegExp) => within(dialog).getByRole('checkbox', { name });
    await within(dialog).findByRole('group', { name: 'Roles' });
    expect(box(/Moderator/)).toBeChecked();
    expect(box(/Auditors/)).toBeChecked();
    expect(box(/Auditors/)).toBeEnabled(); // held but not grantable: removable
    expect(box(/Administrator/)).toBeDisabled();
    expect(box(/Editors/)).not.toBeChecked();
    expect(within(dialog).getByText(/They hold roles you cannot give: Auditors/)).toBeInTheDocument();
    // Remove Auditors, add Editors; the body is the whole new set.
    await userEvent.click(box(/Auditors/));
    await userEvent.click(box(/Editors/));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save roles' }));
    expect(
      await screen.findByText(
        'Roles for Bikash Gurung saved. They were signed out and sign in again to use them.',
      ),
    ).toBeInTheDocument();
    const put = calls.find((c) => c.key === PUT(BIKASH))!;
    expect(put.body).toEqual({ roleIds: [R.editors, R.moderator] });
    expect((put.init.headers as Record<string, string>)['X-CSRF-Token']).toBe('c1');
    const after = calls.slice(calls.indexOf(put)).map((c) => c.key);
    expect(after).toEqual(
      expect.arrayContaining(['GET /admin/staff', 'GET /admin/auth/session', 'GET /admin/roles']),
    );
  });

  it('sends nothing when nothing changed', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(staff(ROLE_PERMS)),
      'GET /admin/staff': () => json(200, { data: MEMBERS }),
      'GET /admin/roles': ROLES,
    });
    renderAt('/staff', <StaffPage />);
    const dialog = await openRoles('Bikash Gurung');
    await within(dialog).findByRole('group', { name: 'Roles' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save roles' }));
    expect(await screen.findByText('Nothing changed for Bikash Gurung.')).toBeInTheDocument();
    expect(calls.some((c) => c.key.startsWith('PUT'))).toBe(false);
  });

  it('explains instead of a form when a non-administrator opens an administrator', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(staff(ROLE_PERMS)),
      'GET /admin/staff': () => json(200, { data: MEMBERS }),
      'GET /admin/roles': ROLES,
    });
    renderAt('/staff', <StaffPage />);
    const dialog = await openRoles('Boss Admin');
    expect(
      within(dialog).getByText('Only administrators can change an administrator’s roles.'),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole('checkbox')).toBeNull();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(calls.some((c) => c.key.startsWith('PUT'))).toBe(false);
  });

  it('shows the last-administrator refusal, and asks for the password once if needed', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(staff([], true)),
      'GET /admin/staff': () => json(200, { data: MEMBERS }),
      'GET /admin/roles': ROLES,
      [PUT(ADMIN_PERSON)]: [
        () => err(403, 'password_confirmation_required'),
        () => err(422, 'business_rule'),
      ],
      'POST /admin/auth/confirm-password': () => json(200, { data: { status: 'ok' } }),
    });
    renderAt('/staff', <StaffPage />);
    const dialog = await openRoles('Boss Admin');
    await within(dialog).findByRole('group', { name: 'Roles' });
    const adminBox = within(dialog).getByRole('checkbox', { name: /Administrator/ });
    expect(adminBox).toBeChecked();
    await userEvent.click(adminBox);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save roles' }));
    // Several password dialogs live on this page (status, roles); only the open one is used, and each label
    // belongs to its own field (the S1.3b-P7 fix of a shared id).
    const confirm = await screen.findByRole('dialog', { name: 'Confirm your password' });
    const field = within(confirm).getByLabelText('Your password');
    expect(document.querySelectorAll(`#${field.id}`)).toHaveLength(1);
    await userEvent.type(field, 'my passphrase');
    await userEvent.click(within(confirm).getByRole('button', { name: 'Confirm and continue' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'This is the last active administrator: they must keep the administrator role.',
    );
    expect(calls.filter((c) => c.key === PUT(ADMIN_PERSON))).toHaveLength(2);
    expect(calls.find((c) => c.key === PUT(ADMIN_PERSON))!.body).toEqual({ roleIds: [] });
  });

  it('shows a grant-rule refusal from the API', async () => {
    mockApi({
      'GET /admin/auth/session': session(staff(ROLE_PERMS)),
      'GET /admin/staff': () => json(200, { data: MEMBERS }),
      'GET /admin/roles': ROLES,
      [PUT(BIKASH)]: () => err(403, 'forbidden'),
    });
    renderAt('/staff', <StaffPage />);
    const dialog = await openRoles('Bikash Gurung');
    await within(dialog).findByRole('group', { name: 'Roles' });
    await userEvent.click(within(dialog).getByRole('checkbox', { name: /Editors/ }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save roles' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'You do not have permission to do this.',
    );
  });
});

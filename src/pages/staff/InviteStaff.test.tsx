import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { grantBlock } from '../../features/staff/api';
import type { Permission } from '../../features/nav/items';
import { err, json, mockApi, renderAt } from '../../test/render';
import { Component as StaffPage } from './StaffPage';

// S1.3b-P5: inviting staff from the staff list.
const staff = (permissions: Permission[], isAdmin = false) => ({
  id: 'f6b4ef1e-1111-4111-8111-111111111111',
  email: 's@example.test',
  name: 'Sita',
  isAdmin,
  permissions,
});
const session = (s: object) => () =>
  json(200, { data: { staff: s, mfa: 'verified', csrfToken: 'c1', expiresAt: null } });
const LIST = () => json(200, { data: [] });
const ROLE_ADMIN = '0192f0c8-aaaa-7000-8000-000000000001';
const ROLE_MOD = '0192f0c8-aaaa-7000-8000-000000000002';
const ROLE_AUDIT = '0192f0c8-aaaa-7000-8000-000000000003';
const ROLES = () =>
  json(200, {
    data: [
      {
        id: ROLE_ADMIN,
        slug: 'admin',
        name: 'Administrator',
        isSystem: true,
        permissions: ['users.view'],
        staffCount: 1,
      },
      {
        id: ROLE_MOD,
        slug: 'moderator',
        name: 'Moderator',
        isSystem: true,
        permissions: ['users.view'],
        staffCount: 0,
      },
      {
        id: ROLE_AUDIT,
        slug: 'auditors',
        name: 'Auditors',
        isSystem: false,
        permissions: ['audit.view'],
        staffCount: 0,
      },
    ],
  });
const ok = () => json(201, { data: { status: 'ok' } });
const INVITE = 'POST /admin/staff/invitations';
const MANAGER: Permission[] = ['users.view', 'users.invite', 'roles.manage'];

async function openInvite() {
  await userEvent.click(await screen.findByRole('button', { name: 'Invite staff' }));
  return screen.getByRole('dialog', { name: 'Invite a staff member' });
}

describe('invite staff (S1.3b-P5)', () => {
  it('explains which roles cannot be granted, mirroring the API rule', () => {
    const me = { isAdmin: false, permissions: ['users.view'] };
    expect(grantBlock(me, { slug: 'admin', permissions: [] })).toBe('only administrators can give it');
    expect(grantBlock(me, { slug: 'moderator', permissions: ['users.view'] })).toBeNull();
    expect(grantBlock(me, { slug: 'auditors', permissions: ['audit.view'] })).toBe(
      'has permissions you do not hold',
    );
    expect(grantBlock({ isAdmin: true, permissions: [] }, { slug: 'admin', permissions: [] })).toBeNull();
  });

  it('shows the button only with users.invite', async () => {
    mockApi({ 'GET /admin/auth/session': session(staff(['users.view'])), 'GET /admin/staff': LIST });
    renderAt('/staff', <StaffPage />);
    await screen.findByText('No staff accounts');
    expect(screen.queryByRole('button', { name: 'Invite staff' })).toBeNull();
  });

  it('validates, then invites with the chosen roles; roles you cannot grant are disabled with the reason', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(staff(MANAGER)),
      'GET /admin/staff': LIST,
      'GET /admin/roles': ROLES,
      [INVITE]: ok,
    });
    renderAt('/staff', <StaffPage />);
    const dialog = await openInvite();
    expect(dialog).toHaveAccessibleDescription(/single-use link that works for 72 hours/);
    const roles = await within(dialog).findByRole('group', { name: 'Roles' });
    expect(within(roles).getByRole('checkbox', { name: /Administrator/ })).toBeDisabled();
    expect(within(roles).getByText(/admin · only administrators can give it/)).toBeInTheDocument();
    expect(within(roles).getByRole('checkbox', { name: /Auditors/ })).toBeDisabled();
    expect(within(roles).getByText(/auditors · has permissions you do not hold/)).toBeInTheDocument();
    expect(within(roles).getByRole('checkbox', { name: /Moderator/ })).toBeEnabled();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Send invitation' }));
    expect(within(dialog).getByRole('link', { name: 'Enter an email address.' })).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Enter their name.' })).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('Email address'), 'not-an-email');
    await userEvent.type(within(dialog).getByLabelText('Their name'), 'A');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send invitation' }));
    expect(within(dialog).getByRole('link', { name: 'Enter a valid email address.' })).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Use 2 to 80 characters.' })).toBeInTheDocument();
    expect(calls.some((c) => c.key === INVITE)).toBe(false);

    await userEvent.clear(within(dialog).getByLabelText('Email address'));
    await userEvent.type(within(dialog).getByLabelText('Email address'), ' Asha@Example.test ');
    await userEvent.clear(within(dialog).getByLabelText('Their name'));
    await userEvent.type(within(dialog).getByLabelText('Their name'), 'Asha Rai');
    await userEvent.click(within(roles).getByRole('checkbox', { name: /Moderator/ }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send invitation' }));
    expect(
      await screen.findByText('Invitation sent to asha@example.test. The link works for 72 hours.'),
    ).toBeInTheDocument();
    const post = calls.find((c) => c.key === INVITE)!;
    expect(post.body).toEqual({ email: 'Asha@Example.test', name: 'Asha Rai', roleIds: [ROLE_MOD] });
    expect((post.init.headers as Record<string, string>)['X-CSRF-Token']).toBe('c1');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('asks for the password once when the API needs a recent confirmation, then sends again', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(staff(MANAGER)),
      'GET /admin/staff': LIST,
      'GET /admin/roles': ROLES,
      [INVITE]: [() => err(403, 'password_confirmation_required'), ok],
      'POST /admin/auth/confirm-password': () => json(200, { data: { status: 'ok' } }),
    });
    renderAt('/staff', <StaffPage />);
    const dialog = await openInvite();
    await userEvent.type(within(dialog).getByLabelText('Email address'), 'asha@example.test');
    await userEvent.type(within(dialog).getByLabelText('Their name'), 'Asha Rai');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send invitation' }));
    await userEvent.type(await screen.findByLabelText('Your password'), 'my passphrase');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm and continue' }));
    expect(await screen.findByText(/Invitation sent to asha@example.test/)).toBeInTheDocument();
    expect(calls.filter((c) => c.key === INVITE)).toHaveLength(2);
  });

  it('shows an existing staff email on the field and keeps the dialog open', async () => {
    mockApi({
      'GET /admin/auth/session': session(staff(MANAGER)),
      'GET /admin/staff': LIST,
      'GET /admin/roles': ROLES,
      [INVITE]: () => err(409, 'conflict'),
    });
    renderAt('/staff', <StaffPage />);
    const dialog = await openInvite();
    await userEvent.type(within(dialog).getByLabelText('Email address'), 's@example.test');
    await userEvent.type(within(dialog).getByLabelText('Their name'), 'Sita Again');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send invitation' }));
    expect(
      await within(dialog).findByRole('link', {
        name: 'A staff account with this email address already exists.',
      }),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Email address')).toHaveAttribute('aria-invalid', 'true');
  });

  it('invites without roles, and asks for no role list, without roles.manage', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(staff(['users.view', 'users.invite'])),
      'GET /admin/staff': LIST,
      [INVITE]: ok,
    });
    renderAt('/staff', <StaffPage />);
    const dialog = await openInvite();
    expect(within(dialog).queryByRole('group', { name: 'Roles' })).toBeNull();
    expect(
      within(dialog).getByText(/needs the permission “Roles: manage” \(roles.manage\)/),
    ).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('Email address'), 'asha@example.test');
    await userEvent.type(within(dialog).getByLabelText('Their name'), 'Asha Rai');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send invitation' }));
    await screen.findByText(/Invitation sent/);
    expect(calls.find((c) => c.key === INVITE)!.body).toEqual({
      email: 'asha@example.test',
      name: 'Asha Rai',
      roleIds: [],
    });
    expect(calls.some((c) => c.key === 'GET /admin/roles')).toBe(false);
  });

  it('shows a refusal of the grant rule and clears the form when cancelled', async () => {
    mockApi({
      'GET /admin/auth/session': session(staff(MANAGER)),
      'GET /admin/staff': LIST,
      'GET /admin/roles': ROLES,
      [INVITE]: () => err(403, 'forbidden'),
    });
    renderAt('/staff', <StaffPage />);
    let dialog = await openInvite();
    await userEvent.type(within(dialog).getByLabelText('Email address'), 'asha@example.test');
    await userEvent.type(within(dialog).getByLabelText('Their name'), 'Asha Rai');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send invitation' }));
    expect(await within(dialog).findByText('You do not have permission to do this.')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    dialog = await openInvite();
    expect(within(dialog).getByLabelText('Email address')).toHaveValue('');
    expect(within(dialog).queryByText('You do not have permission to do this.')).toBeNull();
  });
});

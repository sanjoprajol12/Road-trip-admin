import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { moreChoices } from '../../features/staff/api';
import type { Permission } from '../../features/nav/items';
import { err, json, mockApi, renderAt } from '../../test/render';
import { Component as StaffPage } from './StaffPage';

// S1.3b-P8: sign out everywhere, password reset link, two-step verification reset.
const ME = 'f6b4ef1e-1111-4111-8111-111111111111';
const BIKASH = '0192f0c8-9999-7000-8000-000000000001';
const RAM = '0192f0c8-9999-7000-8000-000000000002';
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
  roles: ['moderator'],
  createdAt: '2026-11-29T20:00:00.000Z',
  ...over,
});
const MEMBERS = [
  member({}),
  member({ id: ME, email: 's@example.test', name: 'Sita', roles: ['manager'] }),
  member({ id: RAM, email: 'ram@example.test', name: 'Ram Thapa', status: 'suspended', roles: [] }),
];
const list = () => json(200, { data: MEMBERS });
const ALL: Permission[] = [
  'users.view',
  'users.sessions.revoke',
  'users.password_reset',
  'users.manage_staff',
];
const rowOf = (name: string) => screen.getByRole('rowheader', { name: new RegExp(name) }).closest('tr')!;
const ok =
  (status = 200) =>
  () =>
    json(status, { data: { status: 'ok' } });

describe('other staff actions (S1.3b-P8)', () => {
  it('offers each action only with its permission, the reset link only for active accounts, never yourself', () => {
    const me = (permissions: string[]) => ({ id: ME, isAdmin: false, permissions });
    expect(moreChoices(me(ALL), { id: BIKASH, status: 'active' })).toEqual([
      'signOut',
      'resetLink',
      'mfaReset',
    ]);
    expect(moreChoices(me(ALL), { id: RAM, status: 'suspended' })).toEqual(['signOut', 'mfaReset']);
    expect(moreChoices(me(ALL), { id: ME, status: 'active' })).toEqual([]);
    expect(moreChoices(me(['users.sessions.revoke']), { id: BIKASH, status: 'active' })).toEqual(['signOut']);
    // A reset link needs users.manage_staff as well (the API's rule).
    expect(moreChoices(me(['users.password_reset']), { id: BIKASH, status: 'active' })).toEqual([]);
  });

  it('shows the buttons per row and none on your own row', async () => {
    mockApi({ 'GET /admin/auth/session': session(staff(ALL)), 'GET /admin/staff': list });
    renderAt('/staff', <StaffPage />);
    await screen.findByRole('table', { name: 'Staff' });
    const bikash = rowOf('Bikash Gurung');
    for (const label of ['Sign out everywhere', 'Send password reset link', 'Reset two-step verification'])
      expect(within(bikash).getByRole('button', { name: `${label}: Bikash Gurung` })).toBeInTheDocument();
    expect(within(rowOf('Ram Thapa')).queryByRole('button', { name: /Send password reset link/ })).toBeNull();
    expect(within(rowOf('Sita')).queryByRole('button')).toBeNull();
  });

  it('signs a staff member out everywhere after a confirmation', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(staff(ALL)),
      'GET /admin/staff': list,
      [`POST /admin/staff/${BIKASH}/sessions/revoke`]: ok(),
    });
    renderAt('/staff', <StaffPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out everywhere: Bikash Gurung' }));
    const dialog = screen.getByRole('dialog', { name: 'Sign Bikash Gurung out everywhere?' });
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Sign out everywhere' }));
    expect(await screen.findByText('Bikash Gurung was signed out everywhere.')).toBeInTheDocument();
    const post = calls.find((c) => c.key.endsWith('/sessions/revoke'))!;
    expect(post.body).toBeUndefined();
    expect((post.init.headers as Record<string, string>)['X-CSRF-Token']).toBe('c1');
  });

  it('sends a password reset link, saying the sender never sees the password', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(staff(ALL)),
      'GET /admin/staff': list,
      [`POST /admin/staff/${BIKASH}/password-reset`]: ok(202),
    });
    renderAt('/staff', <StaffPage />);
    await userEvent.click(
      await screen.findByRole('button', { name: 'Send password reset link: Bikash Gurung' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Send Bikash Gurung a password reset link?' });
    expect(dialog).toHaveAccessibleDescription(/You never see or set the password/);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send the link' }));
    expect(await screen.findByText('A password reset link was sent to Bikash Gurung.')).toBeInTheDocument();
    expect(calls.filter((c) => c.key.endsWith('/password-reset'))).toHaveLength(1);
  });

  it('explains a reset link refused for an account that is not active', async () => {
    mockApi({
      'GET /admin/auth/session': session(staff(ALL)),
      'GET /admin/staff': list,
      [`POST /admin/staff/${BIKASH}/password-reset`]: () => err(422, 'business_rule'),
    });
    renderAt('/staff', <StaffPage />);
    await userEvent.click(
      await screen.findByRole('button', { name: 'Send password reset link: Bikash Gurung' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Send the link' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This account is not active. Reactivate it first',
    );
  });

  it('resets two-step verification after the consequence and a recent password, then refreshes the list', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(staff(ALL)),
      'GET /admin/staff': [
        list,
        () => json(200, { data: [member({ mfaEnrolled: false }), ...MEMBERS.slice(1)] }),
      ],
      [`POST /admin/staff/${BIKASH}/mfa/reset`]: [() => err(403, 'password_confirmation_required'), ok()],
      'POST /admin/auth/confirm-password': ok(),
    });
    renderAt('/staff', <StaffPage />);
    await userEvent.click(
      await screen.findByRole('button', { name: 'Reset two-step verification: Bikash Gurung' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Reset two-step verification for Bikash Gurung?' });
    expect(dialog).toHaveAccessibleDescription(/recovery codes stop working at once/);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reset two-step verification' }));
    const confirm = await screen.findByRole('dialog', { name: 'Confirm your password' });
    await userEvent.type(within(confirm).getByLabelText('Your password'), 'my passphrase');
    await userEvent.click(within(confirm).getByRole('button', { name: 'Confirm and continue' }));
    expect(await screen.findByText(/Two-step verification for Bikash Gurung was reset/)).toBeInTheDocument();
    expect(calls.filter((c) => c.key.endsWith('/mfa/reset'))).toHaveLength(2);
    expect(await within(rowOf('Bikash Gurung')).findByText('Not set up')).toBeInTheDocument();
  });

  it('shows only sign-out to staff with users.sessions.revoke alone', async () => {
    mockApi({
      'GET /admin/auth/session': session(staff(['users.view', 'users.sessions.revoke'])),
      'GET /admin/staff': list,
    });
    renderAt('/staff', <StaffPage />);
    await screen.findByRole('table', { name: 'Staff' });
    expect(
      within(rowOf('Bikash Gurung'))
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Sign out everywhere']);
  });
});

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { statusChoices } from '../../features/staff/api';
import type { Permission } from '../../features/nav/items';
import { err, json, mockApi, renderAt } from '../../test/render';
import { Component as StaffPage } from './StaffPage';

// S1.3b-P6: staff status changes from the staff list.
const ME = 'f6b4ef1e-1111-4111-8111-111111111111';
const ACTIVE = '0192f0c8-9999-7000-8000-000000000001';
const SUSPENDED = '0192f0c8-9999-7000-8000-000000000002';
const GONE = '0192f0c8-9999-7000-8000-000000000003';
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
  id: ACTIVE,
  email: 'bikash@example.test',
  name: 'Bikash Gurung',
  status: 'active',
  mfaEnrolled: true,
  roles: ['admin'],
  createdAt: '2026-11-29T20:00:00.000Z',
  ...over,
});
const MEMBERS = [
  member({}),
  member({ id: ME, email: 's@example.test', name: 'Sita', roles: ['manager'] }),
  member({ id: SUSPENDED, email: 'ram@example.test', name: 'Ram Thapa', status: 'suspended', roles: [] }),
  member({ id: GONE, email: 'old@example.test', name: 'Old Hand', status: 'deactivated', roles: [] }),
];
const list =
  (data: object[] = MEMBERS) =>
  () =>
    json(200, { data });
const MANAGER: Permission[] = ['users.view', 'users.manage_staff', 'users.suspend', 'users.activate'];
const rowOf = (name: string) => screen.getByRole('rowheader', { name: new RegExp(name) }).closest('tr')!;
const ok = () => json(200, { data: { status: 'ok' } });
const PATCH = (id: string) => `PATCH /admin/staff/${id}/status`;

describe('staff status (S1.3b-P6)', () => {
  it('offers only the changes the person may make, and never on their own account', () => {
    const me = { id: ME, isAdmin: false, permissions: MANAGER };
    expect(statusChoices(me, { id: ACTIVE, status: 'active' })).toEqual(['suspended', 'deactivated']);
    expect(statusChoices(me, { id: SUSPENDED, status: 'suspended' })).toEqual(['active', 'deactivated']);
    expect(statusChoices(me, { id: GONE, status: 'deactivated' })).toEqual(['active']);
    expect(statusChoices(me, { id: ME, status: 'active' })).toEqual([]);
    const noManage = { ...me, permissions: ['users.view', 'users.suspend', 'users.activate'] };
    expect(statusChoices(noManage, { id: ACTIVE, status: 'active' })).toEqual([]);
    const suspendOnly = { ...me, permissions: ['users.view', 'users.manage_staff', 'users.suspend'] };
    expect(statusChoices(suspendOnly, { id: SUSPENDED, status: 'suspended' })).toEqual(['deactivated']);
  });

  it('shows the actions per row; your own row says why it has none', async () => {
    mockApi({ 'GET /admin/auth/session': session(staff(MANAGER)), 'GET /admin/staff': list() });
    renderAt('/staff', <StaffPage />);
    await screen.findByRole('table', { name: 'Staff' });
    const bikash = rowOf('Bikash Gurung');
    expect(within(bikash).getByRole('button', { name: 'Suspend Bikash Gurung' })).toBeInTheDocument();
    expect(within(bikash).getByRole('button', { name: 'Deactivate Bikash Gurung' })).toBeInTheDocument();
    expect(within(bikash).queryByRole('button', { name: /Reactivate/ })).toBeNull();
    expect(
      within(rowOf('Ram Thapa')).getByRole('button', { name: 'Reactivate Ram Thapa' }),
    ).toBeInTheDocument();
    // Status buttons only (S1.3b-P8 added other actions to the same column).
    expect(
      within(rowOf('Old Hand'))
        .getAllByRole('button')
        .map((b) => b.textContent)
        .filter((text) => /^(Suspend|Deactivate|Reactivate)$/.test(text ?? '')),
    ).toEqual(['Reactivate']);
    const me = rowOf('Sita');
    expect(within(me).queryByRole('button')).toBeNull();
    expect(me).toHaveTextContent('You cannot change your own account here.');
  });

  it('has no Actions column without users.manage_staff', async () => {
    mockApi({
      'GET /admin/auth/session': session(staff(['users.view', 'users.suspend', 'users.activate'])),
      'GET /admin/staff': list(),
    });
    renderAt('/staff', <StaffPage />);
    await screen.findByRole('table', { name: 'Staff' });
    expect(screen.queryByRole('columnheader', { name: 'Actions' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Suspend/ })).toBeNull();
  });

  it('suspends with a required reason, names the consequence, then refreshes and announces', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(staff(MANAGER)),
      'GET /admin/staff': [list(), list([member({ status: 'suspended' }), ...MEMBERS.slice(1)])],
      [PATCH(ACTIVE)]: ok,
    });
    renderAt('/staff', <StaffPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Suspend Bikash Gurung' }));
    const dialog = screen.getByRole('dialog', { name: 'Suspend Bikash Gurung?' });
    expect(dialog).toHaveAccessibleDescription(/signed out on every device at once/);
    // As in browsers: the first control, the required reason, has focus; the destructive button does not.
    expect(within(dialog).getByLabelText('Reason')).toHaveFocus();
    expect(within(dialog).getByRole('button', { name: 'Suspend staff member' })).not.toHaveFocus();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Suspend staff member' }));
    expect(within(dialog).getByText('Enter a reason.')).toBeInTheDocument();
    expect(calls.some((c) => c.key === PATCH(ACTIVE))).toBe(false);
    await userEvent.type(within(dialog).getByLabelText('Reason'), ' On leave until March ');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Suspend staff member' }));
    expect(
      await screen.findByText('Bikash Gurung was suspended and signed out everywhere.'),
    ).toBeInTheDocument();
    const patch = calls.find((c) => c.key === PATCH(ACTIVE))!;
    expect(patch.body).toEqual({ status: 'suspended', reason: 'On leave until March' });
    expect((patch.init.headers as Record<string, string>)['X-CSRF-Token']).toBe('c1');
    const after = calls.slice(calls.indexOf(patch)).map((c) => c.key);
    expect(after).toEqual(expect.arrayContaining(['GET /admin/staff', 'GET /admin/auth/session']));
    expect(await within(rowOf('Bikash Gurung')).findByText('Suspended')).toBeInTheDocument();
  });

  it('deactivates and reactivates with their own consequence text', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(staff(MANAGER)),
      'GET /admin/staff': list(),
      [PATCH(ACTIVE)]: ok,
      [PATCH(SUSPENDED)]: ok,
    });
    renderAt('/staff', <StaffPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Deactivate Bikash Gurung' }));
    let dialog = screen.getByRole('dialog', { name: 'Deactivate Bikash Gurung?' });
    expect(dialog).toHaveAccessibleDescription(/someone who has left/);
    await userEvent.type(within(dialog).getByLabelText('Reason'), 'Left the company');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Deactivate staff member' }));
    await screen.findByText('Bikash Gurung was deactivated and signed out everywhere.');
    await userEvent.click(screen.getByRole('button', { name: 'Reactivate Ram Thapa' }));
    dialog = screen.getByRole('dialog', { name: 'Reactivate Ram Thapa?' });
    expect(dialog).toHaveAccessibleDescription(/sign in again/);
    await userEvent.type(within(dialog).getByLabelText('Reason'), 'Back from leave');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reactivate staff member' }));
    await screen.findByText('Ram Thapa was reactivated.');
    expect(calls.find((c) => c.key === PATCH(ACTIVE))!.body).toEqual({
      status: 'deactivated',
      reason: 'Left the company',
    });
    expect(calls.find((c) => c.key === PATCH(SUSPENDED))!.body).toEqual({
      status: 'active',
      reason: 'Back from leave',
    });
  });

  it('shows the last-administrator refusal in the dialog (F4) and changes nothing on screen', async () => {
    mockApi({
      'GET /admin/auth/session': session(staff(MANAGER)),
      'GET /admin/staff': list(),
      [PATCH(ACTIVE)]: () => err(422, 'business_rule'),
    });
    renderAt('/staff', <StaffPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Suspend Bikash Gurung' }));
    await userEvent.type(screen.getByLabelText('Reason'), 'Trying the last admin');
    await userEvent.click(screen.getByRole('button', { name: 'Suspend staff member' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This is the last active administrator, who must stay active. Make someone else an administrator first.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(rowOf('Bikash Gurung')).toHaveTextContent('Active');
    expect(screen.getByRole('status')).toHaveTextContent('');
  });

  it('asks for the password once when the API needs a recent confirmation', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(staff(MANAGER)),
      'GET /admin/staff': list(),
      [PATCH(ACTIVE)]: [() => err(403, 'password_confirmation_required'), ok],
      'POST /admin/auth/confirm-password': () => json(200, { data: { status: 'ok' } }),
    });
    renderAt('/staff', <StaffPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Suspend Bikash Gurung' }));
    await userEvent.type(screen.getByLabelText('Reason'), 'On leave');
    await userEvent.click(screen.getByRole('button', { name: 'Suspend staff member' }));
    // Several password dialogs live on this page; use the open one.
    const confirm = await screen.findByRole('dialog', { name: 'Confirm your password' });
    await userEvent.type(within(confirm).getByLabelText('Your password'), 'my passphrase');
    await userEvent.click(within(confirm).getByRole('button', { name: 'Confirm and continue' }));
    await screen.findByText('Bikash Gurung was suspended and signed out everywhere.');
    expect(calls.filter((c) => c.key === PATCH(ACTIVE))).toHaveLength(2);
  });
});

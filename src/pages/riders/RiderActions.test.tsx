import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { Permission } from '../../features/nav/items';
import { err, json, mockApi, renderAt } from '../../test/render';
import { Component as RidersPage } from './RidersPage';

// S1.3b-P3: rider actions on the riders list.
const staff = (permissions: Permission[], isAdmin = false) => ({
  id: 'f6b4ef1e-1111-4111-8111-111111111111',
  email: 's@example.test',
  name: 'Sita',
  isAdmin,
  permissions,
});
const session = (s: object) => () =>
  json(200, { data: { staff: s, mfa: 'verified', csrfToken: 'c1', expiresAt: null } });
const ACTIVE = '0192f0c8-3333-7000-8000-00000000000c';
const SUSPENDED = '0192f0c8-4444-7000-8000-00000000000d';
const DEACTIVATED = '0192f0c8-6666-7000-8000-00000000000e';
const rider = (over: object) => ({
  id: ACTIVE,
  displayName: 'Pema Sherpa',
  username: 'pema_rides',
  emailVerified: true,
  status: 'active',
  statusReason: null,
  createdAt: '2026-11-29T20:00:00.000Z',
  ...over,
});
const RIDERS = [
  rider({}),
  rider({ id: SUSPENDED, displayName: 'Ram Thapa', status: 'suspended', statusReason: 'Spam posts' }),
  rider({ id: DEACTIVATED, displayName: 'Old Account', status: 'deactivated' }),
];
const list =
  (data: object[] = RIDERS) =>
  () =>
    json(200, { data, meta: { page: 1, perPage: 20, total: data.length } });
const LIST = 'GET /admin/riders?page=1&perPage=20';
const ok = () => json(200, { data: { status: 'ok' } });
const rowOf = (name: string) => screen.getByRole('rowheader', { name: new RegExp(name) }).closest('tr')!;
const ALL: Permission[] = ['users.view', 'users.suspend', 'users.activate', 'users.sessions.revoke'];

describe('rider actions (S1.3b-P3)', () => {
  it('shows each action only with its permission and for the right status', async () => {
    mockApi({ 'GET /admin/auth/session': session(staff(ALL)), [LIST]: list() });
    renderAt('/riders', <RidersPage />);
    await screen.findByRole('table', { name: 'Riders' });
    expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeInTheDocument();
    const active = rowOf('Pema Sherpa');
    expect(within(active).getByRole('button', { name: 'Suspend Pema Sherpa' })).toBeInTheDocument();
    expect(within(active).queryByRole('button', { name: /Reinstate/ })).toBeNull();
    expect(
      within(active).getByRole('button', { name: 'Sign out everywhere: Pema Sherpa' }),
    ).toBeInTheDocument();
    const suspended = rowOf('Ram Thapa');
    expect(within(suspended).getByRole('button', { name: 'Reinstate Ram Thapa' })).toBeInTheDocument();
    expect(within(suspended).queryByRole('button', { name: /^Suspend/ })).toBeNull();
    const old = rowOf('Old Account');
    expect(within(old).queryByRole('button')).toBeNull();
    expect(old).toHaveTextContent('Deactivated accounts are not changed here.');
  });

  it('gives a moderator (users.suspend only) Suspend and nothing else', async () => {
    mockApi({ 'GET /admin/auth/session': session(staff(['users.view', 'users.suspend'])), [LIST]: list() });
    renderAt('/riders', <RidersPage />);
    await screen.findByRole('table', { name: 'Riders' });
    expect(
      within(rowOf('Pema Sherpa')).getByRole('button', { name: 'Suspend Pema Sherpa' }),
    ).toBeInTheDocument();
    expect(within(rowOf('Ram Thapa')).queryByRole('button')).toBeNull();
    expect(screen.queryByRole('button', { name: /out everywhere/ })).toBeNull();
  });

  it('suspends after a confirmation that names the rider and asks for a reason', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(staff(ALL)),
      [LIST]: [
        list(),
        list([rider({ status: 'suspended', statusReason: 'Repeated spam' }), ...RIDERS.slice(1)]),
      ],
      [`POST /admin/riders/${ACTIVE}/suspend`]: ok,
    });
    renderAt('/riders', <RidersPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Suspend Pema Sherpa' }));
    const dialog = screen.getByRole('dialog', { name: 'Suspend Pema Sherpa?' });
    expect(dialog).toHaveAccessibleDescription(/signed out on every device at once/);
    // As in browsers: the first control, the required reason, has focus; the destructive button does not.
    expect(within(dialog).getByLabelText('Reason')).toHaveFocus();
    expect(within(dialog).getByRole('button', { name: 'Suspend rider' })).not.toHaveFocus();
    // The reason is required (3 to 500 characters), checked before any request.
    await userEvent.click(within(dialog).getByRole('button', { name: 'Suspend rider' }));
    expect(within(dialog).getByText('Enter a reason.')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Reason')).toHaveFocus();
    await userEvent.type(within(dialog).getByLabelText('Reason'), 'ab');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Suspend rider' }));
    expect(within(dialog).getByText('Use 3 to 500 characters.')).toBeInTheDocument();
    expect(calls.some((c) => c.key.includes('/suspend'))).toBe(false);
    await userEvent.clear(within(dialog).getByLabelText('Reason'));
    await userEvent.type(within(dialog).getByLabelText('Reason'), '  Repeated spam  ');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Suspend rider' }));
    expect(
      await screen.findByText('Pema Sherpa was suspended and signed out everywhere.'),
    ).toBeInTheDocument();
    const post = calls.find((c) => c.key === `POST /admin/riders/${ACTIVE}/suspend`)!;
    expect(post.body).toEqual({ reason: 'Repeated spam' });
    expect((post.init.headers as Record<string, string>)['X-CSRF-Token']).toBe('c1');
    // The list and the session are read again after the change.
    const after = calls.slice(calls.indexOf(post)).map((c) => c.key);
    expect(after).toEqual(expect.arrayContaining([LIST, 'GET /admin/auth/session']));
    expect(await screen.findByText('Reason: Repeated spam')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('reinstates with a reason', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(staff(ALL)),
      [LIST]: list(),
      [`POST /admin/riders/${SUSPENDED}/reinstate`]: ok,
    });
    renderAt('/riders', <RidersPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Reinstate Ram Thapa' }));
    const dialog = screen.getByRole('dialog', { name: 'Reinstate Ram Thapa?' });
    await userEvent.type(within(dialog).getByLabelText('Reason'), 'Appeal accepted');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reinstate rider' }));
    expect(await screen.findByText('Ram Thapa was reinstated.')).toBeInTheDocument();
    expect(calls.find((c) => c.key.endsWith('/reinstate'))!.body).toEqual({ reason: 'Appeal accepted' });
  });

  it('signs a rider out everywhere without a reason', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(staff(ALL)),
      [LIST]: list(),
      [`POST /admin/riders/${ACTIVE}/sessions/revoke`]: ok,
    });
    renderAt('/riders', <RidersPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out everywhere: Pema Sherpa' }));
    const dialog = screen.getByRole('dialog', { name: 'Sign Pema Sherpa out everywhere?' });
    expect(within(dialog).queryByLabelText('Reason')).toBeNull();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Sign out everywhere' }));
    expect(await screen.findByText('Pema Sherpa was signed out everywhere.')).toBeInTheDocument();
    expect(calls.find((c) => c.key.endsWith('/sessions/revoke'))!.body).toBeUndefined();
  });

  it('keeps the dialog open with the reason when the status changed elsewhere, and refreshes the list', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(staff(ALL)),
      [LIST]: [
        list(),
        list([rider({ status: 'suspended', statusReason: 'By someone else' }), ...RIDERS.slice(1)]),
      ],
      [`POST /admin/riders/${ACTIVE}/suspend`]: () => err(409, 'invalid_transition'),
    });
    renderAt('/riders', <RidersPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Suspend Pema Sherpa' }));
    await userEvent.type(screen.getByLabelText('Reason'), 'Repeated spam');
    await userEvent.click(screen.getByRole('button', { name: 'Suspend rider' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/changed by someone else/);
    expect(calls.filter((c) => c.key === LIST)).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: 'Keep active' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Reason: By someone else')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('');
  });

  it('maps a reason refused by the API onto the reason field', async () => {
    mockApi({
      'GET /admin/auth/session': session(staff(ALL)),
      [LIST]: list(),
      [`POST /admin/riders/${ACTIVE}/suspend`]: () =>
        err(400, 'validation_failed', { fields: { reason: ['Too short.'] } }),
    });
    renderAt('/riders', <RidersPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Suspend Pema Sherpa' }));
    await userEvent.type(screen.getByLabelText('Reason'), 'abc');
    await userEvent.click(screen.getByRole('button', { name: 'Suspend rider' }));
    expect(await screen.findByText('Too short.')).toBeInTheDocument();
    expect(screen.getByLabelText('Reason')).toHaveAttribute('aria-invalid', 'true');
  });

  it('clears what was typed when the dialog is cancelled', async () => {
    mockApi({ 'GET /admin/auth/session': session(staff(ALL)), [LIST]: list() });
    renderAt('/riders', <RidersPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Suspend Pema Sherpa' }));
    await userEvent.type(screen.getByLabelText('Reason'), 'Typed then cancelled');
    await userEvent.click(screen.getByRole('button', { name: 'Keep active' }));
    await userEvent.click(screen.getByRole('button', { name: 'Suspend Pema Sherpa' }));
    expect(screen.getByLabelText('Reason')).toHaveValue('');
  });
});

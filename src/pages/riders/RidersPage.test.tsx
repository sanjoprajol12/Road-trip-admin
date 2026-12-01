import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { nepalDate, ridersQueryFrom, ridersSearch } from '../../features/riders/api';
import type { Permission } from '../../features/nav/items';
import { err, json, mockApi, renderAt } from '../../test/render';
import { Component as RidersPage } from './RidersPage';

const staff = (permissions: Permission[] = ['users.view'], isAdmin = false) => ({
  id: 'f6b4ef1e-1111-4111-8111-111111111111',
  email: 's@example.test',
  name: 'Sita',
  isAdmin,
  permissions,
});
const session =
  (s = staff()) =>
  () =>
    json(200, { data: { staff: s, mfa: 'verified', csrfToken: 'c1', expiresAt: null } });
const rider = (over: object = {}) => ({
  id: '0192f0c8-3333-7000-8000-00000000000c',
  displayName: 'Pema Sherpa',
  username: 'pema_rides',
  emailVerified: true,
  status: 'active',
  statusReason: null,
  createdAt: '2026-11-29T20:00:00.000Z',
  ...over,
});
const page =
  (data: object[], meta = { page: 1, perPage: 20, total: data.length }) =>
  () =>
    json(200, { data, meta });
const key = (q: string) => `GET /admin/riders?${q}`;
const rowOf = (name: string) => screen.getByRole('rowheader', { name: new RegExp(name) }).closest('tr')!;

describe('riders helpers (S1.3b-P2)', () => {
  it('reads the URL: bad pages become 1 and unknown statuses are ignored', () => {
    expect(ridersQueryFrom(new URLSearchParams('page=-2&status=banned'))).toEqual({ page: 1 });
    expect(ridersQueryFrom(new URLSearchParams('page=2&status=suspended'))).toEqual({
      page: 2,
      status: 'suspended',
    });
    expect(ridersSearch({ page: 1 })).toBe('');
    expect(ridersSearch({ page: 3, status: 'active' })).toBe('?status=active&page=3');
  });

  it('shows joined dates in Nepal time (the date can differ from UTC)', () => {
    expect(nepalDate('2026-11-29T20:00:00.000Z')).toBe('30 Nov 2026');
  });
});

describe('RidersPage (S1.3b-P2)', () => {
  it('lists riders with username, email confirmation, status and Nepal join date; no email column without users.emails.view', async () => {
    mockApi({
      'GET /admin/auth/session': session(),
      [key('page=1&perPage=20')]: page([
        rider(),
        rider({
          id: '0192f0c8-4444-7000-8000-00000000000d',
          displayName: 'Ram Thapa',
          username: null,
          emailVerified: false,
          status: 'suspended',
          statusReason: 'Spam posts',
        }),
      ]),
    });
    renderAt('/riders', <RidersPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Riders' })).toBeInTheDocument();
    await screen.findByRole('table', { name: 'Riders' });
    const pema = rowOf('Pema Sherpa');
    expect(pema).toHaveTextContent('@pema_rides');
    expect(pema).toHaveTextContent('Yes');
    expect(pema).toHaveTextContent('Active');
    const joined = within(pema).getByText('30 Nov 2026');
    expect(joined.tagName).toBe('TIME');
    const ram = rowOf('Ram Thapa');
    expect(ram).toHaveTextContent('No username');
    expect(ram).toHaveTextContent('Suspended');
    expect(ram).toHaveTextContent('Reason: Spam posts');
    expect(screen.queryByRole('columnheader', { name: 'Email' })).toBeNull();
    expect(
      screen.getByText(/shown only to staff with the permission “Users: see email addresses”/),
    ).toBeInTheDocument();
    expect(screen.getByText('1–2 of 2')).toBeInTheDocument();
  });

  it('shows the email column to staff holding users.emails.view', async () => {
    mockApi({
      'GET /admin/auth/session': session(staff(['users.view', 'users.emails.view'])),
      [key('page=1&perPage=20')]: page([rider({ email: 'pema@example.test' })]),
    });
    renderAt('/riders', <RidersPage />);
    await screen.findByRole('table', { name: 'Riders' });
    expect(screen.getByRole('columnheader', { name: 'Email' })).toBeInTheDocument();
    expect(rowOf('Pema Sherpa')).toHaveTextContent('pema@example.test');
    expect(screen.queryByText(/shown only to staff/)).toBeNull();
  });

  it('filters by status through the URL from page 1, and pages with links that keep the filter', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(),
      [key('page=2&perPage=20')]: page([rider()], { page: 2, perPage: 20, total: 45 }),
      [key('page=1&perPage=20&status=suspended')]: page(
        Array.from({ length: 20 }, (_, i) =>
          rider({
            id: `0192f0c8-5555-7000-8000-0000000000${10 + i}`,
            displayName: `Rider ${i}`,
            status: 'suspended',
          }),
        ),
        { page: 1, perPage: 20, total: 30 },
      ),
    });
    const { router } = renderAt('/riders', <RidersPage />, ['/riders?page=2']);
    expect(await screen.findByText('21–40 of 45')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'suspended');
    await userEvent.click(screen.getByRole('button', { name: 'Show' }));
    expect(await screen.findByText('1–20 of 30')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?status=suspended');
    expect(calls.map((c) => c.key)).toContain(key('page=1&perPage=20&status=suspended'));
    expect(screen.getByLabelText('Status')).toHaveValue('suspended');
    expect(screen.getByRole('link', { name: /Next/ })).toHaveAttribute(
      'href',
      '/riders?status=suspended&page=2',
    );
  });

  it('says when no rider has the chosen status, with Clear filter', async () => {
    mockApi({
      'GET /admin/auth/session': session(),
      [key('page=1&perPage=20&status=deactivated')]: page([]),
      [key('page=1&perPage=20')]: page([rider()]),
    });
    const { router } = renderAt('/riders', <RidersPage />, ['/riders?status=deactivated']);
    expect(await screen.findByText('No deactivated riders')).toBeInTheDocument();
    const clear = screen.getAllByRole('link', { name: 'Clear filter' });
    await userEvent.click(clear[clear.length - 1]!);
    expect(await screen.findByRole('table', { name: 'Riders' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
    expect(screen.getByLabelText('Status')).toHaveValue('');
  });

  it('explains an empty list and a page past the end', async () => {
    mockApi({ 'GET /admin/auth/session': session(), [key('page=1&perPage=20')]: page([]) });
    renderAt('/riders', <RidersPage />);
    expect(await screen.findByText('No riders yet')).toBeInTheDocument();
  });

  it('offers the first page when the page is past the end', async () => {
    mockApi({
      'GET /admin/auth/session': session(),
      [key('page=5&perPage=20')]: page([], { page: 5, perPage: 20, total: 3 }),
    });
    renderAt('/riders', <RidersPage />, ['/riders?page=5']);
    expect(await screen.findByText('This page is past the last rider')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to the first page' })).toHaveAttribute('href', '/riders');
  });

  it('shows a failed load with the request id and loads again on Try again', async () => {
    mockApi({
      'GET /admin/auth/session': session(),
      [key('page=1&perPage=20')]: [() => err(500, 'internal_error'), page([rider()])],
    });
    renderAt('/riders', <RidersPage />);
    expect(await screen.findByText('Reference: req-1')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('table', { name: 'Riders' })).toBeInTheDocument();
  });

  it('names the permission needed and asks the API nothing without users.view', async () => {
    const calls = mockApi({ 'GET /admin/auth/session': session(staff(['audit.view'])) });
    renderAt('/riders', <RidersPage />);
    expect(await screen.findByText(/“Users: view” \(users.view\)/)).toBeInTheDocument();
    expect(calls.some((c) => c.key.startsWith('GET /admin/riders'))).toBe(false);
  });

  it('shows rider-supplied text as text', async () => {
    mockApi({
      'GET /admin/auth/session': session(),
      [key('page=1&perPage=20')]: page([rider({ displayName: '<img src=x onerror=alert(1)>' })]),
    });
    renderAt('/riders', <RidersPage />);
    await screen.findByRole('table', { name: 'Riders' });
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
  });
});

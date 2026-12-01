import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { auditQueryFrom, auditSearch, detailLines, nepalTime } from '../../features/audit/api';
import type { Permission } from '../../features/nav/items';
import { err, json, mockApi, renderAt } from '../../test/render';
import { Component as AuditPage } from './AuditPage';

const staff = (permissions: Permission[] = ['audit.view'], isAdmin = false) => ({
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
const ACTOR = '0192f0c8-1111-7000-8000-00000000000a';
const entry = (over: object = {}) => ({
  id: 1,
  occurredAt: '2026-11-30T08:15:00.000Z',
  actorType: 'staff',
  actorId: ACTOR,
  action: 'role.created',
  subjectType: 'role',
  subjectId: '0192f0c8-2222-7000-8000-00000000000b',
  data: { slug: 'content_team', permissions: ['audit.view', 'users.view'] },
  ...over,
});
const page =
  (data: object[], meta = { page: 1, perPage: 20, total: data.length }) =>
  () =>
    json(200, { data, meta });
const key = (q: string) => `GET /admin/audit-logs?${q}`;

describe('audit log helpers (S1.3b-P1)', () => {
  it('shows times in Nepal time (UTC+5:45), whatever the computer time zone', () => {
    expect(nepalTime('2026-11-30T08:15:00.000Z')).toBe('30 Nov 2026, 14:00:00');
    expect(nepalTime('2026-11-30T18:30:00.000Z')).toBe('1 Dec 2026, 00:15:00');
  });

  it('turns entry data into plain text lines', () => {
    expect(
      detailLines({ slug: 'x', permissions: ['a', 'b'], none: [], name: { before: 'A', after: 'B' }, n: 3 }),
    ).toEqual(['slug: x', 'permissions: a, b', 'none: —', 'name: {"before":"A","after":"B"}', 'n: 3']);
    // Markup in data stays text (React escapes it; it is never rendered as HTML).
    expect(detailLines({ reason: '<b>left</b>' })).toEqual(['reason: <b>left</b>']);
  });

  it('reads and writes the URL: bad pages become 1, empty filters are dropped', () => {
    expect(auditQueryFrom(new URLSearchParams('page=0&action=%20&actorId=x'))).toEqual({
      page: 1,
      actorId: 'x',
    });
    expect(auditQueryFrom(new URLSearchParams('page=3&action=role.created'))).toEqual({
      page: 3,
      action: 'role.created',
    });
    expect(auditSearch({ page: 1 })).toBe('');
    expect(auditSearch({ page: 2, action: 'a b' })).toBe('?action=a+b&page=2');
  });
});

describe('AuditPage (S1.3b-P1)', () => {
  it('lists entries with Nepal time in <time>, the actor id as a filter link, and details as text', async () => {
    mockApi({ 'GET /admin/auth/session': session(), [key('page=1&perPage=20')]: page([entry()]) });
    renderAt('/audit', <AuditPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Audit log' })).toBeInTheDocument();
    const table = await screen.findByRole('table', { name: 'Audit log' });
    const row = within(table)
      .getByRole('rowheader', { name: /role.created/ })
      .closest('tr')!;
    const time = within(row).getByText('30 Nov 2026, 14:00:00');
    expect(time.tagName).toBe('TIME');
    expect(time).toHaveAttribute('datetime', '2026-11-30T08:15:00.000Z');
    expect(row).toHaveTextContent('Staff');
    expect(within(row).getByRole('link', { name: `Show only entries by ${ACTOR}` })).toHaveAttribute(
      'href',
      `/audit?actorId=${ACTOR}`,
    );
    expect(within(row).getByText('permissions: audit.view, users.view')).toBeInTheDocument();
    expect(screen.getByText('1–1 of 1')).toBeInTheDocument();
    // One page: no page links.
    expect(screen.queryByRole('link', { name: 'Next' })).toBeNull();
  });

  it('sends the filters and page from the URL, and pages with links that keep the filters', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(),
      [key('page=2&perPage=20&action=role.created&actorId=' + ACTOR)]: page(
        Array.from({ length: 20 }, (_, i) => entry({ id: 100 - i })),
        { page: 2, perPage: 20, total: 134 },
      ),
    });
    renderAt('/audit', <AuditPage />, [`/audit?action=role.created&actorId=${ACTOR}&page=2`]);
    expect(await screen.findByText('21–40 of 134')).toBeInTheDocument();
    expect(calls.some((c) => c.key.startsWith('GET /admin/audit-logs'))).toBe(true);
    expect(screen.getByLabelText('Action')).toHaveValue('role.created');
    expect(screen.getByLabelText('Actor id')).toHaveValue(ACTOR);
    const nav = screen.getByRole('navigation', { name: 'Pages' });
    expect(within(nav).getByRole('link', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: /Previous/ })).toHaveAttribute(
      'href',
      `/audit?action=role.created&actorId=${ACTOR}`,
    );
    expect(within(nav).getByRole('link', { name: /Next/ })).toHaveAttribute(
      'href',
      `/audit?action=role.created&actorId=${ACTOR}&page=3`,
    );
    expect(within(nav).getByRole('link', { name: 'Page 7' })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'Page 5' })).toBeNull();
  });

  it('applies filters to the URL from page 1, and refuses a partial actor id without asking the API', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(),
      [key('page=3&perPage=20')]: page([entry()], { page: 3, perPage: 20, total: 41 }),
      [key('page=1&perPage=20&action=role.deleted&subjectType=role')]: page([
        entry({ action: 'role.deleted' }),
      ]),
    });
    const { router } = renderAt('/audit', <AuditPage />, ['/audit?page=3']);
    await screen.findByRole('table', { name: 'Audit log' });
    await userEvent.type(screen.getByLabelText('Actor id'), '0192f0c8');
    await userEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
    expect(
      screen.getByRole('link', { name: 'Enter a full id (36 characters, as shown in the log).' }),
    ).toBeInTheDocument();
    expect(router.state.location.search).toBe('?page=3');
    await userEvent.clear(screen.getByLabelText('Actor id'));
    await userEvent.type(screen.getByLabelText('Action'), ' role.deleted ');
    await userEvent.type(screen.getByLabelText('Subject type'), 'role');
    await userEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
    expect(await screen.findByRole('rowheader', { name: /role.deleted/ })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?action=role.deleted&subjectType=role');
    expect(calls.map((c) => c.key)).toContain(key('page=1&perPage=20&action=role.deleted&subjectType=role'));
  });

  it('says when nothing matches the filters, with Clear filters back to the full log', async () => {
    mockApi({
      'GET /admin/auth/session': session(),
      [key('page=1&perPage=20&action=nothing.here')]: page([]),
      [key('page=1&perPage=20')]: page([entry()]),
    });
    const { router } = renderAt('/audit', <AuditPage />, ['/audit?action=nothing.here']);
    expect(await screen.findByText('No entries match these filters')).toBeInTheDocument();
    const clear = screen.getAllByRole('link', { name: 'Clear filters' });
    await userEvent.click(clear[clear.length - 1]!);
    expect(await screen.findByRole('table', { name: 'Audit log' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
    expect(screen.getByLabelText('Action')).toHaveValue('');
  });

  it('explains an empty log, and a page past the last entry', async () => {
    mockApi({ 'GET /admin/auth/session': session(), [key('page=1&perPage=20')]: page([]) });
    renderAt('/audit', <AuditPage />);
    expect(await screen.findByText('No audit entries yet')).toBeInTheDocument();
  });

  it('offers the first page when the page is past the end', async () => {
    mockApi({
      'GET /admin/auth/session': session(),
      [key('page=9&perPage=20')]: page([], { page: 9, perPage: 20, total: 5 }),
    });
    renderAt('/audit', <AuditPage />, ['/audit?page=9']);
    expect(await screen.findByText('This page is past the last entry')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to the first page' })).toHaveAttribute('href', '/audit');
  });

  it('shows a failed load with the request id and loads again on Try again', async () => {
    mockApi({
      'GET /admin/auth/session': session(),
      [key('page=1&perPage=20')]: [() => err(500, 'internal_error'), page([entry()])],
    });
    renderAt('/audit', <AuditPage />);
    expect(await screen.findByText('Reference: req-1')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('table', { name: 'Audit log' })).toBeInTheDocument();
  });

  it('names the permission needed and asks the API nothing without audit.view', async () => {
    const calls = mockApi({ 'GET /admin/auth/session': session(staff(['users.view'])) });
    renderAt('/audit', <AuditPage />);
    expect(await screen.findByText(/“Audit log: view” \(audit.view\)/)).toBeInTheDocument();
    expect(calls.some((c) => c.key.startsWith('GET /admin/audit-logs'))).toBe(false);
  });

  it('shows system entries without an actor id and entries without details', async () => {
    mockApi({
      'GET /admin/auth/session': session(staff([], true)),
      [key('page=1&perPage=20')]: page([
        entry({ actorType: 'system', actorId: null, subjectType: null, subjectId: null, data: {} }),
      ]),
    });
    renderAt('/audit', <AuditPage />);
    const row = (await screen.findByRole('rowheader', { name: /role.created/ })).closest('tr')!;
    expect(row).toHaveTextContent('System');
    expect(row).toHaveTextContent('No details');
    expect(within(row).queryByRole('link')).toBeNull();
  });
});

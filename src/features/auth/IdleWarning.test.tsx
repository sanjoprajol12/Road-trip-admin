import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderAt } from '../../test/render';
import { IdleWarning } from './IdleWarning';

const staff = {
  id: 'f6b4ef1e-1111-4111-8111-111111111111',
  email: 's@example.test',
  name: 'Sita',
  isAdmin: false,
  permissions: [],
};
const MIN = 60_000;
/** A session response; `ahead` puts the server's clock (Date header) ahead of this computer's. */
function sessionAt(idleInMs: number, absoluteInMs: number, ahead = 0) {
  const server = Date.now() + ahead;
  return () =>
    new Response(
      JSON.stringify({
        data: {
          staff,
          mfa: 'verified',
          csrfToken: 'c1',
          expiresAt: {
            idle: new Date(server + idleInMs).toISOString(),
            absolute: new Date(server + absoluteInMs).toISOString(),
          },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json', Date: new Date(server).toUTCString() } },
    );
}
async function tick(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe('IdleWarning (S1.2b)', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      shouldAdvanceTime: false,
      toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'Date'],
    });
    vi.setSystemTime(new Date('2026-11-29T10:00:00.000Z')); // a whole second: the Date header has no milliseconds
  });
  afterEach(() => vi.useRealTimers());

  it('warns two minutes before the idle end, and Stay signed in asks the server, which extends it', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': [sessionAt(3 * MIN, 8 * 60 * MIN), sessionAt(15 * MIN, 8 * 60 * MIN)],
    });
    renderAt('/', <IdleWarning />);
    await tick(10);
    expect(screen.queryByRole('dialog')).toBeNull();
    await tick(61_000);
    const dialog = screen.getByRole('dialog', { name: 'Your session is about to end' });
    expect(dialog).toHaveTextContent('you will be signed out in 2 minutes');
    await tick(31_000);
    expect(dialog).toHaveTextContent('1 minute 30 seconds');
    expect(calls).toHaveLength(1); // the countdown never asks the server
    fireEvent.click(screen.getByRole('button', { name: 'Stay signed in' }));
    await tick(10);
    expect(calls).toHaveLength(2);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('signs out on the server at the idle end and explains it on the sign-in page', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': sessionAt(90_000, 8 * 60 * MIN),
      'POST /admin/auth/logout': () => new Response(null, { status: 204 }),
    });
    const { router } = renderAt('/', <IdleWarning />);
    await tick(10);
    expect(screen.getByRole('dialog')).toHaveTextContent('1 minute 30 seconds');
    await tick(91_000);
    expect(calls.map((c) => c.key)).toContain('POST /admin/auth/logout');
    expect(router.state.location.pathname).toBe('/sign-in');
    expect(router.state.location.state).toEqual({ ended: 'idle' });
  });

  it('uses the server clock, not this computer’s (the server is 10 minutes ahead)', async () => {
    mockApi({ 'GET /admin/auth/session': sessionAt(3 * MIN, 8 * 60 * MIN, 10 * MIN) });
    renderAt('/', <IdleWarning />);
    await tick(10);
    expect(screen.queryByRole('dialog')).toBeNull(); // 3 minutes left on the server clock
    await tick(61_000);
    expect(screen.getByRole('dialog')).toHaveTextContent('2 minutes');
  });

  it('warns five minutes before the 8-hour end, cannot extend it, and signs out at the end', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': sessionAt(15 * MIN, 4 * MIN),
      'POST /admin/auth/logout': () => new Response(null, { status: 204 }),
    });
    const { router } = renderAt('/', <IdleWarning />);
    await tick(10);
    const dialog = screen.getByRole('dialog', { name: 'Your session ends soon' });
    expect(dialog).toHaveTextContent('Staff sessions end after 8 hours');
    expect(screen.queryByRole('button', { name: 'Stay signed in' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await tick(4 * MIN + 1000);
    expect(calls.filter((c) => c.key === 'GET /admin/auth/session')).toHaveLength(1);
    expect(router.state.location.state).toEqual({ ended: 'absolute' });
  });
});

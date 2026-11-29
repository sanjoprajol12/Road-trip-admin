import { describe, expect, it, vi } from 'vitest';
import { json } from '../../test/render';
import { ApiError, apiSend } from './client';

describe('apiSend', () => {
  it('sends JSON with the CSRF token, same-origin', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(200, { data: { ok: 1 } }));
    expect(await apiSend('POST', '/admin/auth/mfa/enable', { code: '123456' }, 'csrf-1')).toEqual({
      data: { ok: 1 },
    });
    const [url, init] = f.mock.calls[0]!;
    expect(url).toBe('/api/v1/admin/auth/mfa/enable');
    expect(init).toMatchObject({ method: 'POST', credentials: 'same-origin', body: '{"code":"123456"}' });
    expect((init!.headers as Record<string, string>)['X-CSRF-Token']).toBe('csrf-1');
  });

  it('sends no CSRF header without a session, and accepts 204', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(204, null));
    expect(await apiSend('POST', '/admin/auth/logout')).toBeNull();
    expect((f.mock.calls[0]![1]!.headers as Record<string, string>)['X-CSRF-Token']).toBeUndefined();
  });

  it('turns errors into ApiError with the code, fields and request id, never the request body', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      json(400, { error: { code: 'invalid_token', message: 'This link is invalid.', requestId: 'r-9' } }),
    );
    const e = await apiSend('POST', '/admin/auth/enrolment/start', { token: 'secret-token-value' }).catch(
      (x: unknown) => x,
    );
    expect(e).toBeInstanceOf(ApiError);
    expect(e).toMatchObject({ status: 400, code: 'invalid_token', requestId: 'r-9' });
    expect(JSON.stringify(e) + String(e)).not.toContain('secret-token-value');

    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    const net = await apiSend('POST', '/admin/auth/enrolment/start', { token: 'secret-token-value' }).catch(
      (x: unknown) => x as ApiError,
    );
    expect(net).toMatchObject({ status: 0, code: 'network_error' });
    expect(String(net)).not.toContain('secret-token-value');
  });
});

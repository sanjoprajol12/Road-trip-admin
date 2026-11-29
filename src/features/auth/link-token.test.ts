import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The module keeps the token in module memory, so each test loads a fresh copy.
async function load() {
  vi.resetModules();
  return import('./link-token');
}
const TOKEN = 'abcdefghijklmnopqrstuvwxyz012345';

describe('link tokens (B9)', () => {
  beforeEach(() => {
    vi.spyOn(Storage.prototype, 'setItem');
  });
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('removes the fragment at once and hands the token over exactly once', async () => {
    window.history.replaceState({ idx: 3 }, '', `/enrol?x=1#token=${TOKEN}`);
    const m = await load();
    expect(m.captureLinkToken()).toBe(true);
    expect(window.location.hash).toBe('');
    expect(window.location.href).not.toContain(TOKEN);
    expect(window.location.search).toBe('?x=1');
    expect(window.history.state).toEqual({ idx: 3 }); // the router's history entry is kept
    expect(m.hasLinkToken('/enrol')).toBe(true);
    expect(m.takeLinkToken('/accept-invitation')).toBeNull();
    expect(m.takeLinkToken('/enrol')).toBe(TOKEN);
    expect(m.takeLinkToken('/enrol')).toBeNull();
    expect(m.hasLinkToken('/enrol')).toBe(false);
    expect(Storage.prototype.setItem).not.toHaveBeenCalled();
    expect(localStorage.length + sessionStorage.length).toBe(0);
  });

  it('clears a malformed fragment on a link page and holds nothing', async () => {
    window.history.replaceState(null, '', '/accept-invitation#token=short');
    const m = await load();
    expect(m.captureLinkToken()).toBe(false);
    expect(window.location.hash).toBe('');
    expect(m.takeLinkToken('/accept-invitation')).toBeNull();
  });

  it('leaves other pages and fragments alone', async () => {
    window.history.replaceState(null, '', `/#token=${TOKEN}`);
    const m = await load();
    expect(m.captureLinkToken()).toBe(false);
    expect(window.location.hash).toBe(`#token=${TOKEN}`);
    expect(m.takeLinkToken('/enrol')).toBeNull();
  });
});

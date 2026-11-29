// One-time link tokens (set-up links, invitations and password reset links) arrive in the URL fragment, which browsers never send to
// a server (S1 acceptance B9). This module is imported first in main.tsx, before the router exists, so the
// token is removed from the address bar (history.replaceState) before the router or anything else reads the
// URL. It is kept only in this module variable until the page takes it, once; it is never written to
// storage, query caches, router state or logs.
const LINK_PATHS = new Set(['/enrol', '/accept-invitation', '/reset-password']);

let held: { path: string; token: string } | null = null;

/** Reads `#token=` on a link page and clears the whole fragment at once. Returns whether one was found. */
export function captureLinkToken(): boolean {
  const { pathname, search, hash } = window.location;
  if (!hash) return false;
  // Any fragment on a link page is removed, even a malformed one, so nothing lingers in the address bar.
  if (!LINK_PATHS.has(pathname)) return false;
  window.history.replaceState(window.history.state, '', pathname + search);
  const token = new URLSearchParams(hash.slice(1)).get('token');
  held = token && token.length >= 10 && token.length <= 200 ? { path: pathname, token } : null;
  return held !== null;
}

/** Hands the token to the page for `path` exactly once; later calls return null. */
export function takeLinkToken(path: string): string | null {
  if (!held || held.path !== path) return null;
  const { token } = held;
  held = null;
  return token;
}

/** Whether a token is waiting for `path`, without taking it (to choose the page's first state). */
export const hasLinkToken = (path: string) => held?.path === path;

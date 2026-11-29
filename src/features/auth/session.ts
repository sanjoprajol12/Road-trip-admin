import { useQuery, type QueryClient } from '@tanstack/react-query';
import { apiGetTimed, apiSend } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';

// Generated from the API's OpenAPI document (`npm run api:types`), never written by hand.
/**
 * The session state from the API, plus `clockOffsetMs`: the server's clock minus this computer's, measured
 * from the response's `Date` header, so expiry times are compared with the server's "now" (S1.2b).
 */
export type StaffSession = components['schemas']['StaffSessionState']['data'] & { clockOffsetMs?: number };
type SessionBody = components['schemas']['StaffSessionState'];
type MfaSetup = components['schemas']['MfaSetup']['data'];
type MfaEnabled = components['schemas']['MfaEnabled']['data'];

export const SESSION_KEY = ['staff', 'session'] as const;

/** The signed-in staff member, the MFA step and the CSRF token. The API decides everything (SA-6). */
// A request counts as activity on the server (it may slide the idle time), so the session is read only when
// a page needs it or the person asks to stay signed in: never on a timer (S1.2b).
async function fetchSession(signal?: AbortSignal): Promise<StaffSession> {
  const { body, serverTime } = await apiGetTimed<SessionBody>('/admin/auth/session', signal);
  return { ...body.data, clockOffsetMs: serverTime === null ? 0 : serverTime - Date.now() };
}

export function useStaffSession() {
  return useQuery({
    queryKey: SESSION_KEY,
    queryFn: ({ signal }) => fetchSession(signal),
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: false,
  });
}

/** Loads the session state now (after enrolment or sign-in), so the guard sees the new session at once. */
export const refreshSession = (client: QueryClient) =>
  client.fetchQuery({ queryKey: SESSION_KEY, queryFn: ({ signal }) => fetchSession(signal), staleTime: 0 });

export const setSession = (client: QueryClient, s: StaffSession) => client.setQueryData(SESSION_KEY, s);
export const signedOut: StaffSession = { staff: null, mfa: null, csrfToken: null, expiresAt: null };

// Why the portal signed the person out on its own (a time limit), for the sign-in page to explain. Kept here,
// not in navigation state, because the route guard's own redirect can replace that state. Cleared on the next
// sign-in or a manual sign-out.
let sessionEnd: 'idle' | 'absolute' | null = null;
export const noteSessionEnd = (reason: 'idle' | 'absolute' | null) => {
  sessionEnd = reason;
};
export const sessionEndReason = () => sessionEnd;

// Plain calls, not TanStack mutations: a mutation keeps its input in the mutation cache, and some inputs
// here are one-time tokens, passwords or codes.
export const api = {
  login: (email: string, password: string) =>
    apiSend<SessionBody>('POST', '/admin/auth/login', { email, password }).then((r) => r.data),
  verify: (body: { code: string } | { recoveryCode: string }, csrf: string | null) =>
    apiSend<SessionBody>('POST', '/admin/auth/mfa/verify', body, csrf).then((r) => r.data),
  startEnrolment: (token: string) =>
    apiSend<SessionBody>('POST', '/admin/auth/enrolment/start', { token }).then((r) => r.data),
  acceptInvitation: (token: string, name: string, password: string) =>
    apiSend<SessionBody>('POST', '/admin/auth/invitations/accept', { token, name, password }).then(
      (r) => r.data,
    ),
  setupMfa: (csrf: string | null) =>
    apiSend<{ data: MfaSetup }>('POST', '/admin/auth/mfa/setup', undefined, csrf).then((r) => r.data),
  enableMfa: (code: string, csrf: string | null) =>
    apiSend<{ data: MfaEnabled }>('POST', '/admin/auth/mfa/enable', { code }, csrf).then((r) => r.data),
  logout: (csrf: string | null) => apiSend<void>('POST', '/admin/auth/logout', undefined, csrf),
  forgotPassword: (email: string) => apiSend<unknown>('POST', '/admin/auth/password/forgot', { email }),
  resetPassword: (token: string, password: string) =>
    apiSend<unknown>('POST', '/admin/auth/password/reset', { token, password }),
  changePassword: (currentPassword: string, newPassword: string, csrf: string | null) =>
    apiSend<{ data: { csrfToken: string } }>(
      'PUT',
      '/admin/auth/password',
      { currentPassword, newPassword },
      csrf,
    ),
};

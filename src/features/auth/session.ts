import { useQuery, type QueryClient } from '@tanstack/react-query';
import { apiGet, apiSend } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';

// Generated from the API's OpenAPI document (`npm run api:types`), never written by hand.
export type StaffSession = components['schemas']['StaffSessionState']['data'];
type SessionBody = components['schemas']['StaffSessionState'];
type MfaSetup = components['schemas']['MfaSetup']['data'];
type MfaEnabled = components['schemas']['MfaEnabled']['data'];

export const SESSION_KEY = ['staff', 'session'] as const;

/** The signed-in staff member, the MFA step and the CSRF token. The API decides everything (SA-6). */
export function useStaffSession() {
  return useQuery({
    queryKey: SESSION_KEY,
    queryFn: ({ signal }) => apiGet<SessionBody>('/admin/auth/session', signal).then((r) => r.data),
    staleTime: 0,
    retry: false,
  });
}

/** Loads the session state now (after enrolment or sign-in), so the guard sees the new session at once. */
export const refreshSession = (client: QueryClient) =>
  client.fetchQuery({
    queryKey: SESSION_KEY,
    queryFn: ({ signal }) => apiGet<SessionBody>('/admin/auth/session', signal).then((r) => r.data),
    staleTime: 0,
  });

export const setSession = (client: QueryClient, s: StaffSession) => client.setQueryData(SESSION_KEY, s);
export const signedOut: StaffSession = { staff: null, mfa: null, csrfToken: null };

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
};

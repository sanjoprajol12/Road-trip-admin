import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiGet, apiSend } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';

// Riders list (S1.3b-P2): GET /admin/riders (users.view), newest first. The status filter and the page come
// from the URL. Emails are present only when the API returns them (users.emails.view, RK-08).
export type RiderList = components['schemas']['RiderAdminList'];
export type Rider = RiderList['data'][number];
export type RiderStatus = Rider['status'];
export const RIDER_STATUSES: RiderStatus[] = ['active', 'suspended', 'deactivated'];
export type RidersQuery = { page: number; status?: RiderStatus };
export const PER_PAGE = 20;

/** Reads the query from the URL; an invalid page becomes 1 and an unknown status is ignored. */
export function ridersQueryFrom(params: URLSearchParams): RidersQuery {
  const page = Number(params.get('page'));
  const status = params.get('status') as RiderStatus | null;
  return {
    page: Number.isInteger(page) && page >= 1 ? page : 1,
    ...(status && RIDER_STATUSES.includes(status) && { status }),
  };
}

/** The URL query for a page with this filter (page 1 is left out). */
export function ridersSearch(q: RidersQuery): string {
  const params = new URLSearchParams();
  if (q.status) params.set('status', q.status);
  if (q.page > 1) params.set('page', String(q.page));
  const s = params.toString();
  return s ? `?${s}` : '';
}

export function useRiders(q: RidersQuery) {
  return useQuery({
    queryKey: ['admin', 'riders', q],
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ page: String(q.page), perPage: String(PER_PAGE) });
      if (q.status) params.set('status', q.status);
      return apiGet<RiderList>(`/admin/riders?${params}`, signal);
    },
    placeholderData: keepPreviousData,
  });
}

export const RIDERS_KEY = ['admin', 'riders'] as const;

// Rider actions (S1.3b-P3). Each route checks its own permission; none needs a recent password. Suspend and
// reinstate need a reason (3 to 500 characters) and answer 409 invalid_transition if the status changed.
export type RiderAction = 'suspend' | 'reinstate' | 'signOut';
export const ridersApi = {
  run: (action: RiderAction, id: string, reason: string, csrf: string | null) =>
    action === 'signOut'
      ? apiSend<unknown>('POST', `/admin/riders/${id}/sessions/revoke`, undefined, csrf)
      : apiSend<unknown>('POST', `/admin/riders/${id}/${action}`, { reason }, csrf),
};

const kathmanduDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kathmandu',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
/** "30 Nov 2026" in Nepal time. */
export const nepalDate = (iso: string) => kathmanduDate.format(new Date(iso));

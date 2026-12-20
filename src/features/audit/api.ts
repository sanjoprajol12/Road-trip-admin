import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiGet } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';

// Audit log (S1.3b-P1): GET /admin/audit-logs (audit.view), newest first. Filters and the page come from the
// URL, so a filtered page can be shared, reloaded and reached with the back button.
export type AuditList = components['schemas']['AuditLogList'];
export type AuditEntry = AuditList['data'][number];

export const AUDIT_FILTERS = ['action', 'subjectType', 'subjectId', 'actorId'] as const;
export type AuditFilter = (typeof AUDIT_FILTERS)[number];
export type AuditQuery = { page: number } & Partial<Record<AuditFilter, string>>;
export const PER_PAGE = 20;

/** Reads the query from the URL; an invalid page becomes 1 and empty filters are dropped. */
export function auditQueryFrom(params: URLSearchParams): AuditQuery {
  const page = Number(params.get('page'));
  const q: AuditQuery = { page: Number.isInteger(page) && page >= 1 ? page : 1 };
  for (const f of AUDIT_FILTERS) {
    const v = params.get(f)?.trim();
    if (v) q[f] = v;
  }
  return q;
}

export const hasFilters = (q: AuditQuery) => AUDIT_FILTERS.some((f) => q[f]);

/** The URL query for a page with these filters (page 1 is left out). */
export function auditSearch(q: AuditQuery): string {
  const params = new URLSearchParams();
  for (const f of AUDIT_FILTERS) if (q[f]) params.set(f, q[f]!);
  if (q.page > 1) params.set('page', String(q.page));
  const s = params.toString();
  return s ? `?${s}` : '';
}

export function useAuditLog(q: AuditQuery) {
  return useQuery({
    queryKey: ['admin', 'audit', q],
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ page: String(q.page), perPage: String(PER_PAGE) });
      for (const f of AUDIT_FILTERS) if (q[f]) params.set(f, q[f]!);
      return apiGet<AuditList>(`/admin/audit-logs?${params}`, signal);
    },
    placeholderData: keepPreviousData, // the table stays while the next page loads
  });
}

const kathmandu = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kathmandu',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});
/** "30 Nov 2026, 14:00:00" in Nepal time (UTC+5:45), whatever this computer's time zone. */
export const nepalTime = (iso: string) => kathmandu.format(new Date(iso));

/** An entry's data as plain text lines ("key: value"); never rendered as HTML. */
export function detailLines(data: Record<string, unknown>): string[] {
  return Object.entries(data).map(([key, value]) => {
    const text =
      typeof value === 'string'
        ? value
        : Array.isArray(value) && value.every((v) => typeof v === 'string')
          ? value.join(', ') || '—'
          : JSON.stringify(value);
    return `${key}: ${text}`;
  });
}

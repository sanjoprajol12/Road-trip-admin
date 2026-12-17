// Review freshness, the same policy as the public preview (demo-1): fresh up to 30 days, ageing up to 90.
export type Freshness = 'fresh' | 'ageing' | 'outdated';

export const daysSince = (iso: string, now = Date.now()) =>
  Math.max(0, Math.floor((now - Date.parse(`${iso}T00:00:00Z`)) / 86_400_000));

export const freshness = (iso: string, now = Date.now()): Freshness => {
  const days = daysSince(iso, now);
  return days <= 30 ? 'fresh' : days <= 90 ? 'ageing' : 'outdated';
};

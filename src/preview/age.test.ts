import { describe, expect, it } from 'vitest';
import { daysSince, freshness } from './age';

const NOW = Date.parse('2026-12-07T10:00:00Z');

describe('review freshness', () => {
  it('counts whole days and never goes negative', () => {
    expect(daysSince('2026-12-07', NOW)).toBe(0);
    expect(daysSince('2026-11-07', NOW)).toBe(30);
    expect(daysSince('2026-12-09', NOW)).toBe(0);
  });
  it('uses the 30 and 90 day boundaries', () => {
    expect(freshness('2026-11-07', NOW)).toBe('fresh');
    expect(freshness('2026-11-06', NOW)).toBe('ageing');
    expect(freshness('2026-09-08', NOW)).toBe('ageing');
    expect(freshness('2026-09-07', NOW)).toBe('outdated');
  });
});

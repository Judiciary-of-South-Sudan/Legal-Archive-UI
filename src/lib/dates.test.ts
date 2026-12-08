import { describe, expect, it } from 'vitest';
import { parseApiTimestamp } from './dates';

describe('parseApiTimestamp', () => {
  it('treats zone-less timestamps as UTC', () => {
    expect(parseApiTimestamp('2026-12-08T13:11:41.490919').toISOString()).toBe('2026-12-08T13:11:41.490Z');
  });

  it('keeps explicit offsets', () => {
    expect(parseApiTimestamp('2026-12-08T13:11:41Z').toISOString()).toBe('2026-12-08T13:11:41.000Z');
    expect(parseApiTimestamp('2026-12-08T15:11:41+02:00').toISOString()).toBe('2026-12-08T13:11:41.000Z');
  });

  it('does not shift date-only values', () => {
    expect(parseApiTimestamp('2026-12-08').toISOString()).toBe('2026-12-08T00:00:00.000Z');
  });
});

import { describe, expect, it } from 'vitest';

// Tracker #17: <Label htmlFor="x"> must point at an element with id="x", or screen
// readers announce the control (often a Radix Select trigger) with no name.
// Sources are read through Vite's raw glob, so the test needs no Node types.
const sources = import.meta.glob('/src/**/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

describe('form labels', () => {
  it('finds the source files', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(20);
  });

  it('every Label htmlFor has a matching id in the same file', () => {
    const missing: string[] = [];
    for (const [file, src] of Object.entries(sources)) {
      for (const [, id] of src.matchAll(/<Label[^>]*\bhtmlFor="([^"]+)"/g)) {
        if (!src.includes(`id="${id}"`)) missing.push(`${file}: ${id}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('every Select trigger has an id or an aria-label', () => {
    const unnamed: string[] = [];
    for (const [file, src] of Object.entries(sources)) {
      if (file.endsWith('components/ui/select.tsx')) continue;
      for (const m of src.matchAll(/<SelectTrigger\b[^>]*>/g)) {
        if (!/\b(id|aria-label|aria-labelledby)=/.test(m[0])) unnamed.push(`${file}: ${m[0]}`);
      }
    }
    expect(unnamed).toEqual([]);
  });
});

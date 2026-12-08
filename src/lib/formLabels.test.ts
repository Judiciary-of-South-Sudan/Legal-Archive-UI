import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, sep } from 'node:path';

// Tracker #17: <Label htmlFor="x"> must point at an element with id="x", or screen
// readers announce the control (often a Radix Select trigger) with no name.
function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return tsxFiles(p);
    return p.endsWith('.tsx') ? [p] : [];
  });
}

describe('form labels', () => {
  it('every Label htmlFor has a matching id in the same file', () => {
    const missing: string[] = [];
    for (const file of tsxFiles('src')) {
      const src = readFileSync(file, 'utf8');
      for (const [, id] of src.matchAll(/<Label[^>]*\bhtmlFor="([^"]+)"/g)) {
        if (!src.includes(`id="${id}"`)) missing.push(`${file}: ${id}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('every Select trigger has an id or an aria-label', () => {
    const unnamed: string[] = [];
    for (const file of tsxFiles('src')) {
      if (file.split(sep).join('/').endsWith('components/ui/select.tsx')) continue;
      const src = readFileSync(file, 'utf8');
      for (const m of src.matchAll(/<SelectTrigger\b[^>]*>/g)) {
        if (!/\b(id|aria-label|aria-labelledby)=/.test(m[0])) unnamed.push(`${file}: ${m[0]}`);
      }
    }
    expect(unnamed).toEqual([]);
  });
});

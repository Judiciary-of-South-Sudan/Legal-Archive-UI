import { describe, expect, it } from 'vitest';
import { editGuard } from './reviewEditing';

describe('editGuard', () => {
  it('leaves drafts alone, including records with no status', () => {
    expect(editGuard('DRAFT', false)).toEqual({ locked: false, notice: null, confirm: null });
    expect(editGuard(undefined, true)).toEqual({ locked: false, notice: null, confirm: null });
  });

  it('locks records under review or published for editors', () => {
    expect(editGuard('UNDER_REVIEW', false).locked).toBe(true);
    expect(editGuard('PUBLISHED', false).locked).toBe(true);
    expect(editGuard('UNDER_REVIEW', false).notice).toMatch(/under review/);
  });

  it('warns admins and asks them to confirm', () => {
    const review = editGuard('UNDER_REVIEW', true);
    expect(review.locked).toBe(false);
    expect(review.notice).toMatch(/under review/);
    expect(review.confirm).toBeTruthy();

    const published = editGuard('PUBLISHED', true);
    expect(published.locked).toBe(false);
    expect(published.confirm).toMatch(/published/);
  });
});

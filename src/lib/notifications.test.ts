import { describe, expect, it } from 'vitest';
import en from '@/i18n/en.json';
import ar from '@/i18n/ar.json';
import { COMMENT_MAX, DECLINE_REASONS, declineError, editPath, viewPath } from './notifications';

describe('declineError', () => {
  it('requires at least one reason', () => {
    expect(declineError([], 'anything')).toBe('reason_required');
  });

  it('requires a comment when Other is ticked (whitespace counts as blank)', () => {
    expect(declineError(['OTHER'], '   ')).toBe('comment_required');
  });

  it('rejects comments over the limit', () => {
    expect(declineError(['DUPLICATE'], 'a'.repeat(COMMENT_MAX + 1))).toBe('comment_too_long');
  });

  it('accepts a reason with no comment, and Other with a comment at the limit', () => {
    expect(declineError(['MISSING_GAZETTE'], '')).toBeNull();
    expect(declineError(['OTHER'], 'a'.repeat(COMMENT_MAX))).toBeNull();
  });
});

describe('document paths', () => {
  it('maps collections to edit routes', () => {
    expect(editPath('laws', 'x')).toBe('/admin/edit-law/x');
    expect(editPath('judgments', 'x')).toBe('/admin/edit-judgment/x');
    expect(editPath('notices', 'x')).toBe('/admin/edit-notice/x');
    expect(editPath('decrees', 'x')).toBe('/admin/edit-decree/x');
  });

  it('maps collections to public routes', () => {
    expect(viewPath('decrees', 'y')).toBe('/decrees/y');
    expect(viewPath('laws', 'y')).toBe('/laws/y');
  });
});

describe('translations', () => {
  it('has a label for every decline reason in English and Arabic', () => {
    for (const code of DECLINE_REASONS) {
      expect(en.notifications.reasons[code], `en ${code}`).toBeTruthy();
      expect(ar.notifications.reasons[code], `ar ${code}`).toBeTruthy();
    }
  });
});

import { describe, expect, it } from 'vitest';
import { pdfCoverage, totalDocuments } from './dashboardCounts';

describe('dashboard counts', () => {
  it('counts under-review and draft records, not just published', () => {
    const s = { publishedLaws: 0, underReviewLaws: 5, draftLaws: 0, lawsWithoutPdf: 0 };
    expect(totalDocuments(s)).toBe(5);
    expect(pdfCoverage(s)).toEqual({ withPdf: 5, total: 5 });
  });

  it('sums every status across all document types', () => {
    expect(totalDocuments({
      publishedLaws: 1, publishedJudgments: 2, publishedNotices: 3,
      underReviewLaws: 4, underReviewJudgments: 5, underReviewNotices: 6,
      draftLaws: 7, draftJudgments: 8, draftNotices: 9,
    })).toBe(45);
  });

  it('never reports a negative Have PDF count', () => {
    expect(pdfCoverage({ underReviewLaws: 1, lawsWithoutPdf: 3 })).toEqual({ withPdf: 0, total: 1 });
    expect(pdfCoverage(undefined)).toEqual({ withPdf: 0, total: 0 });
  });
});

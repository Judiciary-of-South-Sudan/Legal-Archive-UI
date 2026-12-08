/** Counts from the admin dashboard API that the document totals are derived from. */
export interface DocCountInput {
  publishedLaws?: number; publishedJudgments?: number; publishedNotices?: number;
  underReviewLaws?: number; underReviewJudgments?: number; underReviewNotices?: number;
  draftLaws?: number; draftJudgments?: number; draftNotices?: number;
  lawsWithoutPdf?: number; judgmentsWithoutPdf?: number; noticesWithoutPdf?: number;
}

/**
 * Every record regardless of verification status (published + under review + draft).
 * The API's total* fields are published-only, so they must not be used here.
 */
export function totalDocuments(s?: DocCountInput): number {
  if (!s) return 0;
  return (s.publishedLaws ?? 0) + (s.publishedJudgments ?? 0) + (s.publishedNotices ?? 0)
    + (s.underReviewLaws ?? 0) + (s.underReviewJudgments ?? 0) + (s.underReviewNotices ?? 0)
    + (s.draftLaws ?? 0) + (s.draftJudgments ?? 0) + (s.draftNotices ?? 0);
}

/** Records with a PDF out of all records; clamped so it can never go negative or exceed the total. */
export function pdfCoverage(s?: DocCountInput): { withPdf: number; total: number } {
  const total = totalDocuments(s);
  const missing = s ? (s.lawsWithoutPdf ?? 0) + (s.judgmentsWithoutPdf ?? 0) + (s.noticesWithoutPdf ?? 0) : 0;
  return { withPdf: Math.min(total, Math.max(0, total - missing)), total };
}

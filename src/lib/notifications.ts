/** Review notifications: decline reasons (codes shared with the API) and document links. */

export const DECLINE_REASONS = [
  'PDF_PROBLEM',
  'METADATA_INCORRECT',
  'MISSING_GAZETTE',
  'WRONG_TYPE',
  'INCOMPLETE',
  'DUPLICATE',
  'OTHER',
] as const;

export type DeclineReason = typeof DECLINE_REASONS[number];

/** Same limit the API enforces on review comments. */
export const COMMENT_MAX = 1000;

export type DeclineError = 'reason_required' | 'comment_required' | 'comment_too_long';

/** Mirrors the API's decline validation so the form can explain problems before submitting. */
export function declineError(reasons: readonly DeclineReason[], comment: string): DeclineError | null {
  if (reasons.length === 0) return 'reason_required';
  if (comment.length > COMMENT_MAX) return 'comment_too_long';
  if (reasons.includes('OTHER') && comment.trim() === '') return 'comment_required';
  return null;
}

export type Collection = 'laws' | 'judgments' | 'notices' | 'decrees';

const EDIT_ROUTE: Record<Collection, string> = {
  laws: 'edit-law',
  judgments: 'edit-judgment',
  notices: 'edit-notice',
  decrees: 'edit-decree',
};

export function editPath(collection: Collection, id: string): string {
  return `/admin/${EDIT_ROUTE[collection]}/${id}`;
}

export function viewPath(collection: Collection, id: string): string {
  return `/${collection}/${id}`;
}

export type NotificationType = 'DOCUMENT_DECLINED' | 'DOCUMENT_APPROVED';

/** A notification as returned by GET /notifications (dates are ISO strings). */
export interface AppNotification {
  id: string;
  type: NotificationType;
  documentCollection: Collection;
  documentId: string;
  documentTitle?: string;
  reasons?: DeclineReason[];
  comment?: string;
  actorUsername?: string;
  createdAt: string;
  readAt?: string;
}

/** Reviewer feedback attached to a draft in GET /editor/my-drafts. */
export interface LastReview {
  reasons: DeclineReason[];
  comment?: string | null;
  at: string;
}

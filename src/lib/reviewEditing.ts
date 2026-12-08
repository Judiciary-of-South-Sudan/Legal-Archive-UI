/**
 * What the edit pages allow for a record, by its review status (tracker #10).
 *
 * The API lets editors change only their own drafts and lets admins change anything,
 * logging every edit in the record's history. The page mirrors that: editors see a
 * locked form instead of a save that fails, and admins are warned, and asked to
 * confirm, before changing a record a reviewer is looking at or the public can see.
 */
export interface EditGuard {
  /** Saving is not allowed for this user. */
  locked: boolean;
  /** Banner text, or null for an ordinary draft. */
  notice: string | null;
  /** Question to confirm before saving, or null when no confirmation is needed. */
  confirm: string | null;
}

export function editGuard(verificationStatus: string | null | undefined, isAdmin: boolean): EditGuard {
  const status = verificationStatus ?? 'DRAFT';
  if (status === 'DRAFT') return { locked: false, notice: null, confirm: null };

  const stage = status === 'PUBLISHED' ? 'published' : 'under review';
  if (!isAdmin) {
    return {
      locked: true,
      notice: `This record is ${stage}, so only an admin can change it. To correct it, ask a reviewer to decline it back to draft.`,
      confirm: null,
    };
  }
  if (status === 'PUBLISHED') {
    return {
      locked: false,
      notice: 'This record is published: changes are public as soon as you save, and are logged in its history.',
      confirm: 'This record is published. Save these changes to the public record now?',
    };
  }
  return {
    locked: false,
    notice: 'This record is under review. Changes, including a replaced PDF, are logged in its history so the reviewer can see what changed.',
    confirm: 'This record is under review. Save these changes to the version the reviewer is checking?',
  };
}

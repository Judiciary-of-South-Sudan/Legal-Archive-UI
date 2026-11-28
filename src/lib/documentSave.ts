import { toast } from 'sonner';
import apiClient from '@/lib/apiClient';
import { refreshAfterDocumentChange } from '@/lib/queryClient';

type Collection = 'laws' | 'judgments' | 'notices' | 'decrees';

function apiMessage(err: unknown): string | undefined {
  return (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
}

/**
 * Checks required form fields before anything is sent. The upload forms' Save
 * buttons are plain buttons, so the browser's `required` validation never runs.
 * Returns false (and shows a toast) when something is missing.
 */
export function checkRequired(fields: Array<[label: string, value: unknown]>): boolean {
  const missing = fields
    .filter(([, v]) => v === undefined || v === null || String(v).trim() === '')
    .map(([label]) => label);
  if (missing.length) {
    toast.error(`Please fill in: ${missing.join(', ')}`);
    return false;
  }
  return true;
}

/**
 * Runs the steps after a document record has been created:
 * 1. uploads the PDF (if any). A failure here must NOT look like the whole save
 *    failed, or a retry would create a duplicate record;
 * 2. submits it for review when asked. The API always creates a DRAFT, so
 *    "Submit for review" needs this explicit call.
 *
 * Returns the path to navigate to: the edit page if the PDF upload failed (so it
 * can be attached there), otherwise `doneTo`.
 */
export async function finishDocumentSave(opts: {
  id: string;
  collection: Collection;
  editPath: string;
  doneTo: string;
  status: 'DRAFT' | 'UNDER_REVIEW';
  uploadPdf?: () => Promise<unknown>;
}): Promise<string> {
  // The record exists whatever happens below, so cached lists are stale either way.
  try {
    return await runSaveSteps(opts);
  } finally {
    refreshAfterDocumentChange();
  }
}

async function runSaveSteps(opts: {
  id: string;
  collection: Collection;
  editPath: string;
  doneTo: string;
  status: 'DRAFT' | 'UNDER_REVIEW';
  uploadPdf?: () => Promise<unknown>;
}): Promise<string> {
  if (opts.uploadPdf) {
    try {
      await opts.uploadPdf();
    } catch (err) {
      toast.error(
        `Saved as a draft, but the PDF upload failed${apiMessage(err) ? `: ${apiMessage(err)}` : ''}. ` +
          'Attach the PDF from this edit page.',
      );
      return opts.editPath;
    }
  }
  if (opts.status === 'UNDER_REVIEW') {
    try {
      await apiClient.put(`/editor/${opts.collection}/${opts.id}/submit`);
    } catch (err) {
      toast.warning(
        `Saved as a draft, but submitting for review failed${apiMessage(err) ? `: ${apiMessage(err)}` : ''}. ` +
          'You can submit it from the dashboard.',
      );
      return opts.doneTo;
    }
  }
  toast.success(opts.status === 'UNDER_REVIEW' ? 'Saved and submitted for review' : 'Saved as draft');
  return opts.doneTo;
}

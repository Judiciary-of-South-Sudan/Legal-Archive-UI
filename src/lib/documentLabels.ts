export const VERIFICATION_STATUS: Record<string, { label: string; cls: string }> = {
  DRAFT:        { label: 'Draft',        cls: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300' },
  UNDER_REVIEW: { label: 'Under review', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300' },
  PUBLISHED:    { label: 'Published',    cls: 'bg-green-100 text-green-700 dark:bg-green-950/50 dark:text-green-300' },
};

/** Review status of a record (Draft / Under review / Published); records saved before review existed count as Draft. */
export function verificationLabel(status?: string | null): string {
  return VERIFICATION_STATUS[status ?? 'DRAFT']?.label ?? status ?? 'Draft';
}

/** The file name at the end of a stored PDF's path or URL. */
export function pdfNameFromUrl(url: string): string {
  const path = url.split(/[?#]/)[0];
  const last = path.split('/').filter(Boolean).pop() ?? url;
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

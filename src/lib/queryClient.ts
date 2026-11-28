import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 5 * 60 * 1000,
    },
  },
});

/**
 * Call after creating, editing or submitting a document. Lists (review queue,
 * drafts, stats, browse pages, search) are cached for 5 minutes, so without this
 * a just-submitted document is missing from the dashboard until the cache expires.
 * Marks everything stale: only queries on screen refetch now, the rest on next view.
 */
export function refreshAfterDocumentChange(): void {
  void queryClient.invalidateQueries();
}

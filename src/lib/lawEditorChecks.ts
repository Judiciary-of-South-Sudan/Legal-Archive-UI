import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import apiClient from '@/lib/apiClient';
import type { ApiResponse } from '@/types/api';

/** Starting categories, so the list is useful before many records exist. */
export const DEFAULT_LAW_CATEGORIES = [
  'Administrative',
  'Civil',
  'Commercial',
  'Constitutional',
  'Criminal',
  'Family',
  'Finance',
  'Human Rights',
  'Judicial',
  'Labour',
  'Land',
  'Peace Agreement',
];

/** Merges category lists, dropping blanks and case-insensitive repeats (the first spelling wins), sorted. */
export function mergeCategories(...lists: (readonly string[] | undefined)[]): string[] {
  const seen = new Map<string, string>();
  for (const list of lists) {
    for (const raw of list ?? []) {
      const c = raw.trim();
      if (c && !seen.has(c.toLowerCase())) seen.set(c.toLowerCase(), c);
    }
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

/** The listed spelling of {@code value} when it matches one ignoring case, else the value trimmed. */
export function snapToCategory(value: string, categories: readonly string[]): string {
  const v = value.trim();
  return categories.find(c => c.toLowerCase() === v.toLowerCase()) ?? v;
}

/** Every law category in use (drafts included) plus the defaults. */
export function useLawCategories(): string[] {
  const { data } = useQuery({
    queryKey: ['editor', 'law-categories'],
    queryFn: async () => (await apiClient.get<ApiResponse<string[]>>('/editor/laws/categories')).data.data ?? [],
    staleTime: 5 * 60 * 1000,
  });
  return mergeCategories(data, DEFAULT_LAW_CATEGORIES);
}

export interface TitleMatch {
  id: string;
  title: string;
  year?: number;
  verificationStatus?: string;
}

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

/** Other laws, of any review status, whose title equals {@code title} ignoring case and outer spaces. */
export function useLawTitleMatches(title: string, excludeId?: string): TitleMatch[] {
  const debounced = useDebounced(title.trim(), 400);
  const { data } = useQuery({
    queryKey: ['editor', 'law-title-matches', debounced.toLowerCase(), excludeId ?? ''],
    queryFn: async () =>
      (await apiClient.get<ApiResponse<TitleMatch[]>>('/editor/laws/title-matches', {
        params: { title: debounced, excludeId },
      })).data.data ?? [],
    enabled: debounced.length >= 3,
    staleTime: 30 * 1000,
  });
  // Ignore results for a title the user has since changed.
  return debounced === title.trim() ? data ?? [] : [];
}

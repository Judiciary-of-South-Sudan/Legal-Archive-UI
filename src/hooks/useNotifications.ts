import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import apiClient from '@/lib/apiClient';
import type { AppNotification } from '@/lib/notifications';

const NOTIFICATIONS_KEY = ['notifications'] as const;

/** Unread badge count. Polls lightly (only a number) and refreshes when the tab regains focus. */
export function useUnreadCount(enabled: boolean) {
  return useQuery<number>({
    queryKey: [...NOTIFICATIONS_KEY, 'unread'],
    queryFn: () => apiClient.get('/notifications/unread-count').then(r => r.data?.data?.count ?? 0),
    enabled,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useNotificationList(size: number, enabled = true) {
  return useQuery<AppNotification[]>({
    queryKey: [...NOTIFICATIONS_KEY, 'list', size],
    queryFn: () => apiClient.get('/notifications', { params: { size } }).then(r => r.data?.data?.content ?? []),
    enabled,
  });
}

export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.post(`/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY }),
  });
}

export function useMarkAllRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.post('/notifications/read-all'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY }),
  });
}

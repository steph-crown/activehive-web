import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notificationsApi } from "./api";
import type { NotificationsResponse } from "../types";

const POLL_INTERVAL_MS = 60_000;

export const notificationsQueryKeys = {
  all: ["notifications"] as const,
  list: () => [...notificationsQueryKeys.all, "list"] as const,
  unreadCount: () => [...notificationsQueryKeys.all, "unread-count"] as const,
};

export const useUnreadCountQuery = () =>
  useQuery({
    queryKey: notificationsQueryKeys.unreadCount(),
    queryFn: () => notificationsApi.unreadCount(),
    refetchInterval: POLL_INTERVAL_MS,
    select: (data) => data.unreadCount,
  });

export const useNotificationsQuery = (enabled: boolean) =>
  useQuery<NotificationsResponse>({
    queryKey: notificationsQueryKeys.list(),
    queryFn: () => notificationsApi.list({ limit: 20 }),
    enabled,
  });

export const useMarkNotificationReadMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: notificationsQueryKeys.all }),
  });
};

export const useMarkAllNotificationsReadMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: notificationsQueryKeys.all }),
  });
};

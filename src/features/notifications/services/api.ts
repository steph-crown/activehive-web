import { apiClient } from "@/lib/api-client";
import type { NotificationsResponse, UserNotification } from "../types";

const basePath = "/api/notifications";

export const notificationsApi = {
  list: (params?: { limit?: number; offset?: number; isRead?: boolean }): Promise<NotificationsResponse> =>
    apiClient.get<NotificationsResponse>(basePath, { params }),
  unreadCount: (): Promise<{ unreadCount: number }> =>
    apiClient.get<{ unreadCount: number }>(`${basePath}/unread-count`),
  markRead: (id: string): Promise<UserNotification> =>
    apiClient.patch<UserNotification>(`${basePath}/${id}/read`),
  markAllRead: (): Promise<{ count: number }> =>
    apiClient.patch<{ count: number }>(`${basePath}/mark-all-read`),
};

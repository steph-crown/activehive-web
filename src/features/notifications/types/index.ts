export type UserNotification = {
  id: string;
  type: string;
  title: string;
  message: string;
  actionUrl?: string | null;
  priority?: string;
  isRead: boolean;
  readAt?: string | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
};

/** GET /api/notifications */
export type NotificationsResponse = {
  notifications: UserNotification[];
  total: number;
  unreadCount: number;
};

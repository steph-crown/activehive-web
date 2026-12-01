import { apiClient } from "@/lib/api-client";
import type {
  Announcement,
  CreateAnnouncementPayload,
  UpdateAnnouncementPayload,
} from "../types";

const basePath = "/api/gym-owner/announcements";

export const announcementsApi = {
  list: (): Promise<Announcement[]> => apiClient.get<Announcement[]>(basePath),
  create: (payload: CreateAnnouncementPayload): Promise<Announcement> =>
    apiClient.post<Announcement>(basePath, payload),
  update: (id: string, payload: UpdateAnnouncementPayload): Promise<Announcement> =>
    apiClient.patch<Announcement>(`${basePath}/${id}`, payload),
  remove: (id: string): Promise<{ success: boolean }> =>
    apiClient.delete<{ success: boolean }>(`${basePath}/${id}`),
};

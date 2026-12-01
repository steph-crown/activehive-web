import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { announcementsApi } from "./api";
import type {
  Announcement,
  CreateAnnouncementPayload,
  UpdateAnnouncementPayload,
} from "../types";

export const announcementsQueryKeys = {
  all: ["announcements"] as const,
  list: () => [...announcementsQueryKeys.all, "list"] as const,
};

export const useAnnouncementsQuery = () =>
  useQuery<Announcement[]>({
    queryKey: announcementsQueryKeys.list(),
    queryFn: () => announcementsApi.list(),
  });

export const useCreateAnnouncementMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAnnouncementPayload) =>
      announcementsApi.create(payload),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: announcementsQueryKeys.all }),
  });
};

export const useUpdateAnnouncementMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateAnnouncementPayload }) =>
      announcementsApi.update(id, payload),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: announcementsQueryKeys.all }),
  });
};

export const useDeleteAnnouncementMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => announcementsApi.remove(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: announcementsQueryKeys.all }),
  });
};

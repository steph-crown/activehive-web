import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export type RecipientType =
  | "all_members"
  | "active_members"
  | "inactive_members"
  | "new_members";

export type CampaignStatus =
  | "draft"
  | "scheduled"
  | "sending"
  | "sent"
  | "paused"
  | "cancelled"
  | "failed";

export type Campaign = {
  id: string;
  name: string;
  subject: string;
  status: CampaignStatus;
  recipientType: RecipientType;
  totalRecipients: number;
  sentCount: number;
  openedCount: number;
  scheduledAt?: string | null;
  sentAt?: string | null;
  createdAt?: string;
};

export type CreateCampaignPayload = {
  name: string;
  subject: string;
  content: string;
  recipientType: RecipientType;
};

const path = "/api/gym-owner/email-campaigns";
const keys = { all: ["email-campaigns"] as const };

export const useCampaignsQuery = () =>
  useQuery({
    queryKey: keys.all,
    queryFn: () =>
      apiClient.get<{ data: Campaign[] }>(path, { params: { limit: 50 } }),
  });

export const useCreateCampaignMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateCampaignPayload) =>
      apiClient.post<Campaign>(path, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.all }),
  });
};

export const useSendCampaignMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.post<unknown>(`${path}/${id}/send`),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.all }),
  });
};

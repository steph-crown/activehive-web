import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export type RecipientType =
  | "all_members"
  | "active_members"
  | "inactive_members"
  | "new_members"
  | "expiring_soon";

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
  content?: string;
  recipientFilters?: { expiringWithinDays?: number } | null;
};

export type CreateCampaignPayload = {
  name: string;
  subject: string;
  content: string;
  recipientType: RecipientType;
  recipientFilters?: { expiringWithinDays?: number };
};

export type UpdateCampaignPayload = Partial<CreateCampaignPayload>;

export type CampaignPreview = {
  subject: string;
  html: string;
  text: string | null;
  recipientCount: number;
  sampleRecipient: { firstName: string; lastName: string };
};

export type CampaignRecipient = {
  id: string;
  email: string;
  status: "sent" | "failed";
  error: string | null;
  sentAt: string | null;
};

export type SendCampaignResponse = {
  status: CampaignStatus;
  totalRecipients: number;
  sentCount: number;
  message?: string;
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
    mutationFn: (id: string) =>
      apiClient.post<SendCampaignResponse>(`${path}/${id}/send`),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.all }),
  });
};

export const useUpdateCampaignMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateCampaignPayload }) =>
      apiClient.patch<unknown>(`${path}/${id}`, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.all }),
  });
};

export const useDeleteCampaignMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete<unknown>(`${path}/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.all }),
  });
};

export const useCancelCampaignMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.post<unknown>(`${path}/${id}/cancel`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.all }),
  });
};

export const useSendTestCampaignMutation = () =>
  useMutation({
    mutationFn: (id: string) =>
      apiClient.post<{ message: string }>(`${path}/${id}/test`),
  });

export const useCampaignPreviewQuery = (id: string | null) =>
  useQuery({
    queryKey: [...keys.all, "preview", id] as const,
    queryFn: () => apiClient.get<CampaignPreview>(`${path}/${id}/preview`),
    enabled: Boolean(id),
  });

export const useCampaignRecipientsQuery = (id: string | null, page: number) =>
  useQuery({
    queryKey: [...keys.all, "recipients", id, page] as const,
    queryFn: () =>
      apiClient.get<{
        data: CampaignRecipient[];
        pagination: { page: number; limit: number; total: number; totalPages: number };
      }>(`${path}/${id}/recipients`, { params: { page, limit: 20 } }),
    enabled: Boolean(id),
  });

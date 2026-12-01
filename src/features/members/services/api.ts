import { apiClient } from "@/lib/api-client";
import { normalizeGymMemberDetail } from "../lib/normalize-member-detail";
import type {
  AssignPlanPayload,
  AssignPlanResponse,
  MemberDocumentEntry,
  RecordPaymentPayload,
  RecordPaymentResponse,
  CreateMemberPayload,
  CreateMemberResponse,
  GymMemberDetail,
  GymMemberDetailApiResponse,
  MemberSubscription,
  MemberSuspensionResponse,
  ResendInvitationResponse,
  UpdateMemberPayload,
  UpdateMemberResponse,
} from "../types";

const membersPath = "/api/gym-owner/dashboard/members/with-payment";
const memberActionsPath = "/api/gym-owner/dashboard/members";
const subscriptionsMembersPath = "/api/gym-owner/subscriptions/members";

export const membersApi = {
  getMembers: (params?: { locationId?: string; search?: string }): Promise<MemberSubscription[]> => {
    const q: Record<string, string> = {};
    if (params?.locationId) q.locationId = params.locationId;
    if (params?.search?.trim()) q.search = params.search.trim();
    return apiClient.get<MemberSubscription[]>(subscriptionsMembersPath, { params: q });
  },
  getMemberById: async (
    routeId: string,
  ): Promise<GymMemberDetail> => {
    const raw = await apiClient.get<GymMemberDetailApiResponse>(
      `/api/gym-owner/members/${routeId}`,
    );
    return normalizeGymMemberDetail(raw, routeId);
  },
  createMember: (
    payload: CreateMemberPayload
  ): Promise<CreateMemberResponse> =>
    apiClient.post<CreateMemberResponse>(membersPath, payload),
  updateMember: (
    memberId: string,
    payload: UpdateMemberPayload,
  ): Promise<UpdateMemberResponse> =>
    apiClient.patch<UpdateMemberResponse>(`${memberActionsPath}/${memberId}`, payload),
  suspendMember: (
    memberId: string,
    reason?: string,
  ): Promise<MemberSuspensionResponse> =>
    apiClient.post<MemberSuspensionResponse>(
      `${memberActionsPath}/${memberId}/suspend`,
      reason ? { reason } : {},
    ),
  reactivateMember: (memberId: string): Promise<MemberSuspensionResponse> =>
    apiClient.post<MemberSuspensionResponse>(
      `${memberActionsPath}/${memberId}/reactivate`,
    ),
  exportMembers: (params?: { locationId?: string; search?: string }): Promise<Blob> =>
    apiClient.getBlob("/api/gym-owner/members/export", {
      params: {
        ...(params?.locationId ? { locationId: params.locationId } : {}),
        ...(params?.search?.trim() ? { search: params.search.trim() } : {}),
      },
    }),
  listDocuments: (memberId: string): Promise<MemberDocumentEntry[]> =>
    apiClient.get<MemberDocumentEntry[]>(`/api/gym-owner/members/${memberId}/documents`),
  uploadDocument: (
    memberId: string,
    payload: { file: File; label: string },
  ): Promise<MemberDocumentEntry> => {
    const body = new FormData();
    body.append("file", payload.file);
    body.append("label", payload.label);
    return apiClient.post<MemberDocumentEntry>(
      `/api/gym-owner/members/${memberId}/documents`,
      body,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
  },
  deleteDocument: (memberId: string, documentId: string): Promise<{ message: string }> =>
    apiClient.delete<{ message: string }>(
      `/api/gym-owner/members/${memberId}/documents/${documentId}`,
    ),
  assignPlan: (memberId: string, payload: AssignPlanPayload): Promise<AssignPlanResponse> =>
    apiClient.post<AssignPlanResponse>(
      `/api/gym-owner/members/${memberId}/assign-plan`,
      payload,
    ),
  recordPayment: (
    subscriptionId: string,
    payload: RecordPaymentPayload,
  ): Promise<RecordPaymentResponse> =>
    apiClient.post<RecordPaymentResponse>(
      `/api/gym-owner/subscriptions/${subscriptionId}/record-payment`,
      payload,
    ),
  resendInvitation: (memberId: string): Promise<ResendInvitationResponse> =>
    apiClient.post<ResendInvitationResponse>(
      "/api/gym-owner/dashboard/members/resend-invitation",
      { memberId },
    ),
};

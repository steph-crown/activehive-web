import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { membersApi } from "./api";
import type {
  AssignPlanPayload,
  RecordPaymentPayload,
  CreateMemberPayload,
  GymMemberDetail,
  MemberSubscription,
  UpdateMemberPayload,
} from "../types";

export const membersQueryKeys = {
  all: ["members"] as const,
  list: (locationId?: string, search?: string) =>
    [...membersQueryKeys.all, "list", locationId ?? null, search ?? null] as const,
  detail: (memberId: string) =>
    [...membersQueryKeys.all, "detail", memberId] as const,
};

export const useMembersQuery = (
  locationId?: string,
  options?: { enabled?: boolean; search?: string },
) =>
  useQuery<MemberSubscription[]>({
    queryKey: membersQueryKeys.list(locationId, options?.search),
    queryFn: () => membersApi.getMembers({ locationId, search: options?.search }),
    enabled: options?.enabled ?? true,
  });

export const useMemberByIdQuery = (memberId: string | undefined) =>
  useQuery<GymMemberDetail>({
    queryKey: membersQueryKeys.detail(memberId ?? ""),
    queryFn: () => membersApi.getMemberById(memberId!),
    enabled: Boolean(memberId),
  });

export const useCreateMemberMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateMemberPayload) =>
      membersApi.createMember(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: membersQueryKeys.all,
      });
    },
  });
};

export const useResendInvitationMutation = () =>
  useMutation({
    mutationFn: (memberId: string) => membersApi.resendInvitation(memberId),
  });

export const useUpdateMemberMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      memberId,
      payload,
    }: {
      memberId: string;
      payload: UpdateMemberPayload;
    }) => membersApi.updateMember(memberId, payload),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: membersQueryKeys.all }),
  });
};

export const useSuspendMemberMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, reason }: { memberId: string; reason?: string }) =>
      membersApi.suspendMember(memberId, reason),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: membersQueryKeys.all }),
  });
};

export const useReactivateMemberMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (memberId: string) => membersApi.reactivateMember(memberId),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: membersQueryKeys.all }),
  });
};

export const useAssignPlanMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, payload }: { memberId: string; payload: AssignPlanPayload }) =>
      membersApi.assignPlan(memberId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: membersQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
    },
  });
};

export const useRecordPaymentMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      subscriptionId,
      payload,
    }: {
      subscriptionId: string;
      payload: RecordPaymentPayload;
    }) => membersApi.recordPayment(subscriptionId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: membersQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
      void queryClient.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
};

export const useUploadMemberDocumentMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, file, label }: { memberId: string; file: File; label: string }) =>
      membersApi.uploadDocument(memberId, { file, label }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: membersQueryKeys.all }),
  });
};

export const useDeleteMemberDocumentMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, documentId }: { memberId: string; documentId: string }) =>
      membersApi.deleteDocument(memberId, documentId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: membersQueryKeys.all }),
  });
};

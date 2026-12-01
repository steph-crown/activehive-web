import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { membersApi } from "./api";
import type {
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

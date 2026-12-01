import { useMutation, useQueryClient } from "@tanstack/react-query";
import { trainersApi } from "./api";
import { trainersQueryKeys } from "./queries";
import type {
  AssignTrainerToMemberPayload,
  CreateTrainerPayload,
  ReassignTrainerPayload,
  UpdateTrainerPayload,
} from "../types";

export const useCreateTrainerMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateTrainerPayload) => trainersApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: trainersQueryKeys.all });
    },
  });
};

export const useAssignTrainerToMemberMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: AssignTrainerToMemberPayload) =>
      trainersApi.assignTrainer(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: trainersQueryKeys.all });
    },
  });
};

export const useUpdateTrainerMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      details,
      addLocationIds,
      removeLocationIds,
    }: {
      id: string;
      details: UpdateTrainerPayload;
      addLocationIds: string[];
      removeLocationIds: string[];
    }) => {
      await trainersApi.update(id, details);
      // Add before removing, so the trainer never has no location in between.
      if (addLocationIds.length) {
        await trainersApi.addLocations(id, addLocationIds);
      }
      if (removeLocationIds.length) {
        await trainersApi.removeLocations(id, removeLocationIds);
      }
    },
    // Part of the change may have saved even if a later step failed.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: trainersQueryKeys.all });
    },
  });
};

export const useResendTrainerInvitationMutation = () =>
  useMutation({
    mutationFn: (id: string) => trainersApi.resendInvitation(id),
  });

export const useUnassignTrainerMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (assignmentId: string) => trainersApi.unassign(assignmentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: trainersQueryKeys.all });
    },
  });
};

export const useReassignTrainerMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: ReassignTrainerPayload) =>
      trainersApi.reassign(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: trainersQueryKeys.all });
    },
  });
};

export const useSetTrainerSuspendedMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, suspended }: { id: string; suspended: boolean }) =>
      suspended ? trainersApi.suspend(id) : trainersApi.activate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: trainersQueryKeys.all });
    },
  });
};

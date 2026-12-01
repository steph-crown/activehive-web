import { useMutation, useQueryClient } from "@tanstack/react-query";
import { checkInsApi } from "./api";
import { checkInsQueryKeys } from "./queries";
import { membersQueryKeys } from "@/features/members/services/queries";
import type { CreateCheckInPayload } from "../types";

export const useCreateCheckInMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateCheckInPayload) => checkInsApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: checkInsQueryKeys.all });
      // Member detail shows its own check-in history.
      queryClient.invalidateQueries({ queryKey: membersQueryKeys.all });
    },
  });
};

export const useCheckOutMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => checkInsApi.checkOut(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: checkInsQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: membersQueryKeys.all });
    },
  });
};

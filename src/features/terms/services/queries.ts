import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { termsApi } from "./api";
import type {
  CreateTermsPayload,
  TermsDetail,
  TermsListResponse,
} from "../types";

export const termsQueryKeys = {
  all: ["terms"] as const,
  list: () => [...termsQueryKeys.all, "list"] as const,
  detail: (id: string) => [...termsQueryKeys.all, "detail", id] as const,
};

export const useTermsListQuery = () =>
  useQuery<TermsListResponse>({
    queryKey: termsQueryKeys.list(),
    queryFn: () => termsApi.list({ limit: 100 }),
  });

export const useTermsDetailQuery = (id: string | null) =>
  useQuery<TermsDetail>({
    queryKey: termsQueryKeys.detail(id ?? ""),
    queryFn: () => termsApi.getById(id!),
    enabled: Boolean(id),
  });

export const useCreateTermsMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateTermsPayload) => termsApi.create(payload),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: termsQueryKeys.all }),
  });
};

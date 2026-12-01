import { apiClient } from "@/lib/api-client";
import type {
  CreateTermsPayload,
  CreateTermsResponse,
  TermsDetail,
  TermsListResponse,
  TermsType,
} from "../types";

const basePath = "/api/gym-owner/terms";

export const termsApi = {
  list: (params?: { type?: TermsType; limit?: number }): Promise<TermsListResponse> =>
    apiClient.get<TermsListResponse>(basePath, { params }),
  getById: (id: string): Promise<TermsDetail> =>
    apiClient.get<TermsDetail>(`${basePath}/${id}`),
  create: (payload: CreateTermsPayload): Promise<CreateTermsResponse> =>
    apiClient.post<CreateTermsResponse>(basePath, payload),
};

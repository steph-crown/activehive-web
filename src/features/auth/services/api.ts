import { apiClient } from "@/lib/api-client";
import type {
  AuthCredentials,
  AuthResponse,
  ForgotPasswordPayload,
  InvitedAccountType,
  ResetPasswordPayload,
  SetupPasswordPayload,
} from "../types";

const basePath = "/api/auth";

const setupPasswordPaths: Record<InvitedAccountType, string> = {
  staff: "/api/staff/setup-password",
  trainer: `${basePath}/trainer/setup-password`,
  member: `${basePath}/member/setup-password`,
};

export const authApi = {
  login: (payload: AuthCredentials): Promise<AuthResponse> =>
    apiClient.post<AuthResponse>(`${basePath}/login`, payload),
  logout: (refreshToken: string): Promise<unknown> =>
    apiClient.post<unknown>(`${basePath}/logout`, { refreshToken }),
  forgotPassword: (payload: ForgotPasswordPayload): Promise<unknown> =>
    apiClient.post<unknown>(`${basePath}/forgot-password`, payload),
  resetPassword: (payload: ResetPasswordPayload): Promise<unknown> =>
    apiClient.post<unknown>(`${basePath}/reset-password`, payload),
  setupPassword: (
    accountType: InvitedAccountType,
    payload: SetupPasswordPayload,
  ): Promise<{ message: string }> =>
    apiClient.post<{ message: string }>(setupPasswordPaths[accountType], payload),
};

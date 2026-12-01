import { apiClient } from "@/lib/api-client";

export type PermissionsResponse = {
  role: string;
  permissions: string[];
};

export const accessApi = {
  getMyPermissions: (): Promise<PermissionsResponse> =>
    apiClient.get<PermissionsResponse>("/api/profile/permissions"),
};

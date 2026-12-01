import { useQuery } from "@tanstack/react-query";
import { accessApi, type PermissionsResponse } from "./api";

export const accessQueryKeys = {
  all: ["access"] as const,
  permissions: () => [...accessQueryKeys.all, "permissions"] as const,
};

export const useMyPermissionsQuery = (enabled: boolean) =>
  useQuery<PermissionsResponse>({
    queryKey: accessQueryKeys.permissions(),
    queryFn: () => accessApi.getMyPermissions(),
    enabled,
  });

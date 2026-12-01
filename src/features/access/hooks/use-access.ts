import { useCallback, useMemo } from "react";
import { useProfileQuery } from "@/features/profile/services/queries";
import { useAuthStore } from "@/store/auth.store";
import { useMyPermissionsQuery } from "../services/queries";
import {
  getHomePath,
  satisfiesAccess,
  type AccessRequirement,
} from "../lib/permissions";

const NO_PERMISSIONS: string[] = [];

/** Role and permissions of the signed-in user. */
export function useAccess() {
  const storedRole = useAuthStore((state) => state.user?.role);
  const { data: profile } = useProfileQuery();
  const role = profile?.role ?? storedRole;

  const permissionsQuery = useMyPermissionsQuery(role === "staff");
  const permissions = permissionsQuery.data?.permissions ?? NO_PERMISSIONS;

  const can = useCallback(
    (requirement: AccessRequirement) =>
      satisfiesAccess(requirement, role, permissions),
    [role, permissions],
  );

  const homePath = useMemo(
    () => getHomePath(role, permissions),
    [role, permissions],
  );

  return {
    role,
    isOwner: role === "gym_owner",
    isStaff: role === "staff",
    can,
    homePath,
    isLoading: role === "staff" && permissionsQuery.isLoading,
    isError: role === "staff" && permissionsQuery.isError,
    refetch: permissionsQuery.refetch,
  };
}

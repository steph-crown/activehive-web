import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { staffApi, rolesApi, permissionsApi } from "./api";
import type {
  Staff,
  CreateStaffPayload,
  Role,
  CreateRolePayload,
  UpdateRolePayload,
  Permission,
  CreatePermissionPayload,
  AssignStaffRolePayload,
  AssignLocationsPayload,
  UpdateStaffPayload,
  StaffStatusValue,
} from "../types";

export const staffQueryKeys = {
  all: ["staff"] as const,
  list: () => [...staffQueryKeys.all, "list"] as const,
  detail: (id: string) => [...staffQueryKeys.all, "detail", id] as const,
};

export const rolesQueryKeys = {
  all: ["roles"] as const,
  available: () => [...rolesQueryKeys.all, "available"] as const,
};

export const permissionsQueryKeys = {
  all: ["permissions"] as const,
  available: () => [...permissionsQueryKeys.all, "available"] as const,
};

export const useStaffQuery = () =>
  useQuery<Staff[]>({
    queryKey: staffQueryKeys.list(),
    queryFn: () => staffApi.getStaff(),
  });

export const useCreateStaffMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateStaffPayload) =>
      staffApi.createStaff(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: staffQueryKeys.all,
      });
    },
  });
};

export const useAssignStaffRoleMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      staffId,
      payload,
    }: {
      staffId: string;
      payload: AssignStaffRolePayload;
    }) => staffApi.assignStaffRole(staffId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: staffQueryKeys.all,
      });
    },
  });
};

export const useAssignLocationsMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      staffId,
      payload,
    }: {
      staffId: string;
      payload: AssignLocationsPayload;
    }) => staffApi.assignLocations(staffId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: staffQueryKeys.all,
      });
    },
  });
};

export const useAvailableRolesQuery = () =>
  useQuery<Role[]>({
    queryKey: rolesQueryKeys.available(),
    queryFn: () => rolesApi.getAvailableRoles(),
  });

export const useCreateRoleMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateRolePayload) =>
      rolesApi.createRole(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: rolesQueryKeys.all,
      });
    },
  });
};

export const useUpdateRoleMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateRolePayload }) =>
      rolesApi.updateRole(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rolesQueryKeys.all });
    },
  });
};

export const useAvailablePermissionsQuery = () =>
  useQuery<Permission[]>({
    queryKey: permissionsQueryKeys.available(),
    queryFn: () => permissionsApi.getAvailablePermissions(),
  });

export const useCreatePermissionMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreatePermissionPayload) =>
      permissionsApi.createPermission(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: permissionsQueryKeys.all,
      });
    },
  });
};

export const useResendStaffInvitationMutation = () =>
  useMutation({
    mutationFn: (staffId: string) => staffApi.resendInvitation(staffId),
  });

export const useUpdateStaffMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ staffId, payload }: { staffId: string; payload: UpdateStaffPayload }) =>
      staffApi.updateStaff(staffId, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: staffQueryKeys.all }),
  });
};

export const useSetStaffStatusMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ staffId, status }: { staffId: string; status: StaffStatusValue }) =>
      staffApi.setStaffStatus(staffId, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: staffQueryKeys.all }),
  });
};

export const useDeleteStaffMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (staffId: string) => staffApi.deleteStaff(staffId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: staffQueryKeys.all }),
  });
};

export const useDeleteRoleMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (roleId: string) => rolesApi.deleteRole(roleId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: rolesQueryKeys.all }),
  });
};

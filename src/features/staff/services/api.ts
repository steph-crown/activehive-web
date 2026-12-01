import { apiClient } from "@/lib/api-client";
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

const staffPath = "/api/gym-owner/staff";
const rolesPath = "/api/gym-owner/staff/roles";
const permissionsPath = "/api/gym-owner/staff/permissions";

export const staffApi = {
  getStaff: (): Promise<Staff[]> =>
    apiClient.get<Staff[]>(staffPath),
  createStaff: (payload: CreateStaffPayload): Promise<Staff> =>
    apiClient.post<Staff>(staffPath, payload),
  assignStaffRole: (
    staffId: string,
    payload: AssignStaffRolePayload,
  ): Promise<Staff> =>
    apiClient.patch<Staff>(`${staffPath}/${staffId}/role`, payload),
  resendInvitation: (
    staffId: string,
  ): Promise<{ message: string; emailSent: boolean }> =>
    apiClient.post<{ message: string; emailSent: boolean }>(
      `${staffPath}/${staffId}/resend-invitation`,
    ),
  updateStaff: (staffId: string, payload: UpdateStaffPayload): Promise<Staff> =>
    apiClient.patch<Staff>(`${staffPath}/${staffId}`, payload),
  setStaffStatus: (staffId: string, status: StaffStatusValue): Promise<Staff> =>
    apiClient.patch<Staff>(`${staffPath}/${staffId}/status`, { status }),
  deleteStaff: (staffId: string): Promise<{ message: string }> =>
    apiClient.delete<{ message: string }>(`${staffPath}/${staffId}`),
  assignLocations: (
    staffId: string,
    payload: AssignLocationsPayload
  ): Promise<Staff> =>
    apiClient.patch<Staff>(`${staffPath}/${staffId}/locations`, payload),
};

export const rolesApi = {
  getAvailableRoles: (): Promise<Role[]> =>
    apiClient.get<Role[]>(`${rolesPath}/available`),
  createRole: (payload: CreateRolePayload): Promise<Role> =>
    apiClient.post<Role>(rolesPath, payload),
  updateRole: (id: string, payload: UpdateRolePayload): Promise<Role> =>
    apiClient.patch<Role>(`${rolesPath}/${id}`, payload),
  deleteRole: (id: string): Promise<{ message: string }> =>
    apiClient.delete<{ message: string }>(`${rolesPath}/${id}`),
};

export const permissionsApi = {
  getAvailablePermissions: (): Promise<Permission[]> =>
    apiClient.get<Permission[]>(`${permissionsPath}/available`),
  createPermission: (payload: CreatePermissionPayload): Promise<Permission> =>
    apiClient.post<Permission>(permissionsPath, payload),
};

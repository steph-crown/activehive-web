import {
  PERMISSION_FEATURE_GROUPS,
  type PermissionFeatureGroup,
} from "../constants/permission-groups";
import type { Permission } from "../types";

/**
 * Groups the permissions the API actually offers, using the local list only for
 * grouping and copy, so the picker can't drift from the server.
 */
export function groupAvailablePermissions(
  available: Permission[],
): PermissionFeatureGroup[] {
  const byCode = new Map(available.map((p) => [p.code, p]));

  const groups = PERMISSION_FEATURE_GROUPS.map((group) => ({
    ...group,
    permissions: group.permissions.filter((p) => byCode.delete(p.code)),
  })).filter((group) => group.permissions.length > 0);

  const others = [...byCode.values()].map((p) => ({
    code: p.code,
    name: p.name,
    description: p.description ?? "",
  }));

  return others.length
    ? [...groups, { key: "other", label: "Other", permissions: others }]
    : groups;
}

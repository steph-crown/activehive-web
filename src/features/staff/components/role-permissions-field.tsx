import { useMemo } from "react";
import { QueryError } from "@/components/molecules/query-error";
import { Skeleton } from "@/components/ui/skeleton";
import { groupAvailablePermissions } from "../lib/permission-catalog";
import { useAvailablePermissionsQuery } from "../services";
import { PermissionsSelect } from "./permissions-select";

export function RolePermissionsField({
  value,
  onChange,
  disabled,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}) {
  const { data, isLoading, error, refetch } = useAvailablePermissionsQuery();
  const groups = useMemo(() => groupAvailablePermissions(data ?? []), [data]);

  if (isLoading) return <Skeleton className="h-40 w-full" />;
  if (error) {
    return (
      <QueryError
        title="We couldn't load permissions"
        error={error}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <PermissionsSelect
      groups={groups}
      value={value}
      onChange={onChange}
      disabled={disabled}
    />
  );
}

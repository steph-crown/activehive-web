import { DataTable } from "@/components/molecules/data-table";
import { QueryError } from "@/components/molecules/query-error";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { IconEdit, IconEye, IconPlus, IconTrash } from "@tabler/icons-react";
import { ConfirmDialog } from "@/components/molecules/confirm-dialog";
import { useAccess } from "@/features/access/hooks/use-access";
import { PERMISSIONS } from "@/features/access/lib/permissions";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { type ColumnDef } from "@tanstack/react-table";
import * as React from "react";
import { useAvailableRolesQuery, useDeleteRoleMutation } from "../services";
import type { Role } from "../types";
import { CreateRoleModal } from "./create-role-modal";
import { EditRoleModal } from "./edit-role-modal";
import { ViewRoleDetailsModal } from "./view-role-details-modal";

function PermissionNamesCell({ role }: { role: Role }) {
  const perms = role.permissions ?? [];
  if (perms.length === 0) {
    const n = role.permissionIds?.length ?? 0;
    return (
      <span className="text-muted-foreground text-sm">
        {n > 0 ? `${n} permission(s)` : "—"}
      </span>
    );
  }
  return (
    <div className="max-w-xl min-w-0">
      <div className="overflow-hidden text-ellipsis whitespace-nowrap text-sm">
        {perms.map((p, i) => (
          <React.Fragment key={p.id}>
            {i > 0 ? ", " : null}
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="border-muted-foreground/50 cursor-default border-b border-dotted">
                  {p.name}
                </span>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs">
                {p.description?.trim() || "No description"}
              </TooltipContent>
            </Tooltip>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

export function RolesTab() {
  const [isCreateModalOpen, setIsCreateModalOpen] = React.useState(false);
  const [viewingRole, setViewingRole] = React.useState<Role | null>(null);
  const [detailsOpen, setDetailsOpen] = React.useState(false);
  const [editingRole, setEditingRole] = React.useState<Role | null>(null);
  const [editOpen, setEditOpen] = React.useState(false);
  const { data: roles, isLoading, error, refetch } = useAvailableRolesQuery();
  const { can } = useAccess();
  const canDelete = can(PERMISSIONS.staffRolesDelete);
  const { showSuccess, showError } = useToast();
  const deleteRole = useDeleteRoleMutation();
  const [deletingRole, setDeletingRole] = React.useState<Role | null>(null);

  const confirmDelete = async () => {
    if (!deletingRole) return;
    try {
      await deleteRole.mutateAsync(deletingRole.id);
      showSuccess("Role deleted", `${deletingRole.name} was removed.`);
      setDeletingRole(null);
    } catch (err) {
      // A 409 means staff still hold the role; the API says how many.
      showError("Couldn't delete role", getApiErrorMessage(err, "Please try again."));
      setDeletingRole(null);
    }
  };

  const openDetails = React.useCallback((role: Role) => {
    setViewingRole(role);
    setDetailsOpen(true);
  }, []);

  const openEdit = React.useCallback((role: Role) => {
    setEditingRole(role);
    setEditOpen(true);
  }, []);

  const columns = React.useMemo<ColumnDef<Role>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => (
          <div className="font-medium">{row.getValue("name")}</div>
        ),
      },
      {
        accessorKey: "description",
        header: "Description",
        cell: ({ row }) => {
          const description = row.original.description;
          const text =
            description != null && String(description).trim().length
              ? String(description)
              : null;
          return (
            <div
              className="text-muted-foreground max-w-md truncate text-sm"
              title={text ?? undefined}
            >
              {text ?? "—"}
            </div>
          );
        },
      },
      {
        id: "permissions",
        header: "Permissions",
        cell: ({ row }) => <PermissionNamesCell role={row.original} />,
      },
      {
        id: "actions",
        header: "",
        enableSorting: false,
        size: 128,
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 shrink-0"
              aria-label={`Edit ${row.original.name}`}
              // The API refuses changes to built-in roles.
              disabled={row.original.isSystem}
              onClick={() => openEdit(row.original)}
            >
              <IconEdit className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 shrink-0"
              aria-label={`View ${row.original.name}`}
              onClick={() => openDetails(row.original)}
            >
              <IconEye className="size-4" />
            </Button>
            {canDelete && !row.original.isSystem ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8 shrink-0"
                aria-label={`Delete ${row.original.name}`}
                onClick={() => setDeletingRole(row.original)}
              >
                <IconTrash className="size-4" />
              </Button>
            ) : null}
          </div>
        ),
      },
    ],
    [openDetails, openEdit, canDelete],
  );

  const handleModalSuccess = () => {
    void refetch();
  };

  return (
    <TooltipProvider delayDuration={250}>
      <>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-semibold">Role List</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Create and maintain role definitions for staff.
            </p>
          </div>
          <Button onClick={() => setIsCreateModalOpen(true)}>
            <IconPlus className="h-4 w-4" />
            Create Role
          </Button>
        </div>

        {error ? (
          <QueryError
            title="We couldn't load roles"
            error={error}
            onRetry={() => void refetch()}
          />
        ) : (
          <DataTable
            data={roles || []}
            columns={columns}
            enableTabs={false}
            getRowId={(row) => row.id}
            emptyMessage="No roles found."
            isLoading={isLoading}
          />
        )}

        <CreateRoleModal
          open={isCreateModalOpen}
          onOpenChange={setIsCreateModalOpen}
          onSuccess={handleModalSuccess}
        />

        <ViewRoleDetailsModal
          role={viewingRole}
          open={detailsOpen}
          onOpenChange={(open) => {
            setDetailsOpen(open);
            if (!open) setViewingRole(null);
          }}
        />

        <ConfirmDialog
          open={Boolean(deletingRole)}
          title="Delete role?"
          description={`${deletingRole?.name ?? "This role"} will be removed. A role that staff still hold can't be deleted until they are given another role.`}
          confirmLabel="Delete"
          destructive
          loading={deleteRole.isPending}
          onConfirm={() => void confirmDelete()}
          onClose={() => setDeletingRole(null)}
        />

        <EditRoleModal
          role={editingRole}
          open={editOpen}
          onOpenChange={(open) => {
            setEditOpen(open);
            if (!open) setEditingRole(null);
          }}
          onSuccess={refetch}
        />
      </>
    </TooltipProvider>
  );
}

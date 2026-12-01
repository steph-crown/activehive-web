import { useEffectiveLocationFilter } from "@/hooks/use-selected-location";
import { DataTable } from "@/components/molecules/data-table";
import { TableFilterBar } from "@/components/molecules/table-filter-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DashboardLayout } from "@/features/dashboard/components/dashboard-layout";
import { useLocationsQuery } from "@/features/locations/services";
import { IconPlus, IconDotsVertical } from "@tabler/icons-react";
import { type ColumnDef } from "@tanstack/react-table";
import * as React from "react";
import {
  staffEmail,
  staffFullName,
  staffPhone,
  staffSearchBlob,
  staffDisplayStatus,
  staffStatusVariant,
} from "../lib/staff-display";
import { useAccess } from "@/features/access/hooks/use-access";
import { PERMISSIONS } from "@/features/access/lib/permissions";
import { ConfirmDialog } from "@/components/molecules/confirm-dialog";
import { EditStaffModal } from "./edit-staff-modal";
import { QueryError } from "@/components/molecules/query-error";
import {
  useStaffQuery,
  useResendStaffInvitationMutation,
  useSetStaffStatusMutation,
  useDeleteStaffMutation,
} from "../services";
import type { StaffStatusValue } from "../types";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import type { Staff } from "../types";
import { CreateStaffModal } from "./create-staff-modal";
import { ChangeRoleModal } from "./change-role-modal";
import { AssignLocationsModal } from "./assign-locations-modal";
import { ViewStaffModal } from "./view-staff-modal";
import { formatDisplayDate, localCalendarDateKey } from "@/lib/display-datetime";

const staffColumns: ColumnDef<Staff>[] = [
  {
    id: "name",
    header: "Name",
    cell: ({ row }) => (
      <div className="font-medium">{staffFullName(row.original)}</div>
    ),
  },
  {
    id: "email",
    header: "Email",
    cell: ({ row }) => (
      <div className="text-sm">{staffEmail(row.original) || "—"}</div>
    ),
  },
  {
    id: "phone",
    header: "Phone",
    cell: ({ row }) => (
      <div className="text-sm">{staffPhone(row.original) || "—"}</div>
    ),
  },
  {
    accessorKey: "department",
    header: "Department",
    cell: ({ row }) => (
      <div className="text-sm">{row.getValue("department")}</div>
    ),
  },
  {
    accessorKey: "role",
    header: "Role",
    cell: ({ row }) => {
      const role = row.original.role;
      return <div className="text-sm">{role?.name || "N/A"}</div>;
    },
  },
  {
    accessorKey: "locations",
    header: "Locations",
    cell: ({ row }) => {
      const locations = row.original.locations;
      if (!locations || locations.length === 0) {
        return (
          <div className="text-sm text-muted-foreground">No locations</div>
        );
      }
      return (
        <div className="flex flex-wrap gap-1">
          {locations.slice(0, 2).map((loc) => (
            <Badge key={loc.id} variant="secondary" className="text-xs">
              {loc.locationName}
            </Badge>
          ))}
          {locations.length > 2 && (
            <Badge variant="outline" className="text-xs">
              +{locations.length - 2} more
            </Badge>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "hireDate",
    header: "Hire Date",
    cell: ({ row }) => (
      <div className="text-sm">{formatDisplayDate(row.getValue("hireDate"))}</div>
    ),
  },
  {
    id: "status",
    header: "Status",
    cell: ({ row }) => {
      const status = staffDisplayStatus(row.original);
      return (
        <Badge variant={staffStatusVariant(status)} className="capitalize">
          {status}
        </Badge>
      );
    },
  },
];

export function StaffPage() {
  const { showSuccess, showError } = useToast();
  const resendInvitation = useResendStaffInvitationMutation();
  const setStatus = useSetStaffStatusMutation();
  const deleteStaff = useDeleteStaffMutation();
  const { can } = useAccess();
  const canEdit = can(PERMISSIONS.staffUsersEdit);
  const canDelete = can(PERMISSIONS.staffUsersDelete);
  const [isEditOpen, setIsEditOpen] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<Staff | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = React.useState(false);
  const [selectedStaff, setSelectedStaff] = React.useState<Staff | null>(null);
  const [isChangeRoleOpen, setIsChangeRoleOpen] = React.useState(false);
  const [isAssignLocationsOpen, setIsAssignLocationsOpen] =
    React.useState(false);
  const [isViewStaffOpen, setIsViewStaffOpen] = React.useState(false);
  const [localLocationFilter, setLocationFilter] = React.useState("all");
  const locationFilter = useEffectiveLocationFilter(
    localLocationFilter,
  );
  const [searchQuery, setSearchQuery] = React.useState("");
  const [dateFilter, setDateFilter] = React.useState("");
  const { data: locations, isLoading: locationsLoading } = useLocationsQuery();
  const { data: allStaff, isLoading, error, refetch } = useStaffQuery();

  const effectiveLocationId =
    locationFilter === "all" ? undefined : locationFilter;

  // Filter staff client-side based on location
  const staff = React.useMemo(() => {
    if (!allStaff) return [];
    let rows = allStaff;
    if (effectiveLocationId) {
      rows = rows.filter((s) =>
        s.locations?.some((loc) => loc.id === effectiveLocationId),
      );
    }

    const normalizedSearch = searchQuery.trim().toLowerCase();
    if (normalizedSearch) {
      rows = rows.filter((s) =>
        staffSearchBlob(s).includes(normalizedSearch),
      );
    }

    if (dateFilter) {
      const selectedKey = localCalendarDateKey(`${dateFilter}T12:00:00`);
      rows = rows.filter((s) => {
        const rowKey = localCalendarDateKey(s.hireDate);
        return (
          selectedKey != null && rowKey != null && rowKey === selectedKey
        );
      });
    }

    return rows;
  }, [allStaff, dateFilter, effectiveLocationId, searchQuery]);

  const handleModalSuccess = () => {
    refetch();
    setIsCreateModalOpen(false);
  };

  const handleChangeRole = (staffMember: Staff) => {
    setSelectedStaff(staffMember);
    setIsChangeRoleOpen(true);
  };

  const handleResendInvitation = async (staffMember: Staff) => {
    try {
      const result = await resendInvitation.mutateAsync(staffMember.id);
      if (result.emailSent) {
        showSuccess("Invitation sent", result.message);
      } else {
        showError("Invitation not sent", result.message);
      }
    } catch (error) {
      showError(
        "Couldn't resend invitation",
        getApiErrorMessage(error, "Please try again."),
      );
    }
  };

  const handleSetStatus = async (staffMember: Staff, status: StaffStatusValue) => {
    try {
      await setStatus.mutateAsync({ staffId: staffMember.id, status });
      showSuccess(
        "Status updated",
        `${staffFullName(staffMember)} is now ${status}.`,
      );
    } catch (error) {
      showError(
        "Couldn't change status",
        getApiErrorMessage(error, "Please try again."),
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteStaff.mutateAsync(deleteTarget.id);
      showSuccess("Staff deleted", `${staffFullName(deleteTarget)} was removed.`);
      setDeleteTarget(null);
    } catch (error) {
      showError(
        "Couldn't delete staff",
        getApiErrorMessage(error, "Please try again."),
      );
    }
  };

  const handleAssignLocations = (staffMember: Staff) => {
    setSelectedStaff(staffMember);
    setIsAssignLocationsOpen(true);
  };

  const handleViewStaff = (staffMember: Staff) => {
    setSelectedStaff(staffMember);
    setIsViewStaffOpen(true);
  };

  const handleActionSuccess = () => {
    refetch();
    setIsChangeRoleOpen(false);
    setIsAssignLocationsOpen(false);
  };

  // Add actions column
  const columnsWithActions: ColumnDef<Staff>[] = [
    ...staffColumns,
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => {
        const staffMember = row.original;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="data-[state=open]:bg-muted text-muted-foreground flex size-8"
                size="icon"
              >
                <IconDotsVertical className="h-4 w-4" />
                <span className="sr-only">Open menu</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={() => handleViewStaff(staffMember)}>
                View Details
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {canEdit ? (
                <DropdownMenuItem
                  onClick={() => {
                    setSelectedStaff(staffMember);
                    setIsEditOpen(true);
                  }}
                >
                  Edit
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem onClick={() => handleChangeRole(staffMember)}>
                Change role
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleAssignLocations(staffMember)}
              >
                Assign Locations
              </DropdownMenuItem>
              {staffMember.user?.status === "pending" ? (
                <DropdownMenuItem
                  disabled={resendInvitation.isPending}
                  onClick={() => void handleResendInvitation(staffMember)}
                >
                  Resend invitation
                </DropdownMenuItem>
              ) : null}
              {canEdit ? (
                <>
                  <DropdownMenuSeparator />
                  {staffMember.status !== "active" ? (
                    <DropdownMenuItem
                      disabled={setStatus.isPending}
                      onClick={() => void handleSetStatus(staffMember, "active")}
                    >
                      Activate
                    </DropdownMenuItem>
                  ) : null}
                  {staffMember.status !== "inactive" ? (
                    <DropdownMenuItem
                      disabled={setStatus.isPending}
                      onClick={() => void handleSetStatus(staffMember, "inactive")}
                    >
                      Deactivate
                    </DropdownMenuItem>
                  ) : null}
                  {staffMember.status !== "suspended" ? (
                    <DropdownMenuItem
                      disabled={setStatus.isPending}
                      onClick={() => void handleSetStatus(staffMember, "suspended")}
                    >
                      Suspend
                    </DropdownMenuItem>
                  ) : null}
                </>
              ) : null}
              {canDelete ? (
                <DropdownMenuItem
                  className="text-red-600 focus:text-red-600"
                  onClick={() => setDeleteTarget(staffMember)}
                >
                  Delete
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">

        <div className="px-4 lg:px-6 ">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-2xl font-semibold">Staff Members</h2>
              <p className="text-muted-foreground text-sm mt-1">
                Manage your gym staff members and their assignments
              </p>
            </div>
            <Button onClick={() => setIsCreateModalOpen(true)}>
              <IconPlus className="h-4 w-4 " />
              Add Staff
            </Button>
          </div>

          <TableFilterBar
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search staff..."
            locationValue={locationFilter}
            onLocationChange={setLocationFilter}
            locations={(locations ?? []).map((location) => ({
              value: location.id,
              label: location.locationName,
            }))}
            locationDisabled={locationsLoading}
            dateValue={dateFilter}
            onDateChange={setDateFilter}
          />

          {error ? (
            <QueryError
              title="We couldn't load staff"
              error={error}
              onRetry={() => void refetch()}
            />
          ) : (
            <DataTable
              data={staff || []}
              columns={columnsWithActions}
              enableTabs={false}
              getRowId={(row) => row.id}
              emptyMessage="No staff members found."
              isLoading={isLoading}
            />
          )}
        </div>
      </div>

      <CreateStaffModal
        open={isCreateModalOpen}
        onOpenChange={setIsCreateModalOpen}
        onSuccess={handleModalSuccess}
      />

      <ChangeRoleModal
        open={isChangeRoleOpen}
        onOpenChange={setIsChangeRoleOpen}
        staff={selectedStaff}
        onSuccess={handleActionSuccess}
      />

      <AssignLocationsModal
        open={isAssignLocationsOpen}
        onOpenChange={setIsAssignLocationsOpen}
        staff={selectedStaff}
        onSuccess={handleActionSuccess}
      />

      <EditStaffModal
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
        staff={selectedStaff}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete staff member?"
        description={`${deleteTarget ? staffFullName(deleteTarget) : "This person"} will lose access immediately. This can't be undone.`}
        confirmLabel="Delete"
        destructive
        loading={deleteStaff.isPending}
        onConfirm={() => void handleDelete()}
        onClose={() => setDeleteTarget(null)}
      />

      <ViewStaffModal
        open={isViewStaffOpen}
        onOpenChange={setIsViewStaffOpen}
        staff={selectedStaff}
      />
    </DashboardLayout>
  );
}

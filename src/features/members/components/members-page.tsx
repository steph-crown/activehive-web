import { useEffectiveLocationFilter } from "@/hooks/use-selected-location";
import { DataTable } from "@/components/molecules/data-table";
import { TableFilterBar } from "@/components/molecules/table-filter-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DashboardLayout } from "@/features/dashboard/components/dashboard-layout";
import { useLocationsQuery } from "@/features/locations/services";
import { useAccess } from "@/features/access/hooks/use-access";
import { PERMISSIONS } from "@/features/access/lib/permissions";
import { useToast } from "@/hooks/use-toast";
import { QueryError } from "@/components/molecules/query-error";
import {
  IconDots,
  IconEdit,
  IconEye,
  IconPlus,
  IconMailForward,
  IconQrcode,
  IconUserOff,
} from "@tabler/icons-react";
import { Loader2 } from "lucide-react";
import { type ColumnDef } from "@tanstack/react-table";
import * as React from "react";
import { useNavigate } from "react-router-dom";
import { useInstantCheckIn } from "@/features/check-in/hooks/use-instant-check-in";
import { useMembersQuery } from "../services";
import { useResendInvitation } from "./use-resend-invitation";
import type { MemberSubscription } from "../types";
import { formatDisplayDate, localCalendarDateKey } from "@/lib/display-datetime";
import {
  subscriptionMemberEmail,
  subscriptionMemberFullName,
  subscriptionMemberPhone,
  subscriptionLocationName,
  subscriptionPlanName,
  subscriptionSearchBlob,
} from "../lib/subscription-display";

export function MembersPage() {
  const [localLocationFilter, setLocationFilter] = React.useState("all");
  const locationFilter = useEffectiveLocationFilter(
    localLocationFilter,
  );
  const [searchQuery, setSearchQuery] = React.useState("");
  const [dateFilter, setDateFilter] = React.useState("");
  const [suspendTarget, setSuspendTarget] =
    React.useState<MemberSubscription | null>(null);
  const navigate = useNavigate();
  const { showInfo } = useToast();
  const { executeCheckIn, loadingRowIds } = useInstantCheckIn();
  const { can, isOwner } = useAccess();
  const resendInvitation = useResendInvitation();
  const canCheckIn = can(PERMISSIONS.checkInsCreate);
  const { data: locations, isLoading: locationsLoading } = useLocationsQuery();

  const effectiveLocationId =
    locationFilter === "all" ? undefined : locationFilter;

  const {
    data: members,
    isLoading,
    error,
    refetch,
  } = useMembersQuery(effectiveLocationId);

  const membersColumns = React.useMemo<ColumnDef<MemberSubscription>[]>(
    () => [
      {
        accessorKey: "member.firstName",
        header: "Name",
        cell: ({ row }) => (
          <div className="font-medium">
            {subscriptionMemberFullName(row.original.member)}
          </div>
        ),
      },
      {
        accessorKey: "member.email",
        header: "Email",
        cell: ({ row }) => (
          <div className="text-sm">
            {subscriptionMemberEmail(row.original.member)}
          </div>
        ),
      },
      {
        accessorKey: "member.phoneNumber",
        header: "Phone",
        cell: ({ row }) => (
          <div className="text-sm">
            {subscriptionMemberPhone(row.original.member)}
          </div>
        ),
      },
      {
        accessorKey: "membershipPlan.name",
        header: "Membership Plan",
        cell: ({ row }) => (
          <div className="text-sm">
            {subscriptionPlanName(row.original.membershipPlan)}
          </div>
        ),
      },
      {
        accessorKey: "location.locationName",
        header: "Location",
        cell: ({ row }) => (
          <div className="text-sm">
            {subscriptionLocationName(row.original.location)}
          </div>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
          const status = row.getValue("status") as string;
          const variant =
            status === "active"
              ? "default"
              : status === "pending"
                ? "secondary"
                : "destructive";
          return (
            <Badge variant={variant} className="capitalize">
              {status}
            </Badge>
          );
        },
      },
      {
        accessorKey: "createdAt",
        header: "Membership added",
        cell: ({ row }) => {
          return (
            <div className="text-sm">
              {formatDisplayDate(row.getValue("createdAt"))}
            </div>
          );
        },
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => {
          const fullName = subscriptionMemberFullName(row.original.member);
          const rowKey = row.original.id;
          const isCheckingIn = loadingRowIds.has(rowKey);
          // The API refuses check-ins without an active membership.
          const isActive = row.original.status === "active";
          const locationId = row.original.location?.id;

          return (
            <div className="flex items-center gap-1">
              {canCheckIn ? (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  title={
                    isActive
                      ? `Check in · ${fullName}`
                      : "Check-in needs an active membership"
                  }
                  aria-label={`Check in ${fullName}`}
                  disabled={isCheckingIn || !locationId || !isActive}
                  onClick={() => {
                    if (!locationId) return;
                    void executeCheckIn({
                      memberId: row.original.memberId,
                      locationId,
                      rowId: rowKey,
                    });
                  }}
                >
                  {isCheckingIn ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : (
                    <IconQrcode className="size-4" />
                  )}
                </Button>
              ) : null}

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    aria-label={`Actions for ${fullName}`}
                  >
                    <IconDots className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={() =>
                      navigate(`/dashboard/members/${row.original.memberId}`)
                    }
                  >
                    <IconEye className="mr-2 size-4" />
                    View profile
                  </DropdownMenuItem>
                  {isOwner ? (
                    <>
                      <DropdownMenuItem
                        onClick={() =>
                          navigate(
                            `/dashboard/members/${row.original.memberId}/edit`,
                          )
                        }
                      >
                        <IconEdit className="mr-2 size-4" />
                        Edit member
                      </DropdownMenuItem>
                      {row.original.member?.status === "pending" ? (
                        <DropdownMenuItem
                          disabled={resendInvitation.isPending}
                          onClick={() =>
                            void resendInvitation.resend(row.original.memberId)
                          }
                        >
                          <IconMailForward className="mr-2 size-4" />
                          Resend invite
                        </DropdownMenuItem>
                      ) : null}
                      <DropdownMenuItem
                        className="text-red-600 focus:text-red-600"
                        onClick={() => setSuspendTarget(row.original)}
                      >
                        <IconUserOff className="mr-2 size-4" />
                        Suspend
                      </DropdownMenuItem>
                    </>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
      },
    ],
    [navigate, executeCheckIn, loadingRowIds, canCheckIn, isOwner, resendInvitation],
  );

  const filteredMembers = React.useMemo(() => {
    const rows = members || [];
    return rows.filter((member) => {
      const normalizedSearch = searchQuery.trim().toLowerCase();
      const matchesSearch =
        normalizedSearch.length === 0 ||
        subscriptionSearchBlob(member).includes(normalizedSearch);

      if (!dateFilter) return matchesSearch;
      const selectedKey = localCalendarDateKey(`${dateFilter}T12:00:00`);
      const rowKey = localCalendarDateKey(member.createdAt);
      return (
        matchesSearch &&
        selectedKey != null &&
        rowKey != null &&
        rowKey === selectedKey
      );
    });
  }, [dateFilter, members, searchQuery]);

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="flex items-center justify-between px-4 lg:px-6">
          <div>
            <h1 className="text-3xl font-medium">Members</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Manage your gym members and their information.
            </p>
          </div>
          {isOwner ? (
            <Button onClick={() => navigate("/dashboard/members/new")}>
              <IconPlus className="h-4 w-4 " />
              Add Member
            </Button>
          ) : null}
        </div>

        <div className="px-4 lg:px-6">
          <TableFilterBar
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search members..."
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
              title="We couldn't load members"
              error={error}
              onRetry={() => void refetch()}
            />
          ) : (
            <DataTable
              data={filteredMembers}
              columns={membersColumns}
              enableTabs={false}
              getRowId={(row) => row.id}
              emptyMessage="No members found."
              isLoading={isLoading}
            />
          )}
        </div>
      </div>

      <Dialog
        open={!!suspendTarget}
        onOpenChange={() => setSuspendTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Suspend member?</DialogTitle>
            <DialogDescription>
              Suspending members isn't available yet.{" "}
              {suspendTarget
                ? `${subscriptionMemberFullName(suspendTarget.member)} will not be suspended.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSuspendTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                showInfo(
                  "Not available yet",
                  "Suspending members isn't available yet. No changes were made.",
                );
                setSuspendTarget(null);
              }}
            >
              Confirm Suspend
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {resendInvitation.dialog}
    </DashboardLayout>
  );
}

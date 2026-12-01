import { useEffectiveLocationFilter } from "@/hooks/use-selected-location";
import { DataTable } from "@/components/molecules/data-table";
import { TableFilterBar } from "@/components/molecules/table-filter-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { QueryError } from "@/components/molecules/query-error";
import {
  IconDots,
  IconEdit,
  IconCash,
  IconDownload,
  IconEye,
  IconPlus,
  IconTransfer,
  IconMailForward,
  IconQrcode,
  IconUserCheck,
  IconUserOff,
} from "@tabler/icons-react";
import { Loader2 } from "lucide-react";
import { type ColumnDef } from "@tanstack/react-table";
import * as React from "react";
import { useNavigate } from "react-router-dom";
import { useInstantCheckIn } from "@/features/check-in/hooks/use-instant-check-in";
import { useMembersQuery, membersApi } from "../services";
import { AssignPlanDialog } from "./assign-plan-dialog";
import { RecordPaymentDialog } from "./record-payment-dialog";
import { PaymentLinkDialog } from "./payment-link-dialog";
import { useToast } from "@/hooks/use-toast";
import { downloadBlobFile, getBlobErrorMessage } from "@/lib/download-blob-file";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { useResendInvitation } from "./use-resend-invitation";
import { useMemberSuspension } from "./use-member-suspension";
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
  const navigate = useNavigate();
  const { executeCheckIn, loadingRowIds } = useInstantCheckIn();
  const { can, isOwner } = useAccess();
  const resendInvitation = useResendInvitation();
  const suspension = useMemberSuspension();
  const canCheckIn = can(PERMISSIONS.checkInsCreate);
  const canEdit = can(PERMISSIONS.membersEdit);
  const canSuspend = can(PERMISSIONS.membersSuspend);
  const canExport = can(PERMISSIONS.membersExport);
  const canAssignPlan = can(PERMISSIONS.membersAssignPlan);
  const canRecordPayment = can(PERMISSIONS.membersRecordPayment);
  const { showError } = useToast();
  const [isExporting, setIsExporting] = React.useState(false);
  const [assignTarget, setAssignTarget] = React.useState<{ memberId: string; name: string } | null>(null);
  const [paymentTarget, setPaymentTarget] = React.useState<{
    subscriptionId: string;
    name: string;
    status: string;
  } | null>(null);
  const [paymentUrl, setPaymentUrl] = React.useState<string | null>(null);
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
                  {canEdit ? (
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
                  ) : null}
                  {isOwner && row.original.member?.status === "pending" ? (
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
                  {canAssignPlan ? (
                    <DropdownMenuItem
                      onClick={() =>
                        setAssignTarget({
                          memberId: row.original.memberId,
                          name: fullName,
                        })
                      }
                    >
                      <IconTransfer className="mr-2 size-4" />
                      Assign plan
                    </DropdownMenuItem>
                  ) : null}
                  {canRecordPayment ? (
                    <DropdownMenuItem
                      onClick={() =>
                        setPaymentTarget({
                          subscriptionId: row.original.id,
                          name: fullName,
                          status: row.original.status,
                        })
                      }
                    >
                      <IconCash className="mr-2 size-4" />
                      Record payment
                    </DropdownMenuItem>
                  ) : null}
                  {canSuspend ? (
                    row.original.status === "suspended" ? (
                      <DropdownMenuItem
                        disabled={suspension.isPending}
                        onClick={() =>
                          void suspension.reactivate(row.original.memberId, fullName)
                        }
                      >
                        <IconUserCheck className="mr-2 size-4" />
                        Reactivate
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem
                        className="text-red-600 focus:text-red-600"
                        onClick={() =>
                          suspension.suspend(row.original.memberId, fullName)
                        }
                      >
                        <IconUserOff className="mr-2 size-4" />
                        Suspend
                      </DropdownMenuItem>
                    )
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
      },
    ],
    [navigate, executeCheckIn, loadingRowIds, canCheckIn, canEdit, canSuspend, canAssignPlan, canRecordPayment, isOwner, resendInvitation, suspension],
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

  const exportCsv = async () => {
    setIsExporting(true);
    try {
      const blob = await membersApi.exportMembers({
        locationId: effectiveLocationId,
        search: searchQuery,
      });
      downloadBlobFile(blob, "members.csv");
    } catch (err) {
      showError("Couldn't export members", await getBlobErrorMessage(err, getApiErrorMessage(err, "Please try again.")));
    } finally {
      setIsExporting(false);
    }
  };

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
          <div className="flex items-center gap-2">
            {canExport ? (
              <Button
                variant="outline"
                loading={isExporting}
                onClick={() => void exportCsv()}
              >
                <IconDownload className="h-4 w-4" />
                Export CSV
              </Button>
            ) : null}
            {isOwner ? (
              <Button onClick={() => navigate("/dashboard/members/new")}>
                <IconPlus className="h-4 w-4 " />
                Add Member
              </Button>
            ) : null}
          </div>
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

      {suspension.dialog}
      {resendInvitation.dialog}
      <AssignPlanDialog
        open={Boolean(assignTarget)}
        memberId={assignTarget?.memberId ?? ""}
        memberName={assignTarget?.name ?? ""}
        onClose={() => setAssignTarget(null)}
        onPaymentLink={setPaymentUrl}
      />
      <RecordPaymentDialog
        open={Boolean(paymentTarget)}
        subscriptionId={paymentTarget?.subscriptionId ?? ""}
        memberName={paymentTarget?.name ?? ""}
        status={paymentTarget?.status}
        onClose={() => setPaymentTarget(null)}
      />
      <PaymentLinkDialog
        url={paymentUrl}
        title="Plan assigned: payment pending"
        onClose={() => setPaymentUrl(null)}
      />
    </DashboardLayout>
  );
}

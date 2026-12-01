import { DataTable } from "@/components/molecules/data-table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { DashboardLayout } from "./dashboard-layout";
import { DashboardOverviewFilters } from "./dashboard-overview-filters";
import { WelcomeMessage } from "./welcome-message";
import { SectionCards } from "./section-cards";
import { RevenueChart } from "./revenue-chart";
import { MembersChart } from "./members-chart";
import { WeeklyAttendanceChart } from "./weekly-attendance-chart";
import { MembershipMixChart } from "./membership-mix-chart";
import {
  dashboardApi,
  useGymOwnerAnalyticsDashboardQuery,
} from "@/features/dashboard/services";
import { useMembersQuery } from "@/features/members/services";
import { useLocationStore } from "@/store";
import { type ColumnDef } from "@tanstack/react-table";
import type { MemberSubscription } from "@/features/members/types";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { isAxiosError } from "axios";
import { QueryError } from "@/components/molecules/query-error";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { downloadBlobFile } from "@/lib/download-blob-file";
import { MembersTableSkeleton, SectionCardsSkeleton } from "./dashboard-skeleton";
import { formatDisplayDate, localCalendarDateKey } from "@/lib/display-datetime";
import {
  subscriptionLocationName,
  subscriptionMemberEmail,
  subscriptionMemberFullName,
  subscriptionMemberPhone,
  subscriptionPlanName,
} from "@/features/members/lib/subscription-display";

const membersColumns: ColumnDef<MemberSubscription>[] = [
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
      <div className="text-sm">{subscriptionMemberEmail(row.original.member)}</div>
    ),
  },
  {
    accessorKey: "member.phoneNumber",
    header: "Phone",
    cell: ({ row }) => (
      <div className="text-sm">{subscriptionMemberPhone(row.original.member)}</div>
    ),
  },
  {
    accessorKey: "membershipPlan.name",
    header: "Membership Plan",
    cell: ({ row }) => (
      <div className="text-sm">{subscriptionPlanName(row.original.membershipPlan)}</div>
    ),
  },
  {
    accessorKey: "location.locationName",
    header: "Location",
    cell: ({ row }) => (
      <div className="text-sm">{subscriptionLocationName(row.original.location)}</div>
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const status = String(row.getValue("status"));
      let variant: "default" | "secondary" | "destructive" = "destructive";

      if (status === "active") {
        variant = "default";
      } else if (status === "pending") {
        variant = "secondary";
      }
      return (
        <Badge variant={variant} className="capitalize">
          {status}
        </Badge>
      );
    },
  },
  {
    accessorKey: "createdAt",
    header: "Joined",
    cell: ({ row }) => (
      <div className="text-sm">{formatDisplayDate(row.getValue("createdAt"))}</div>
    ),
  },
];

/** With `responseType: "blob"` the error body is a Blob; read the server message out of it. */
async function getBlobErrorMessage(
  error: unknown,
  fallback: string,
): Promise<string> {
  if (isAxiosError(error) && error.response?.data instanceof Blob) {
    try {
      const body: unknown = JSON.parse(await error.response.data.text());
      if (body && typeof body === "object" && "message" in body) {
        const { message } = body as { message?: unknown };
        if (typeof message === "string" && message.trim()) return message;
        if (Array.isArray(message) && typeof message[0] === "string") {
          return message[0];
        }
      }
    } catch {
      // Not JSON; fall through to the generic message.
    }
  }
  return getApiErrorMessage(error, fallback);
}

/** One row per member (the endpoint returns subscriptions), newest first. */
function uniqueMembers(rows: MemberSubscription[]): MemberSubscription[] {
  const byMember = new Map<string, MemberSubscription>();
  for (const row of rows) {
    const key = row.memberId || row.member?.id || row.id;
    const existing = byMember.get(key);
    if (!existing || row.createdAt > existing.createdAt) byMember.set(key, row);
  }
  return [...byMember.values()].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

function matchesSearch(row: MemberSubscription, query: string): boolean {
  const haystack = [
    subscriptionMemberFullName(row.member),
    subscriptionMemberEmail(row.member),
    subscriptionMemberPhone(row.member),
    subscriptionPlanName(row.membershipPlan),
    subscriptionLocationName(row.location),
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
}

export function DashboardPage() {
  const { selectedLocationId } = useLocationStore();
  const { showError } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [rangeStart, setRangeStart] = useState("");
  const [rangeEnd, setRangeEnd] = useState("");
  const [isExportingAnalytics, setIsExportingAnalytics] = useState(false);

  // Only send a complete, ordered range; a half-filled or inverted one is ignored.
  const rangeIsComplete = Boolean(rangeStart && rangeEnd);
  const rangeIsInverted = rangeIsComplete && rangeStart > rangeEnd;
  const rangeIsValid = rangeIsComplete && !rangeIsInverted;

  const analyticsParams = useMemo(
    () => ({
      locationId: selectedLocationId ?? undefined,
      startDate: rangeIsValid ? rangeStart : undefined,
      endDate: rangeIsValid ? rangeEnd : undefined,
    }),
    [selectedLocationId, rangeIsValid, rangeStart, rangeEnd],
  );

  const {
    data: analytics,
    isLoading: analyticsLoading,
    isError: analyticsError,
    error: analyticsErrorDetail,
    refetch: refetchAnalytics,
  } = useGymOwnerAnalyticsDashboardQuery(analyticsParams);
  const {
    data: membersList,
    isLoading: membersLoading,
    isError: membersError,
    error: membersErrorDetail,
    refetch: refetchMembers,
  } = useMembersQuery(selectedLocationId || undefined);

  const tableMembers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return uniqueMembers(membersList ?? []).filter((row) => {
      if (query && !matchesSearch(row, query)) return false;
      if (rangeIsValid) {
        const joined = localCalendarDateKey(row.createdAt);
        if (!joined || joined < rangeStart || joined > rangeEnd) return false;
      }
      return true;
    });
  }, [membersList, searchQuery, rangeIsValid, rangeStart, rangeEnd]);

  const analyticsForbidden =
    isAxiosError(analyticsErrorDetail) &&
    analyticsErrorDetail.response?.status === 403;

  const handleExportAnalytics = async () => {
    setIsExportingAnalytics(true);
    try {
      const blob = await dashboardApi.exportAnalyticsCsv(analyticsParams);
      downloadBlobFile(blob, "analytics-export.csv");
    } catch (error) {
      showError(
        "Export failed",
        await getBlobErrorMessage(error, "Could not download analytics export."),
      );
    } finally {
      setIsExportingAnalytics(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="px-4 lg:px-6">
          <WelcomeMessage
            endAdornment={
              <DashboardOverviewFilters
                startDate={rangeStart}
                endDate={rangeEnd}
                rangeError={
                  rangeIsInverted
                    ? "The start date must be on or before the end date."
                    : rangeStart || rangeEnd
                      ? rangeIsComplete
                        ? undefined
                        : "Pick both dates to filter by range."
                      : undefined
                }
                onStartDateChange={setRangeStart}
                onEndDateChange={setRangeEnd}
                onClearRange={() => {
                  setRangeStart("");
                  setRangeEnd("");
                }}
                onExportClick={() => void handleExportAnalytics()}
                exportLoading={isExportingAnalytics}
              />
            }
          />
        </div>
        {analyticsLoading ? (
          <SectionCardsSkeleton />
        ) : analyticsError || !analytics ? (
          <div className="px-4 lg:px-6">
            <QueryError
              error={analyticsErrorDetail}
              title="Could not load your dashboard figures"
              onRetry={() => void refetchAnalytics()}
            />
            {analyticsForbidden ? (
              <div className="mt-3 flex justify-center">
                <Button asChild size="sm">
                  <Link to="/billing">Check or upgrade your plan</Link>
                </Button>
              </div>
            ) : null}
          </div>
        ) : (
          <SectionCards analytics={analytics} rangeActive={rangeIsValid} />
        )}
        <div className="px-4 lg:px-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <RevenueChart filters={analyticsParams} />
            <MembersChart filters={analyticsParams} />
          </div>
        </div>
        <div className="px-4 lg:px-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <WeeklyAttendanceChart filters={analyticsParams} />
            </div>
            <div className="lg:col-span-1">
              <MembershipMixChart filters={analyticsParams} />
            </div>
          </div>
        </div>
        <div className="px-4 lg:px-6">
          {membersLoading ? (
            <MembersTableSkeleton />
          ) : membersError ? (
            <QueryError
              error={membersErrorDetail}
              title="Could not load members"
              onRetry={() => void refetchMembers()}
            />
          ) : (
            <div className="flex flex-col gap-6 !rounded-md border border-[#F4F4F4] bg-white p-8">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-lg font-semibold">Members</h2>
                <Input
                  type="text"
                  placeholder="Search by name, email, phone..."
                  className="h-10 w-full max-w-[280px]"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                />
              </div>
              <DataTable
                data={tableMembers}
                columns={membersColumns}
                enableTabs={false}
                enableDragAndDrop={false}
                enableColumnVisibility={false}
                enableRowSelection={false}
                getRowId={(row) => row.id}
                emptyMessage="No members found."
                defaultPageSize={7}
              />
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

import { useEffectiveLocationFilter } from "@/hooks/use-selected-location";
import { DataTable } from "@/components/molecules/data-table";
import { TableFilterBar } from "@/components/molecules/table-filter-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { QueryError } from "@/components/molecules/query-error";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  IconDotsVertical,
  IconCircleCheckFilled,
} from "@tabler/icons-react";
import { BarChart3, CircleDollarSign, UsersRound } from "lucide-react";
import { DashboardLayout } from "@/features/dashboard/components/dashboard-layout";
import { useLocationsQuery } from "@/features/locations/services";
import { useMembershipPlansQuery } from "@/features/membership-plans/services";
import { type ColumnDef } from "@tanstack/react-table";
import { useNavigate } from "react-router-dom";
import * as React from "react";
import {
  useSubscriptionsQuery,
  useSubscriptionStatisticsQuery,
} from "../services";
import type { Subscription, SubscriptionsFilters } from "../types";
import { SUBSCRIPTION_STATUS } from "../types";
import { SubscriptionsFiltersPanel } from "./subscriptions-filters-panel";
import {
  UpdateSubscriptionStatusModal,
  CancelSubscriptionModal,
  ChangeSubscriptionPlanModal,
} from "./subscription-action-modals";
import { SummaryMetricCard } from "@/features/dashboard/components/summary-metric-card";
import { formatDisplayDate } from "@/lib/display-datetime";
import { formatNgn } from "@/lib/format-ngn";

const createSubscriptionColumns = (
  navigate: (path: string) => void,
  onUpdateStatus: (subscription: Subscription) => void,
  onCancel: (subscription: Subscription) => void,
  onChangePlan: (subscription: Subscription) => void,
): ColumnDef<Subscription>[] => [
  {
    accessorKey: "member.firstName",
    header: "Member",
    cell: ({ row }) => {
      const member = row.original.member;
      return (
        <div className="font-medium">
          {member?.firstName} {member?.lastName}
        </div>
      );
    },
  },
  {
    accessorKey: "member.email",
    header: "Email",
    cell: ({ row }) => (
      <div className="text-sm">{row.original.member?.email || "—"}</div>
    ),
  },
  {
    accessorKey: "membershipPlan.name",
    header: "Plan Name",
    cell: ({ row }) => (
      <div className="font-medium">{row.original.membershipPlan?.name || "—"}</div>
    ),
  },
  {
    accessorKey: "location.locationName",
    header: "Location",
    cell: ({ row }) => (
      <div className="text-sm">{row.original.location?.locationName || "—"}</div>
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const status = row.getValue("status") as string;
      const variant =
        status === SUBSCRIPTION_STATUS.ACTIVE
          ? "default"
          : status === SUBSCRIPTION_STATUS.CANCELLED
            ? "destructive"
            : "secondary";
      return (
        <Badge variant={variant} className="capitalize">
          {status}
        </Badge>
      );
    },
  },
  {
    accessorKey: "type",
    header: "Type",
    cell: ({ row }) => <div className="capitalize">{row.getValue("type")}</div>,
  },
  {
    accessorKey: "price",
    header: () => <div className="text-right">Amount</div>,
    cell: ({ row }) => {
      const amount = row.getValue("price") as number;
      return (
        <div className="text-right font-medium">
          {formatNgn(amount, { decimals: true })}
        </div>
      );
    },
  },
  {
    accessorKey: "startDate",
    header: "Start Date",
    cell: ({ row }) => (
      <div>{formatDisplayDate(row.getValue("startDate"))}</div>
    ),
  },
  {
    accessorKey: "endDate",
    header: "End Date",
    cell: ({ row }) => (
      <div>{formatDisplayDate(row.getValue("endDate"))}</div>
    ),
  },
  {
    accessorKey: "daysRemaining",
    header: "Days Remaining",
    cell: ({ row }) => {
      const days = row.original.daysRemaining;
      const isExpiringSoon =
        row.original.isExpiringSoon &&
        row.original.status === SUBSCRIPTION_STATUS.ACTIVE;
      return (
        <div className={isExpiringSoon ? "text-orange-600 font-medium" : ""}>
          {days}
        </div>
      );
    },
  },
  {
    id: "actions",
    header: "Actions",
    cell: ({ row }) => {
      const subscription = row.original;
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
            <DropdownMenuItem
              onClick={() =>
                navigate(`/dashboard/subscriptions/${subscription.id}`)
              }
            >
              View
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onUpdateStatus(subscription)}>
              Update Status
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onChangePlan(subscription)}>
              Change Plan
            </DropdownMenuItem>
            {subscription.status !== SUBSCRIPTION_STATUS.CANCELLED ? (
              <DropdownMenuItem
                variant="destructive"
                onClick={() => onCancel(subscription)}
              >
                Cancel
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];

export function SubscriptionsPage() {
  const navigate = useNavigate();
  const [localLocationFilter, setLocationFilter] = React.useState("all");
  const locationFilter = useEffectiveLocationFilter(
    localLocationFilter,
  );
  const [searchQuery, setSearchQuery] = React.useState("");
  const [dateFilter, setDateFilter] = React.useState("");
  const [filters, setFilters] = React.useState<SubscriptionsFilters>({
    page: 1,
    limit: 20,
  });
  const [selectedSubscription, setSelectedSubscription] =
    React.useState<Subscription | null>(null);
  const [isUpdateStatusOpen, setIsUpdateStatusOpen] = React.useState(false);
  const [isCancelOpen, setIsCancelOpen] = React.useState(false);
  const [isChangePlanOpen, setIsChangePlanOpen] = React.useState(false);

  const { data: locations, isLoading: locationsLoading } = useLocationsQuery();
  const { data: membershipPlans } = useMembershipPlansQuery();

  const effectiveLocationId =
    locationFilter === "all" ? undefined : locationFilter;

  const deferredSearch = React.useDeferredValue(searchQuery.trim());

  const queryFilters: SubscriptionsFilters = React.useMemo(() => {
    const merged: SubscriptionsFilters = {
      ...filters,
      page: filters.page ?? 1,
      limit: filters.limit ?? 20,
    };

    if (deferredSearch) merged.search = deferredSearch;
    else delete merged.search;

    if (effectiveLocationId) merged.locationId = effectiveLocationId;
    else delete merged.locationId;

    // The bar date and the dialog's start-date range are mutually exclusive
    // (each clears the other), so this never overrides a dialog filter.
    if (dateFilter) {
      merged.startDateFrom = `${dateFilter}T00:00:00.000Z`;
      merged.startDateTo = `${dateFilter}T23:59:59.999Z`;
    }

    return merged;
  }, [filters, effectiveLocationId, deferredSearch, dateFilter]);

  // Reset to page 1 while rendering (not in an effect) so the stale page is never requested.
  const filterSignature = `${effectiveLocationId ?? ""}|${deferredSearch}|${dateFilter}`;
  const [lastFilterSignature, setLastFilterSignature] =
    React.useState(filterSignature);
  if (filterSignature !== lastFilterSignature) {
    setLastFilterSignature(filterSignature);
    setFilters((prev) => ({ ...prev, page: 1 }));
  }

  const {
    data: subscriptionsResponse,
    isLoading,
    isError,
    error,
    refetch,
  } = useSubscriptionsQuery(queryFilters);

  const rows = subscriptionsResponse?.data ?? [];
  const totalItems = subscriptionsResponse?.total ?? 0;
  const totalPages = subscriptionsResponse?.totalPages ?? 0;
  const page = filters.page ?? 1;
  const limit = filters.limit ?? 20;
  const {
    data: statistics,
    isLoading: statsLoading,
    isError: statsError,
    error: statsErrorDetail,
    refetch: refetchStats,
  } = useSubscriptionStatisticsQuery(effectiveLocationId);

  const handleUpdateStatus = (subscription: Subscription) => {
    setSelectedSubscription(subscription);
    setIsUpdateStatusOpen(true);
  };

  const handleCancel = (subscription: Subscription) => {
    setSelectedSubscription(subscription);
    setIsCancelOpen(true);
  };

  const handleChangePlan = (subscription: Subscription) => {
    setSelectedSubscription(subscription);
    setIsChangePlanOpen(true);
  };

  const handleActionSuccess = () => {
    setIsUpdateStatusOpen(false);
    setIsCancelOpen(false);
    setIsChangePlanOpen(false);
    setSelectedSubscription(null);
  };

  const columns = React.useMemo(
    () =>
      createSubscriptionColumns(
        navigate,
        handleUpdateStatus,
        handleCancel,
        handleChangePlan,
      ),
    [navigate],
  );

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="flex items-center justify-between px-4 lg:px-6">
          <div>
            <h1 className="text-3xl font-medium">Subscriptions</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Manage your gym subscriptions and billing.
            </p>
          </div>
        </div>

        {/* Statistics Cards */}
        {statsLoading ? (
          <div className="grid grid-cols-1 gap-4 px-4 lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4">
            {[
              "stats-card-skeleton-0",
              "stats-card-skeleton-1",
              "stats-card-skeleton-2",
              "stats-card-skeleton-3",
            ].map((key) => (
              <Card
                key={key}
                className="gap-0 border border-[#F4F4F4] bg-white p-0 shadow-none"
              >
                <div className="p-5">
                  <Skeleton className="mb-5 h-12 w-12 rounded-[10px]" />
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="mt-3 h-8 w-28" />
                </div>
              </Card>
            ))}
          </div>
        ) : statistics ? (
          <div className="grid grid-cols-1 gap-4 px-4 lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4">
            <SummaryMetricCard
              title="Total Subscriptions"
              value={`${statistics.total}`}
              icon={<UsersRound className="size-6 fill-current stroke-[1.8]" />}
              iconBgVar="#F2EEFF"
              iconColorVar="#7E52FF"
              valueColorVar="#7E52FF"
              hoverShadowClass="hover:shadow-[0_14px_30px_-20px_rgba(126,82,255,0.26)]"
            />
            <SummaryMetricCard
              title="Active"
              value={`${statistics.active}`}
              icon={<IconCircleCheckFilled className="size-6" />}
              iconBgVar="#ECECFF"
              iconColorVar="#4342FF"
              valueColorVar="#4342FF"
              hoverShadowClass="hover:shadow-[0_14px_30px_-20px_rgba(67,66,255,0.26)]"
            />
            <SummaryMetricCard
              title="Total Revenue"
              value={formatNgn(statistics.totalRevenue)}
              icon={<CircleDollarSign className="size-6 fill-current stroke-[1.8]" />}
              iconBgVar="#FFEFE6"
              iconColorVar="#FF5B04"
              valueColorVar="#FF5B04"
              hoverShadowClass="hover:shadow-[0_14px_30px_-20px_rgba(255,91,4,0.28)]"
            />
            <SummaryMetricCard
              title="Monthly Revenue"
              value={formatNgn(statistics.monthlyRevenue)}
              icon={<BarChart3 className="size-6 fill-current stroke-[1.8]" />}
              iconBgVar="#FBEAEA"
              iconColorVar="#D32F2F"
              valueColorVar="#D32F2F"
              hoverShadowClass="hover:shadow-[0_14px_30px_-20px_rgba(211,47,47,0.22)]"
            />
          </div>
        ) : statsError ? (
          <div className="px-4 lg:px-6">
            <QueryError
              error={statsErrorDetail}
              title="Could not load subscription statistics"
              onRetry={() => void refetchStats()}
            />
          </div>
        ) : null}

        <div className="px-4 lg:px-6">
          <TableFilterBar
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search subscriptions..."
            locationValue={locationFilter}
            onLocationChange={setLocationFilter}
            locations={(locations ?? []).map((location) => ({
              value: location.id,
              label: location.locationName,
            }))}
            locationDisabled={locationsLoading}
            dateValue={dateFilter}
            onDateChange={(value) => {
              setDateFilter(value);
              if (value) {
                setFilters((prev) => ({
                  ...prev,
                  startDateFrom: undefined,
                  startDateTo: undefined,
                }));
              }
            }}
            dateLabel="Start date"
            actionNode={
              <SubscriptionsFiltersPanel
                filters={filters}
                onFiltersChange={(next) => {
                  setFilters(next);
                  if (next.startDateFrom || next.startDateTo) setDateFilter("");
                }}
                onClearAll={() => {
                  setSearchQuery("");
                  setDateFilter("");
                  setLocationFilter("all");
                }}
                membershipPlans={membershipPlans || []}
              />
            }
          />

          {isError ? (
            <QueryError
              className="mt-4"
              error={error}
              title="Could not load subscriptions"
              onRetry={() => void refetch()}
            />
          ) : (
          <DataTable
            data={rows}
            columns={columns}
            enableTabs={false}
            getRowId={(row) => row.id}
            emptyMessage="No subscriptions found."
            isLoading={isLoading}
            defaultPageSize={limit}
            serverPagination={{
              totalItems,
              pageIndex: page - 1,
              pageSize: limit,
              pageCount: Math.max(1, totalPages),
              onPageChange: (pageIndex) =>
                setFilters((prev) => ({ ...prev, page: pageIndex + 1 })),
              onPageSizeChange: (next) =>
                setFilters((prev) => ({
                  ...prev,
                  limit: next,
                  page: 1,
                })),
            }}
          />
          )}
        </div>
      </div>

      <UpdateSubscriptionStatusModal
        open={isUpdateStatusOpen}
        onOpenChange={setIsUpdateStatusOpen}
        subscription={selectedSubscription}
        onSuccess={handleActionSuccess}
      />

      <CancelSubscriptionModal
        open={isCancelOpen}
        onOpenChange={setIsCancelOpen}
        subscription={selectedSubscription}
        onSuccess={handleActionSuccess}
      />

      <ChangeSubscriptionPlanModal
        open={isChangePlanOpen}
        onOpenChange={setIsChangePlanOpen}
        subscription={selectedSubscription}
        onSuccess={handleActionSuccess}
      />
    </DashboardLayout>
  );
}

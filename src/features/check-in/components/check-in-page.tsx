import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { IconAlertTriangle, IconBolt, IconDownload, IconQrcode } from "@tabler/icons-react";
import { Clock3, TriangleAlert, TrendingUp, UsersRound } from "lucide-react";

import { DataTable } from "@/components/molecules/data-table";
import { QueryError } from "@/components/molecules/query-error";
import { TableFilterBar } from "@/components/molecules/table-filter-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAccess } from "@/features/access/hooks/use-access";
import { PERMISSIONS } from "@/features/access/lib/permissions";
import { useToast } from "@/hooks/use-toast";
import { downloadBlobFile, getBlobErrorMessage } from "@/lib/download-blob-file";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { DashboardLayout } from "@/features/dashboard/components/dashboard-layout";
import { SummaryMetricCard } from "@/features/dashboard/components/summary-metric-card";
import { useLocationsQuery } from "@/features/locations/services";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useEffectiveLocationFilter } from "@/hooks/use-selected-location";
import { formatDisplayDate, formatDisplayTime } from "@/lib/display-datetime";
import { gymDayRange } from "@/lib/gym-time";
import { busiestDay, formatPeakHour } from "../lib/stats";
import {
  checkInsApi,
  useCheckInsQuery,
  useCheckInsStatsQuery,
  useCheckOutMutation,
} from "../services";
import type { CheckInListItem } from "../types";
import { GenerateQrDialog } from "./generate-qr-dialog";
import { QuickCheckInDialog } from "./quick-check-in-dialog";

/** Keeps a front-desk screen current without a manual reload. */
const REFRESH_MS = 60_000;

function memberDisplayName(member: CheckInListItem["member"]) {
  if (member == null) return "—";
  const name = `${member.firstName} ${member.lastName}`.trim();
  return name || member.email;
}

const buildColumns = (
  onCheckOut: ((id: string) => void) | null,
  checkingOutId: string | null,
): ColumnDef<CheckInListItem>[] => [
  {
    id: "member",
    accessorFn: (row) => memberDisplayName(row.member),
    header: "Member",
    cell: ({ row }) => {
      const member = row.original.member;
      const incomplete =
        member != null &&
        (member.onboardingCompleted === false || member.status === "pending");
      return (
        <div className="flex items-center gap-1.5 font-medium">
          <span>{memberDisplayName(member)}</span>
          {incomplete ? (
            <IconAlertTriangle
              aria-label="Incomplete profile"
              className="text-destructive size-3.5"
            />
          ) : null}
        </div>
      );
    },
  },
  {
    id: "date",
    accessorFn: (row) => row.checkInTime,
    header: "Date",
    cell: ({ row }) => formatDisplayDate(row.original.checkInTime),
  },
  {
    id: "checkIn",
    accessorFn: (row) => row.checkInTime,
    header: "Check-In",
    cell: ({ row }) => formatDisplayTime(row.original.checkInTime),
  },
  {
    id: "checkOut",
    accessorFn: (row) => row.checkOutTime,
    header: "Check-Out",
    cell: ({ row }) =>
      row.original.checkOutTime
        ? formatDisplayTime(row.original.checkOutTime)
        : "—",
  },
  {
    id: "status",
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const status = row.original.status;
      return (
        <Badge
          variant={status === "checked_in" ? "default" : "secondary"}
          className="capitalize"
        >
          {String(status ?? "—").replace(/_/g, " ")}
        </Badge>
      );
    },
  },
  {
    id: "staff",
    header: "Checked in by",
    cell: ({ row }) => {
      const by = row.original.checkedInBy;
      if (!by || by.id === row.original.memberId) return "Self";
      return by.name || "—";
    },
  },
  {
    id: "location",
    accessorFn: (row) => row.location?.name ?? "",
    header: "Location",
    cell: ({ row }) => row.original.location?.name ?? "—",
  },
  ...(onCheckOut
    ? [
        {
          id: "actions",
          header: "",
          cell: ({ row }) =>
            row.original.status === "checked_in" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={checkingOutId === row.original.id}
                disabled={checkingOutId !== null}
                onClick={() => onCheckOut(row.original.id)}
              >
                Check out
              </Button>
            ) : null,
        } satisfies ColumnDef<CheckInListItem>,
      ]
    : []),
];

export function CheckInPage() {
  const { isOwner, can } = useAccess();
  const { showSuccess, showError } = useToast();
  const checkOut = useCheckOutMutation();
  const canCheckOut = can(PERMISSIONS.checkInsCreate);
  const [isExporting, setIsExporting] = useState(false);
  const checkingOutId = checkOut.isPending ? (checkOut.variables ?? null) : null;
  const columns = useMemo(
    () =>
      buildColumns(
        canCheckOut
          ? (id) =>
              checkOut.mutate(id, {
                onSuccess: () =>
                  showSuccess("Checked out", "The member was checked out."),
                // 400 when it was already checked out.
                onError: (error) =>
                  showError(
                    "Couldn't check out",
                    getApiErrorMessage(error, "Please try again."),
                  ),
              })
          : null,
        checkingOutId,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canCheckOut, checkingOutId],
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [localLocationFilter, setLocationFilter] = useState("all");
  const locationFilter = useEffectiveLocationFilter(localLocationFilter);
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortOrder, setSortOrder] = useState<"ASC" | "DESC">("DESC");
  const [limit, setLimit] = useState(20);
  const [quickCheckInOpen, setQuickCheckInOpen] = useState(false);
  const [generateQrOpen, setGenerateQrOpen] = useState(false);
  const { data: locations, isLoading: locationsLoading } = useLocationsQuery();

  const search = useDebouncedValue(searchQuery.trim());
  const isRangeInvalid = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  const locationId = locationFilter === "all" ? undefined : locationFilter;

  // A page number only makes sense for the filters it was chosen under.
  const filterKey = JSON.stringify([
    locationId,
    statusFilter,
    dateFrom,
    dateTo,
    search,
    sortOrder,
  ]);
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (next: number) => setPageState({ key: filterKey, page: next });

  const list = useCheckInsQuery(
    {
      locationId,
      status: statusFilter === "all" ? undefined : statusFilter,
      skipStatusFilter: statusFilter === "all",
      dateFrom: dateFrom ? gymDayRange(dateFrom).from : undefined,
      dateTo: dateTo ? gymDayRange(dateTo).to : undefined,
      search: search || undefined,
      page,
      limit,
      sortBy: "checkInTime",
      sortOrder,
    },
    { enabled: !isRangeInvalid, refetchInterval: REFRESH_MS },
  );
  const stats = useCheckInsStatsQuery(
    { locationId },
    { refetchInterval: REFRESH_MS },
  );

  const exportCsv = async () => {
    setIsExporting(true);
    try {
      const blob = await checkInsApi.exportCsv({
        locationId,
        status: statusFilter === "all" ? undefined : statusFilter,
        skipStatusFilter: statusFilter === "all",
        dateFrom: dateFrom ? gymDayRange(dateFrom).from : undefined,
        dateTo: dateTo ? gymDayRange(dateTo).to : undefined,
        search: search || undefined,
        sortBy: "checkInTime",
        sortOrder,
      });
      downloadBlobFile(blob, "check-ins.csv");
    } catch (error) {
      showError(
        "Couldn't export check-ins",
        await getBlobErrorMessage(error, "Please try again."),
      );
    } finally {
      setIsExporting(false);
    }
  };

  const statValue = (value: string | number | undefined) =>
    stats.data && value !== undefined ? String(value) : "—";
  const busiest = busiestDay(stats.data?.weeklyAttendance);

  const toolbar = (
    <div className="flex flex-wrap gap-2.5">
      <Select value={statusFilter} onValueChange={setStatusFilter}>
        <SelectTrigger aria-label="Status" className="bg-card h-10 w-[170px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All statuses</SelectItem>
          <SelectItem value="checked_in">Checked in</SelectItem>
          <SelectItem value="checked_out">Checked out</SelectItem>
        </SelectContent>
      </Select>
      <Select
        value={sortOrder}
        onValueChange={(value) => setSortOrder(value as "ASC" | "DESC")}
      >
        <SelectTrigger aria-label="Sort order" className="bg-card h-10 min-w-[220px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="DESC">Newest check-ins first</SelectItem>
          <SelectItem value="ASC">Oldest check-ins first</SelectItem>
        </SelectContent>
      </Select>
      <Button
        type="button"
        variant="outline"
        className="h-10"
        loading={isExporting}
        disabled={isRangeInvalid}
        onClick={() => void exportCsv()}
      >
        <IconDownload className="h-4 w-4" />
        Export CSV
      </Button>
    </div>
  );

  let table = (
    <DataTable
      data={list.data?.data ?? []}
      columns={columns}
      getRowId={(row) => row.id}
      emptyMessage="No check-ins found."
      enableColumnVisibility={false}
      defaultPageSize={limit}
      isLoading={list.isLoading}
      serverPagination={{
        totalItems: list.data?.total ?? 0,
        pageIndex: page - 1,
        pageSize: limit,
        pageCount: Math.max(1, list.data?.totalPages ?? 1),
        onPageChange: (pageIndex) => setPage(pageIndex + 1),
        onPageSizeChange: (next) => {
          setLimit(next);
          setPageState({ key: filterKey, page: 1 });
        },
      }}
    />
  );
  if (isRangeInvalid) {
    table = (
      <p role="alert" className="text-destructive text-sm">
        The "From" date is after the "To" date.
      </p>
    );
  } else if (list.isError) {
    table = (
      <QueryError
        title="Could not load check-ins"
        error={list.error}
        onRetry={() => void list.refetch()}
      />
    );
  }

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 lg:px-6">
          <div>
            <h1 className="text-3xl font-medium">Check-In</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Track daily gym attendance
            </p>
          </div>
          {/* Both need the location list, which only owners can load. Staff
              check members in from the Members page. */}
          {isOwner ? (
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => setGenerateQrOpen(true)}>
                <IconQrcode className="h-4 w-4" />
                Generate QR
              </Button>
              <Button onClick={() => setQuickCheckInOpen(true)}>
                <IconBolt className="h-4 w-4" />
                Quick Check-In
              </Button>
            </div>
          ) : null}
        </div>

        {stats.isError ? (
          <div className="px-4 lg:px-6">
            <QueryError
              title="Could not load check-in figures"
              error={stats.error}
              onRetry={() => void stats.refetch()}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 px-4 lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4">
            <SummaryMetricCard
              title="Today's Attendance"
              value={statValue(stats.data?.todayCheckIns)}
              icon={<UsersRound className="size-6 fill-current stroke-[1.8]" />}
              iconBgVar="#F2EEFF"
              iconColorVar="#7E52FF"
              valueColorVar="#7E52FF"
              valueCaption="So far today"
              hoverShadowClass="hover:shadow-[0_14px_30px_-20px_rgba(126,82,255,0.26)]"
            />
            <SummaryMetricCard
              title="Peak Hour"
              value={formatPeakHour(stats.data?.peakHour)}
              icon={<Clock3 className="size-6 fill-current stroke-[1.8]" />}
              iconBgVar="#ECECFF"
              iconColorVar="#4342FF"
              valueColorVar="#4342FF"
              valueCaption="Busiest hour, all time"
              hoverShadowClass="hover:shadow-[0_14px_30px_-20px_rgba(67,66,255,0.26)]"
            />
            <SummaryMetricCard
              title="Busiest Day"
              value={busiest?.dayName ?? "—"}
              icon={<TrendingUp className="size-6 fill-current stroke-[1.8]" />}
              iconBgVar="#FFEFE6"
              iconColorVar="#FF5B04"
              valueColorVar="#FF5B04"
              valueCaption={
                busiest ? `${busiest.count} check-ins, all time` : "No data yet"
              }
              hoverShadowClass="hover:shadow-[0_14px_30px_-20px_rgba(255,91,4,0.28)]"
            />
            <SummaryMetricCard
              title="Incomplete Check-ins"
              value={statValue(stats.data?.incompleteCheckIns)}
              icon={<TriangleAlert className="size-6 fill-current stroke-[1.8]" />}
              iconBgVar="#FBEAEA"
              iconColorVar="#D32F2F"
              valueColorVar="#D32F2F"
              valueCaption="Checked in with an unfinished profile"
              hoverShadowClass="hover:shadow-[0_14px_30px_-20px_rgba(211,47,47,0.22)]"
            />
          </div>
        )}

        <div className="px-4 lg:px-6">
          <TableFilterBar
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search by name, email, or member ID..."
            locationValue={locationFilter}
            onLocationChange={setLocationFilter}
            locations={(locations ?? []).map((location) => ({
              value: location.id,
              label: location.locationName,
            }))}
            locationDisabled={locationsLoading}
            dateValue={dateFrom}
            onDateChange={setDateFrom}
            dateToValue={dateTo}
            onDateToChange={setDateTo}
            actionNode={toolbar}
          />
          {table}
        </div>
      </div>

      <QuickCheckInDialog
        open={quickCheckInOpen}
        onOpenChange={setQuickCheckInOpen}
      />
      <GenerateQrDialog open={generateQrOpen} onOpenChange={setGenerateQrOpen} />
    </DashboardLayout>
  );
}

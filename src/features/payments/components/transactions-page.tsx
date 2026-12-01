import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/molecules/data-table";
import { QueryError } from "@/components/molecules/query-error";
import { TableFilterBar } from "@/components/molecules/table-filter-bar";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { DashboardLayout } from "@/features/dashboard/components/dashboard-layout";
import { useLocationsQuery } from "@/features/locations/services";
import { useEffectiveLocationFilter } from "@/hooks/use-selected-location";
import { formatDisplayDate } from "@/lib/display-datetime";
import { formatNgn } from "@/lib/format-ngn";
import { gymDayRange } from "@/lib/gym-time";
import {
  useTransactionsQuery,
  type TransactionRow,
  type TransactionStatus,
} from "../services/transactions";
import { TransactionDetailDialog } from "./transaction-detail-dialog";

const STATUS_LABELS: Record<TransactionStatus, string> = {
  completed: "Completed",
  pending: "Pending",
  failed: "Failed",
  refunded: "Refunded",
  cancelled: "Cancelled",
};

const buildColumns = (onView: (id: string) => void): ColumnDef<TransactionRow>[] => [
  { accessorKey: "member", header: "Member" },
  { accessorKey: "plan", header: "Plan" },
  {
    accessorKey: "amount",
    header: "Amount",
    cell: ({ row }) => formatNgn(Number(row.original.amount) || 0, { decimals: true }),
  },
  { accessorKey: "location", header: "Location" },
  {
    accessorKey: "date",
    header: "Date",
    cell: ({ row }) => formatDisplayDate(row.original.date),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const status = row.original.status;
      let variant: "default" | "secondary" | "destructive" = "secondary";
      if (status === "completed") variant = "default";
      if (status === "failed" || status === "cancelled") variant = "destructive";
      return <Badge variant={variant}>{STATUS_LABELS[status] ?? status}</Badge>;
    },
  },
  {
    id: "actions",
    header: "",
    cell: ({ row }) => (
      <div className="flex justify-end">
        <Button size="sm" variant="outline" onClick={() => onView(row.original.id)}>
          Details
        </Button>
      </div>
    ),
  },
];

export function TransactionsPage() {
  const [search, setSearch] = useState("");
  const [localLocation, setLocalLocation] = useState("all");
  const location = useEffectiveLocationFilter(localLocation);
  const [status, setStatus] = useState<"all" | TransactionStatus>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [limit, setLimit] = useState(20);
  const [detailId, setDetailId] = useState<string | null>(null);
  const columns = useMemo(() => buildColumns(setDetailId), []);
  const { data: locations, isLoading: locationsLoading } = useLocationsQuery();
  const isRangeInvalid = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const filterKey = JSON.stringify([location, status, dateFrom, dateTo]);
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;

  const query = useTransactionsQuery({
    page,
    limit,
    locationId: location === "all" ? undefined : location,
    status: status === "all" ? undefined : status,
    dateFrom: dateFrom ? gymDayRange(dateFrom).from : undefined,
    dateTo: dateTo ? gymDayRange(dateTo).to : undefined,
  });

  // The API can't search yet, so this narrows the page on screen.
  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (query.data?.data ?? []).filter(
      (row) =>
        !needle || `${row.member} ${row.plan}`.toLowerCase().includes(needle),
    );
  }, [query.data, search]);

  const statusFilter = (
    <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
      <SelectTrigger aria-label="Status" className="bg-card h-10 w-[170px]">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">All statuses</SelectItem>
        {Object.entries(STATUS_LABELS).map(([value, label]) => (
          <SelectItem key={value} value={value}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  let table = (
    <DataTable
      data={rows}
      columns={columns}
      getRowId={(row) => row.id}
      emptyMessage="No transactions found."
      enableColumnVisibility={false}
      defaultPageSize={limit}
      isLoading={query.isLoading}
      serverPagination={{
        totalItems: query.data?.pagination.total ?? 0,
        pageIndex: page - 1,
        pageSize: limit,
        pageCount: Math.max(1, query.data?.pagination.totalPages ?? 1),
        onPageChange: (index) => setPageState({ key: filterKey, page: index + 1 }),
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
  } else if (query.isError) {
    table = (
      <QueryError
        title="We couldn't load transactions"
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    );
  }

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="px-4 lg:px-6">
          <h1 className="text-3xl font-medium">Transactions</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Payments made by your members.
          </p>
        </div>
        <div className="px-4 lg:px-6">
          <TableFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search this page by member or plan..."
            locationValue={location}
            onLocationChange={setLocalLocation}
            locations={(locations ?? []).map((item) => ({
              value: item.id,
              label: item.locationName,
            }))}
            locationDisabled={locationsLoading}
            dateValue={dateFrom}
            onDateChange={setDateFrom}
            dateToValue={dateTo}
            onDateToChange={setDateTo}
            actionNode={statusFilter}
          />
          {table}
        </div>
      </div>
      <TransactionDetailDialog paymentId={detailId} onClose={() => setDetailId(null)} />
    </DashboardLayout>
  );
}

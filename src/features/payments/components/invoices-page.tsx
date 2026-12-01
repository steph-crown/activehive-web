import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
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
import { DashboardLayout } from "@/features/dashboard/components/dashboard-layout";
import { useLocationsQuery } from "@/features/locations/services";
import { useEffectiveLocationFilter } from "@/hooks/use-selected-location";
import { useToast } from "@/hooks/use-toast";
import { downloadBlobFile, getBlobErrorMessage } from "@/lib/download-blob-file";
import { formatDisplayDate } from "@/lib/display-datetime";
import { formatNgn } from "@/lib/format-ngn";
import { gymDayRange } from "@/lib/gym-time";
import {
  ownerPaymentsApi,
  useInvoicesQuery,
  type InvoiceRow,
  type InvoiceStatus,
} from "../services/transactions";
import { TransactionDetailDialog } from "./transaction-detail-dialog";

const STATUS_LABELS: Record<InvoiceStatus, string> = {
  paid: "Paid",
  partially_refunded: "Partially refunded",
  refunded: "Refunded",
  void: "Void",
};

export function InvoicesPage() {
  const { showError } = useToast();
  const [localLocation, setLocalLocation] = useState("all");
  const location = useEffectiveLocationFilter(localLocation);
  const [status, setStatus] = useState<"all" | InvoiceStatus>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(20);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const { data: locations, isLoading: locationsLoading } = useLocationsQuery();
  const isRangeInvalid = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const filterKey = JSON.stringify([location, status, dateFrom, dateTo]);
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;

  const query = useInvoicesQuery({
    page,
    limit,
    locationId: location === "all" ? undefined : location,
    status: status === "all" ? undefined : status,
    dateFrom: dateFrom ? gymDayRange(dateFrom).from : undefined,
    dateTo: dateTo ? gymDayRange(dateTo).to : undefined,
  });

  const download = async (invoice: InvoiceRow) => {
    setDownloadingId(invoice.id);
    try {
      const blob = await ownerPaymentsApi.invoiceFile(invoice.id);
      downloadBlobFile(blob, `invoice-${invoice.invoiceNumber}.html`);
    } catch (error) {
      showError("Couldn't download the invoice", await getBlobErrorMessage(error, "Please try again."));
    } finally {
      setDownloadingId(null);
    }
  };

  const columns: ColumnDef<InvoiceRow>[] = [
    { accessorKey: "invoiceNumber", header: "Invoice" },
    {
      id: "member",
      header: "Member",
      cell: ({ row }) => row.original.snapshot?.memberName ?? "-",
    },
    {
      id: "plan",
      header: "Plan",
      cell: ({ row }) => row.original.snapshot?.planName ?? "-",
    },
    {
      accessorKey: "total",
      header: "Total",
      cell: ({ row }) => formatNgn(Number(row.original.total) || 0, { decimals: true }),
    },
    {
      accessorKey: "issuedAt",
      header: "Issued",
      cell: ({ row }) => formatDisplayDate(row.original.issuedAt),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge variant={row.original.status === "paid" ? "default" : "secondary"}>
          {STATUS_LABELS[row.original.status] ?? row.original.status}
        </Badge>
      ),
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="outline" onClick={() => setDetailId(row.original.paymentId)}>
            Payment
          </Button>
          <Button
            size="sm"
            variant="outline"
            loading={downloadingId === row.original.id}
            onClick={() => void download(row.original)}
          >
            Download
          </Button>
        </div>
      ),
    },
  ];

  const needle = search.trim().toLowerCase();
  const rows = (query.data?.data ?? []).filter(
    (row) =>
      !needle ||
      `${row.invoiceNumber} ${row.snapshot?.memberName ?? ""}`.toLowerCase().includes(needle),
  );

  const statusFilter = (
    <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
      <SelectTrigger aria-label="Status" className="bg-card h-10 w-[190px]">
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
      emptyMessage="No invoices found."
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
        title="We couldn't load invoices"
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    );
  }

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="px-4 lg:px-6">
          <h1 className="text-3xl font-medium">Invoices</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Invoices issued for your members' payments.
          </p>
        </div>
        <div className="px-4 lg:px-6">
          <TableFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search this page by invoice or member..."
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

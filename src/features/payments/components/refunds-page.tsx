import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/molecules/data-table";
import { QueryError } from "@/components/molecules/query-error";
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
import { formatDisplayDate } from "@/lib/display-datetime";
import { formatNgn } from "@/lib/format-ngn";
import {
  useRefundsQuery,
  type RefundRow,
  type RefundStatus,
} from "../services/transactions";
import { TransactionDetailDialog } from "./transaction-detail-dialog";

const STATUS_LABELS: Record<RefundStatus, string> = {
  pending: "Pending",
  processing: "Processing",
  completed: "Completed",
  failed: "Failed",
};

export function RefundsPage() {
  const [status, setStatus] = useState<"all" | RefundStatus>("all");
  const [limit, setLimit] = useState(20);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [pageState, setPageState] = useState({ key: status, page: 1 });
  const page = pageState.key === status ? pageState.page : 1;

  const query = useRefundsQuery({
    page,
    limit,
    status: status === "all" ? undefined : status,
  });

  const columns: ColumnDef<RefundRow>[] = [
    {
      accessorKey: "createdAt",
      header: "Requested",
      cell: ({ row }) => formatDisplayDate(row.original.createdAt),
    },
    {
      accessorKey: "amount",
      header: "Amount",
      cell: ({ row }) => formatNgn(Number(row.original.amount) || 0, { decimals: true }),
    },
    { accessorKey: "reason", header: "Reason", cell: ({ row }) => row.original.reason ?? "-" },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const s = row.original.status;
        const variant = s === "completed" ? "default" : s === "failed" ? "destructive" : "secondary";
        return (
          <div className="grid gap-0.5">
            <Badge variant={variant} className="w-fit">
              {STATUS_LABELS[s] ?? s}
            </Badge>
            {s === "failed" && row.original.failureReason && (
              <span className="text-muted-foreground text-xs">{row.original.failureReason}</span>
            )}
          </div>
        );
      },
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button size="sm" variant="outline" onClick={() => setDetailId(row.original.paymentId)}>
            View payment
          </Button>
        </div>
      ),
    },
  ];

  let table = (
    <DataTable
      data={query.data?.data ?? []}
      columns={columns}
      getRowId={(row) => row.id}
      emptyMessage="No refunds found."
      enableColumnVisibility={false}
      defaultPageSize={limit}
      isLoading={query.isLoading}
      serverPagination={{
        totalItems: query.data?.pagination.total ?? 0,
        pageIndex: page - 1,
        pageSize: limit,
        pageCount: Math.max(1, query.data?.pagination.totalPages ?? 1),
        onPageChange: (index) => setPageState({ key: status, page: index + 1 }),
        onPageSizeChange: (next) => {
          setLimit(next);
          setPageState({ key: status, page: 1 });
        },
      }}
    />
  );
  if (query.isError) {
    table = (
      <QueryError
        title="We couldn't load refunds"
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    );
  }

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="px-4 lg:px-6">
          <h1 className="text-3xl font-medium">Refunds</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Refunds issued across your gyms. Request a refund from a transaction.
          </p>
        </div>
        <div className="flex flex-col gap-4 px-4 lg:px-6">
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
          {table}
        </div>
      </div>
      <TransactionDetailDialog paymentId={detailId} onClose={() => setDetailId(null)} />
    </DashboardLayout>
  );
}

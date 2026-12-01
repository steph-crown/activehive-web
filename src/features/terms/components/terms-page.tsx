import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { IconDotsVertical, IconPlus } from "@tabler/icons-react";
import { DataTable } from "@/components/molecules/data-table";
import { QueryError } from "@/components/molecules/query-error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardLayout } from "@/features/dashboard/components/dashboard-layout";
import { formatDisplayDate } from "@/lib/display-datetime";
import { termsTypeLabel } from "../lib/terms-schema";
import { useTermsListQuery } from "../services";
import type { TermsListItem } from "../types";
import { TermsFormDialog } from "./terms-form-dialog";
import { TermsViewDialog } from "./terms-view-dialog";

export function TermsPage() {
  const { data, isLoading, error, refetch } = useTermsListQuery();
  const [viewId, setViewId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [basedOnId, setBasedOnId] = useState<string | null>(null);

  const columns: ColumnDef<TermsListItem>[] = [
    {
      accessorKey: "title",
      header: "Title",
      cell: ({ row }) => <span className="font-medium">{row.original.title}</span>,
    },
    {
      accessorKey: "type",
      header: "Type",
      cell: ({ row }) => termsTypeLabel(row.original.type),
    },
    { accessorKey: "version", header: "Version" },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge
          variant={row.original.status === "active" ? "default" : "secondary"}
          className="capitalize"
        >
          {row.original.status}
        </Badge>
      ),
    },
    {
      id: "acceptances",
      header: "Accepted",
      cell: ({ row }) => row.original.acceptanceTracking?.totalAcceptances ?? 0,
    },
    {
      accessorKey: "updatedAt",
      header: "Updated",
      cell: ({ row }) => formatDisplayDate(row.original.updatedAt),
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Open actions">
              <IconDotsVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onClick={() => setViewId(row.original.id)}>View</DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                setBasedOnId(row.original.id);
                setFormOpen(true);
              }}
            >
              Edit as new version
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  let content = (
    <DataTable
      data={data?.data ?? []}
      columns={columns}
      getRowId={(row) => row.id}
      emptyMessage="No documents yet. Add your terms, privacy policy or waiver."
      enableColumnVisibility={false}
    />
  );
  if (isLoading) content = <Skeleton className="h-64 w-full" />;
  if (error) {
    content = (
      <QueryError
        title="We couldn't load your documents"
        error={error}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="flex items-center justify-between gap-4 px-4 lg:px-6">
          <div>
            <h1 className="text-3xl font-medium">Terms & Documents</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Terms, privacy policy and other documents shown to your members.
            </p>
          </div>
          <Button
            onClick={() => {
              setBasedOnId(null);
              setFormOpen(true);
            }}
          >
            <IconPlus className="h-4 w-4" />
            New document
          </Button>
        </div>
        <div className="px-4 lg:px-6">{content}</div>
      </div>

      <TermsViewDialog id={viewId} onClose={() => setViewId(null)} />
      <TermsFormDialog open={formOpen} onOpenChange={setFormOpen} basedOnId={basedOnId} />
    </DashboardLayout>
  );
}

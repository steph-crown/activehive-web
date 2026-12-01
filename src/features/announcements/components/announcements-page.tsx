import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { IconDotsVertical, IconPlus } from "@tabler/icons-react";
import { DataTable } from "@/components/molecules/data-table";
import { QueryError } from "@/components/molecules/query-error";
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
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardLayout } from "@/features/dashboard/components/dashboard-layout";
import { useToast } from "@/hooks/use-toast";
import { formatDisplayDate } from "@/lib/display-datetime";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { getAnnouncementStatus } from "../lib/announcement-schema";
import {
  useAnnouncementsQuery,
  useDeleteAnnouncementMutation,
  useUpdateAnnouncementMutation,
} from "../services";
import type { Announcement, AnnouncementStatus } from "../types";
import { AnnouncementFormDialog } from "./announcement-form-dialog";

const STATUS_VARIANT: Record<AnnouncementStatus, "default" | "secondary" | "destructive" | "outline"> = {
  live: "default",
  scheduled: "secondary",
  expired: "destructive",
  inactive: "outline",
};

export function AnnouncementsPage() {
  const { showSuccess, showError } = useToast();
  const { data, isLoading, error, refetch } = useAnnouncementsQuery();
  const update = useUpdateAnnouncementMutation();
  const remove = useDeleteAnnouncementMutation();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [deleting, setDeleting] = useState<Announcement | null>(null);

  const toggleActive = async (item: Announcement) => {
    try {
      await update.mutateAsync({ id: item.id, payload: { isActive: !item.isActive } });
      showSuccess("Success", item.isActive ? "Announcement deactivated." : "Announcement activated.");
    } catch (err) {
      showError("Error", getApiErrorMessage(err, "Could not update the announcement."));
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await remove.mutateAsync(deleting.id);
      showSuccess("Deleted", "Announcement deleted.");
      setDeleting(null);
    } catch (err) {
      showError("Error", getApiErrorMessage(err, "Could not delete the announcement."));
    }
  };

  const columns: ColumnDef<Announcement>[] = [
      {
        accessorKey: "title",
        header: "Title",
        cell: ({ row }) => (
          <div className="max-w-xs">
            <p className="truncate font-medium">{row.original.title}</p>
            <p className="text-muted-foreground truncate text-xs">{row.original.body}</p>
          </div>
        ),
      },
      {
        accessorKey: "type",
        header: "Type",
        cell: ({ row }) => <span className="capitalize">{row.original.type}</span>,
      },
      {
        accessorKey: "promoCode",
        header: "Promo code",
        cell: ({ row }) => row.original.promoCode ?? "—",
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => {
          const status = getAnnouncementStatus(row.original);
          return (
            <Badge variant={STATUS_VARIANT[status]} className="capitalize">
              {status}
            </Badge>
          );
        },
      },
      {
        accessorKey: "startsAt",
        header: "Starts",
        cell: ({ row }) => formatDisplayDate(row.original.startsAt),
      },
      {
        accessorKey: "expiresAt",
        header: "Expires",
        cell: ({ row }) =>
          row.original.expiresAt ? formatDisplayDate(row.original.expiresAt) : "Never",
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
              <DropdownMenuItem
                onClick={() => {
                  setEditing(row.original);
                  setFormOpen(true);
                }}
              >
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => void toggleActive(row.original)}>
                {row.original.isActive ? "Deactivate" : "Activate"}
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => setDeleting(row.original)}
              >
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
  ];

  let content = (
    <DataTable
      data={data ?? []}
      columns={columns}
      getRowId={(row) => row.id}
      emptyMessage="No announcements yet. Post one to reach your members."
      enableColumnVisibility={false}
    />
  );
  if (isLoading) content = <Skeleton className="h-64 w-full" />;
  if (error) {
    content = (
      <QueryError
        title="We couldn't load announcements"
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
            <h1 className="text-3xl font-medium">Announcements</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Post news and offers that your members see in the app.
            </p>
          </div>
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <IconPlus className="h-4 w-4" />
            New announcement
          </Button>
        </div>
        <div className="px-4 lg:px-6">{content}</div>
      </div>

      <AnnouncementFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        announcement={editing}
      />

      <Dialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete announcement</DialogTitle>
            <DialogDescription>
              Delete "{deleting?.title}"? Members will no longer see it. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button variant="destructive" loading={remove.isPending} onClick={() => void confirmDelete()}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}

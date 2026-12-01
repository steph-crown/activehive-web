import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { IconBell } from "@tabler/icons-react";
import { QueryError } from "@/components/molecules/query-error";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { formatDisplayDate } from "@/lib/display-datetime";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { cn } from "@/lib/utils";
import {
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsQuery,
  useUnreadCountQuery,
} from "../services";
import type { UserNotification } from "../types";

/** Internal paths only, so a notification can never send the owner off-site. */
const internalPath = (url: string | null | undefined): string | null =>
  url && url.startsWith("/") && !url.startsWith("//") ? url : null;

export function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { showError } = useToast();
  const { data: unreadCount = 0 } = useUnreadCountQuery();
  const { data, isLoading, error, refetch } = useNotificationsQuery(open);
  const markRead = useMarkNotificationReadMutation();
  const markAllRead = useMarkAllNotificationsReadMutation();

  const onSelect = async (item: UserNotification) => {
    const target = internalPath(item.actionUrl);
    try {
      if (!item.isRead) await markRead.mutateAsync(item.id);
    } catch (err) {
      showError("Error", getApiErrorMessage(err, "Could not mark the notification as read."));
    }
    if (target) {
      setOpen(false);
      navigate(target);
    }
  };

  const onMarkAll = async () => {
    try {
      await markAllRead.mutateAsync();
    } catch (err) {
      showError("Error", getApiErrorMessage(err, "Could not mark notifications as read."));
    }
  };

  const items = data?.notifications ?? [];

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative size-8"
          aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
        >
          <IconBell className="size-5" />
          {unreadCount > 0 ? (
            <span className="bg-destructive absolute -top-0.5 -right-0.5 flex min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-4 font-semibold text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <p className="text-sm font-semibold">Notifications</p>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            disabled={unreadCount === 0}
            loading={markAllRead.isPending}
            onClick={() => void onMarkAll()}
          >
            Mark all read
          </Button>
        </div>
        <div className="max-h-96 overflow-y-auto">
          {isLoading ? (
            <div className="space-y-2 p-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : error ? (
            <QueryError
              className="m-3"
              title="Couldn't load notifications"
              error={error}
              onRetry={() => void refetch()}
            />
          ) : items.length === 0 ? (
            <p className="text-muted-foreground p-6 text-center text-sm">
              You're all caught up.
            </p>
          ) : (
            items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void onSelect(item)}
                className={cn(
                  "hover:bg-accent flex w-full flex-col gap-0.5 border-b px-3 py-2.5 text-left last:border-b-0",
                  !item.isRead && "bg-primary/5",
                )}
              >
                <span className="flex items-center gap-2 text-sm font-medium">
                  {!item.isRead ? (
                    <span className="bg-primary size-2 shrink-0 rounded-full" aria-hidden />
                  ) : null}
                  <span className="truncate">{item.title}</span>
                </span>
                <span className="text-muted-foreground line-clamp-2 text-xs">
                  {item.message}
                </span>
                <span className="text-muted-foreground text-[11px]">
                  {formatDisplayDate(item.createdAt)}
                </span>
              </button>
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

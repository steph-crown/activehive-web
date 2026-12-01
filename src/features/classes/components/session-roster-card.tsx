import { useState } from "react";
import { IconDownload } from "@tabler/icons-react";

import { QueryError } from "@/components/molecules/query-error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { downloadBlobFile } from "@/lib/download-blob-file";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { classAttendanceApi, useSessionRosterQuery } from "../services";
import type { SessionRosterMember } from "../types";

function memberLabel(member?: SessionRosterMember | null): string {
  const name = `${member?.firstName ?? ""} ${member?.lastName ?? ""}`.trim();
  return name || member?.email || "Unknown member";
}

function statusLabel(status: string): string {
  return status.replace(/_/g, " ");
}

/** Read-only roster for one session: booked members, waitlist and seat counts. */
export function SessionRosterCard({ sessionId }: { sessionId: string }) {
  const roster = useSessionRosterQuery(sessionId);
  const { showError } = useToast();
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await classAttendanceApi.exportSessionRoster(sessionId);
      downloadBlobFile(blob, `class-attendees-${sessionId}.csv`);
    } catch (error) {
      showError("Export failed", getApiErrorMessage(error, "Could not export the roster."));
    } finally {
      setExporting(false);
    }
  };

  if (roster.isLoading) {
    return (
      <Card className="rounded-md border-[#F4F4F4] bg-white shadow-none">
        <CardContent className="space-y-3 p-4">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </CardContent>
      </Card>
    );
  }

  if (roster.isError) {
    return (
      <QueryError
        title="Could not load the session roster"
        error={roster.error}
        onRetry={() => void roster.refetch()}
      />
    );
  }

  const bookings = roster.data?.bookings ?? [];
  const waitlist = roster.data?.waitlist ?? [];
  const stats = roster.data?.statistics;

  return (
    <Card className="rounded-md border-[#F4F4F4] bg-white shadow-none">
      <CardContent className="space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-lg font-semibold">Session roster</p>
            {stats ? (
              <p className="text-muted-foreground text-sm">
                {stats.bookedSeats} of {stats.totalSeats} seats booked ·{" "}
                {stats.availableSeats} available · {stats.waitlistCount} waiting
              </p>
            ) : null}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={exporting}
            onClick={() => void handleExport()}
          >
            <IconDownload className="size-4" />
            {exporting ? "Exporting..." : "Export CSV"}
          </Button>
        </div>

        <section aria-label="Booked members" className="space-y-2">
          <h3 className="text-sm font-medium">Bookings ({bookings.length})</h3>
          {bookings.length === 0 ? (
            <p className="text-muted-foreground text-sm">No bookings for this session yet.</p>
          ) : (
            <ul className="divide-y rounded-md border">
              {bookings.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{memberLabel(b.member)}</p>
                    {b.member?.email ? (
                      <p className="text-muted-foreground truncate text-xs">{b.member.email}</p>
                    ) : null}
                  </div>
                  <Badge
                    variant={b.status === "cancelled" || b.status === "no_show" ? "destructive" : "secondary"}
                    className="capitalize"
                  >
                    {statusLabel(b.status)}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Waitlist" className="space-y-2">
          <h3 className="text-sm font-medium">Waitlist ({waitlist.length})</h3>
          {waitlist.length === 0 ? (
            <p className="text-muted-foreground text-sm">Nobody is on the waitlist.</p>
          ) : (
            <ul className="divide-y rounded-md border">
              {waitlist.map((w) => (
                <li key={w.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      #{w.position} {memberLabel(w.member)}
                    </p>
                    {w.member?.email ? (
                      <p className="text-muted-foreground truncate text-xs">{w.member.email}</p>
                    ) : null}
                  </div>
                  <Badge variant="secondary" className="capitalize">
                    {statusLabel(w.status)}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>
      </CardContent>
    </Card>
  );
}

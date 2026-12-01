import { useState } from "react";
import { IconDownload, IconUserPlus } from "@tabler/icons-react";

import { QueryError } from "@/components/molecules/query-error";
import { ReasonDialog } from "@/components/molecules/reason-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { downloadBlobFile } from "@/lib/download-blob-file";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { useAccess } from "@/features/access/hooks/use-access";
import { PERMISSIONS } from "@/features/access/lib/permissions";
import { BookMemberDialog } from "./book-member-dialog";
import {
  classAttendanceApi,
  useCancelBookingMutation,
  useCorrectAttendanceMutation,
  usePromoteWaitlistMutation,
  useSessionRosterQuery,
} from "../services";
import type { SessionRosterBooking, SessionRosterMember } from "../types";

function memberLabel(member?: SessionRosterMember | null): string {
  const name = `${member?.firstName ?? ""} ${member?.lastName ?? ""}`.trim();
  return name || member?.email || "Unknown member";
}

function statusLabel(status: string): string {
  return status.replace(/_/g, " ");
}

/** Roster for one session: booked members, waitlist and seat counts. */
export function SessionRosterCard({
  sessionId,
  locationId,
}: {
  sessionId: string;
  locationId?: string;
}) {
  const { can } = useAccess();
  const canManageAttendance = can(PERMISSIONS.classesAttendanceManage);
  const canBook = can(PERMISSIONS.classesBookingsManage);
  const [bookOpen, setBookOpen] = useState(false);
  const correct = useCorrectAttendanceMutation();

  const setBookingStatus = async (
    booking: SessionRosterBooking,
    status: "completed" | "no_show" | "booked",
  ) => {
    try {
      await correct.mutateAsync({
        classScheduleId: sessionId,
        bookingId: booking.id,
        payload: { status },
      });
      showSuccess("Attendance updated", `${memberLabel(booking.member)} is now ${statusLabel(status)}.`);
    } catch (error) {
      showError("Couldn't update attendance", getApiErrorMessage(error, "Please try again."));
    }
  };

  const roster = useSessionRosterQuery(sessionId);
  const { showError, showSuccess } = useToast();
  const [exporting, setExporting] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<SessionRosterBooking | null>(null);
  const cancelBooking = useCancelBookingMutation();
  const promote = usePromoteWaitlistMutation();

  const confirmCancel = async (reason: string | undefined) => {
    if (!cancelTarget) return;
    try {
      const result = await cancelBooking.mutateAsync({
        bookingId: cancelTarget.id,
        reason,
      });
      showSuccess("Booking cancelled", result.message || "The member has been notified.");
      setCancelTarget(null);
    } catch (error) {
      showError("Couldn't cancel booking", getApiErrorMessage(error, "Please try again."));
    }
  };

  const promoteEntry = async (waitlistId: string) => {
    try {
      const result = await promote.mutateAsync(waitlistId);
      showSuccess("Member promoted", result.message || "The member is now booked.");
    } catch (error) {
      showError("Couldn't promote member", getApiErrorMessage(error, "Please try again."));
    }
  };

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
          <div className="flex items-center gap-2">
            {canBook ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setBookOpen(true)}
              >
                <IconUserPlus className="size-4" />
                Book member
              </Button>
            ) : null}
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
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge
                      variant={b.status === "cancelled" || b.status === "no_show" ? "destructive" : b.status === "completed" ? "default" : "secondary"}
                      className="capitalize"
                    >
                      {statusLabel(b.status)}
                    </Badge>
                    {canManageAttendance && b.status !== "cancelled" ? (
                      <>
                        {b.status !== "completed" ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={correct.isPending}
                            onClick={() => void setBookingStatus(b, "completed")}
                          >
                            Attended
                          </Button>
                        ) : null}
                        {b.status !== "no_show" ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={correct.isPending}
                            onClick={() => void setBookingStatus(b, "no_show")}
                          >
                            No-show
                          </Button>
                        ) : null}
                        {b.status !== "booked" ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={correct.isPending}
                            onClick={() => void setBookingStatus(b, "booked")}
                          >
                            Reset
                          </Button>
                        ) : null}
                      </>
                    ) : null}
                    {b.status === "booked" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setCancelTarget(b)}
                      >
                        Cancel booking
                      </Button>
                    ) : null}
                  </div>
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
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge variant="secondary" className="capitalize">
                      {statusLabel(w.status)}
                    </Badge>
                    {w.status === "waiting" || w.status === "notified" || w.status === "offered" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        loading={promote.isPending && promote.variables === w.id}
                        disabled={promote.isPending}
                        onClick={() => void promoteEntry(w.id)}
                      >
                        Promote
                      </Button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </CardContent>
      <BookMemberDialog
        open={bookOpen}
        sessionId={sessionId}
        locationId={locationId}
        onClose={() => setBookOpen(false)}
      />
      <ReasonDialog
        open={cancelTarget !== null}
        title="Cancel this booking?"
        description={`${memberLabel(cancelTarget?.member)} will be told their booking was cancelled, and the seat is offered to the waitlist. This only works for sessions that haven't started.`}
        confirmLabel="Cancel booking"
        cancelLabel="Keep booking"
        reasonLabel="Reason shown to the member (optional)"
        destructive
        loading={cancelBooking.isPending}
        onConfirm={(reason) => void confirmCancel(reason)}
        onClose={() => setCancelTarget(null)}
      />
    </Card>
  );
}

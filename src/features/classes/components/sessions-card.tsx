import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { gymNow } from "@/lib/gym-time";
import { describeRecurrence, isCancelledSession, splitSessions } from "../lib/sessions";
import type { Class, ClassSchedule } from "../types";
import {
  formatScheduleDateOnly,
  formatScheduleTimeRange12h,
} from "../utils/format-schedule-display";
import { AddSessionDialog } from "./add-session-dialog";
import {
  CancelSessionDialog,
  EditSeriesDialog,
  EditSessionDialog,
  EndSeriesDialog,
} from "./session-dialogs";

const PAGE_SIZE = 8;

function SessionList({
  title,
  sessions,
  classId,
  emptyMessage,
  onEdit,
  onCancel,
}: {
  title: string;
  sessions: ClassSchedule[];
  classId: string;
  emptyMessage: string;
  onEdit?: (session: ClassSchedule) => void;
  onCancel?: (session: ClassSchedule) => void;
}) {
  const [limit, setLimit] = useState(PAGE_SIZE);

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      {sessions.length === 0 ? (
        <p className="text-muted-foreground text-sm">{emptyMessage}</p>
      ) : (
        sessions.slice(0, limit).map((session) => {
          const cancelled = isCancelledSession(session);
          return (
            <div
              key={session.id}
              className="flex flex-col gap-3 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  {formatScheduleDateOnly(session.date)}
                  {cancelled ? <Badge variant="destructive">Cancelled</Badge> : null}
                  {!cancelled && session.isException ? (
                    <Badge variant="outline">Changed</Badge>
                  ) : null}
                </p>
                <p className="text-muted-foreground text-xs">
                  {formatScheduleTimeRange12h(session.startTime, session.endTime)}
                </p>
                {(session.cancellationReason ?? session.notes) ? (
                  <p className="text-muted-foreground mt-1 text-xs">
                    {cancelled ? session.cancellationReason : session.notes}
                  </p>
                ) : null}
              </div>
              {cancelled ? null : (
                <div className="flex flex-wrap gap-2">
                  {onEdit ? (
                    <Button variant="outline" size="sm" onClick={() => onEdit(session)}>
                      Edit
                    </Button>
                  ) : null}
                  {onCancel ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive"
                      onClick={() => onCancel(session)}
                    >
                      Cancel session
                    </Button>
                  ) : null}
                  <Button variant="outline" size="sm" asChild>
                    <Link
                      to={`/dashboard/classes/${classId}?${new URLSearchParams({
                        classScheduleId: session.id,
                      }).toString()}`}
                    >
                      View attendance
                    </Link>
                  </Button>
                </div>
              )}
            </div>
          );
        })
      )}
      {sessions.length > limit ? (
        <Button variant="link" size="sm" onClick={() => setLimit(limit + PAGE_SIZE)}>
          Show more ({sessions.length - limit})
        </Button>
      ) : null}
    </div>
  );
}

export function SessionsCard({ classItem }: { classItem: Class }) {
  const [editing, setEditing] = useState<ClassSchedule | null>(null);
  const [cancelling, setCancelling] = useState<ClassSchedule | null>(null);
  const [isEditingSeries, setIsEditingSeries] = useState(false);
  const [isEndingSeries, setIsEndingSeries] = useState(false);
  const [isAddingSession, setIsAddingSession] = useState(false);
  const { upcoming, past } = splitSessions(classItem.schedules ?? []);
  const rule = classItem.recurrence;
  const seriesEnded = Boolean(
    rule?.endDate && rule.endDate.slice(0, 10) < gymNow().date,
  );

  return (
    <Card className="rounded-md bg-card p-6 shadow-none">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">Schedules</h2>
        <Button variant="outline" size="sm" onClick={() => setIsAddingSession(true)}>
          Add session
        </Button>
      </div>
      {rule ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
          <p className="text-sm">{describeRecurrence(rule)}</p>
          {seriesEnded ? (
            <Badge variant="secondary">Ended</Badge>
          ) : (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setIsEditingSeries(true)}>
                Edit pattern
              </Button>
              <Button variant="outline" size="sm" onClick={() => setIsEndingSeries(true)}>
                End series
              </Button>
            </div>
          )}
        </div>
      ) : null}

      <SessionList
        title="Upcoming"
        sessions={upcoming}
        classId={classItem.id}
        emptyMessage="No upcoming sessions."
        onEdit={setEditing}
        onCancel={setCancelling}
      />
      <SessionList
        title="Past"
        sessions={past}
        classId={classItem.id}
        emptyMessage="No past sessions."
      />

      <AddSessionDialog
        classItem={classItem}
        open={isAddingSession}
        onClose={() => setIsAddingSession(false)}
      />
      <EditSessionDialog
        classId={classItem.id}
        session={editing}
        onClose={() => setEditing(null)}
      />
      <CancelSessionDialog
        classId={classItem.id}
        session={cancelling}
        onClose={() => setCancelling(null)}
      />
      {rule ? (
        <>
          <EditSeriesDialog
            classId={classItem.id}
            rule={rule}
            open={isEditingSeries}
            onClose={() => setIsEditingSeries(false)}
          />
          <EndSeriesDialog
            classId={classItem.id}
            open={isEndingSeries}
            onClose={() => setIsEndingSeries(false)}
          />
        </>
      ) : null}
    </Card>
  );
}

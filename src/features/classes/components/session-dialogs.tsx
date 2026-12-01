import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { gymNow } from "@/lib/gym-time";
import { validateRepeat, type RepeatValues } from "../lib/class-schema";
import { toApiTime } from "../lib/sessions";
import {
  useCancelSessionMutation,
  useEndRecurrenceMutation,
  useUpdateRecurrenceMutation,
  useUpdateSessionMutation,
} from "../services";
import type { ClassRecurrence, ClassSchedule } from "../types";
import { formatScheduleDateOnly } from "../utils/format-schedule-display";
import { RepeatFields } from "./repeat-fields";

function ActionDialog({
  open,
  onClose,
  title,
  description,
  submitLabel,
  destructive = false,
  isPending,
  onSubmit,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  submitLabel: string;
  destructive?: boolean;
  isPending: boolean;
  onSubmit: () => void | Promise<void>;
  children: ReactNode;
}) {
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void onSubmit();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !isPending && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          {children}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
              Close
            </Button>
            <Button
              type="submit"
              variant={destructive ? "destructive" : "default"}
              loading={isPending}
            >
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const notified = (count: number) =>
  count > 0 ? ` ${count} booked member${count === 1 ? " was" : "s were"} notified.` : "";

export function EditSessionDialog({
  classId,
  session,
  onClose,
}: {
  classId: string;
  session: ClassSchedule | null;
  onClose: () => void;
}) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync, isPending } = useUpdateSessionMutation(classId);
  const [values, setValues] = useState({ date: "", startTime: "", endTime: "", notes: "" });

  useEffect(() => {
    if (!session) return;
    setValues({
      date: session.date.slice(0, 10),
      startTime: session.startTime.slice(0, 5),
      endTime: session.endTime.slice(0, 5),
      notes: session.notes ?? "",
    });
  }, [session]);

  const submit = async () => {
    if (!session) return;
    const now = gymNow();
    if (!values.date || !values.startTime || !values.endTime) {
      showError("Missing details", "Date, start time and end time are required.");
      return;
    }
    if (values.endTime <= values.startTime) {
      showError("Check the times", "The end time must be after the start time.");
      return;
    }
    if (`${values.date} ${values.startTime}` <= `${now.date} ${now.time}`) {
      showError("Check the date", "The session must start in the future.");
      return;
    }
    try {
      const result = await mutateAsync({
        scheduleId: session.id,
        payload: {
          date: values.date,
          startTime: toApiTime(values.startTime),
          endTime: toApiTime(values.endTime),
          notes: values.notes,
        },
      });
      showSuccess("Session updated", `Saved.${notified(result.membersNotified)}`);
      onClose();
    } catch (error) {
      showError("Could not update session", getApiErrorMessage(error, "Please try again."));
    }
  };

  return (
    <ActionDialog
      open={Boolean(session)}
      onClose={onClose}
      title="Edit session"
      description="Only this session changes. Booked members are told if the time moves."
      submitLabel="Save session"
      isPending={isPending}
      onSubmit={submit}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        {(
          [
            ["date", "Date", "date"],
            ["startTime", "Start time", "time"],
            ["endTime", "End time", "time"],
          ] as const
        ).map(([key, label, type]) => (
          <div key={key} className="grid gap-2">
            <Label htmlFor={`session-${key}`}>{label}</Label>
            <Input
              id={`session-${key}`}
              type={type}
              value={values[key]}
              onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
            />
          </div>
        ))}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="session-notes">Notes</Label>
        <Textarea
          id="session-notes"
          maxLength={500}
          value={values.notes}
          onChange={(e) => setValues((v) => ({ ...v, notes: e.target.value }))}
        />
      </div>
    </ActionDialog>
  );
}

export function CancelSessionDialog({
  classId,
  session,
  onClose,
}: {
  classId: string;
  session: ClassSchedule | null;
  onClose: () => void;
}) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync, isPending } = useCancelSessionMutation(classId);
  const [reason, setReason] = useState("");

  useEffect(() => setReason(""), [session]);

  const submit = async () => {
    if (!session) return;
    try {
      const result = await mutateAsync({
        scheduleId: session.id,
        reason: reason.trim() || undefined,
      });
      showSuccess("Session cancelled", `Done.${notified(result.membersNotified)}`);
      onClose();
    } catch (error) {
      showError("Could not cancel session", getApiErrorMessage(error, "Please try again."));
    }
  };

  return (
    <ActionDialog
      open={Boolean(session)}
      onClose={onClose}
      title="Cancel this session?"
      description={
        session
          ? `${formatScheduleDateOnly(session.date)}. Booked members are notified. This can't be undone.`
          : ""
      }
      submitLabel="Cancel session"
      destructive
      isPending={isPending}
      onSubmit={submit}
    >
      <div className="grid gap-2">
        <Label htmlFor="cancel-reason">Reason (optional)</Label>
        <Textarea
          id="cancel-reason"
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </div>
    </ActionDialog>
  );
}

const toRepeatValues = (rule: ClassRecurrence): RepeatValues => ({
  frequency: rule.frequency,
  interval: rule.interval ?? 1,
  daysOfWeek: rule.daysOfWeek ?? [],
  startDate: rule.startDate.slice(0, 10),
  endDate: rule.endDate?.slice(0, 10) ?? "",
  startTime: rule.startTime.slice(0, 5),
});

export function EditSeriesDialog({
  classId,
  rule,
  open,
  onClose,
}: {
  classId: string;
  rule: ClassRecurrence;
  open: boolean;
  onClose: () => void;
}) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync, isPending } = useUpdateRecurrenceMutation(classId);
  const [values, setValues] = useState(() => toRepeatValues(rule));
  const [endTime, setEndTime] = useState(rule.endTime.slice(0, 5));
  const [error, setError] = useState<ReturnType<typeof validateRepeat>>(null);

  useEffect(() => {
    if (!open) return;
    setValues(toRepeatValues(rule));
    setEndTime(rule.endTime.slice(0, 5));
    setError(null);
  }, [open, rule]);

  const submit = async () => {
    const problem = validateRepeat(values, endTime);
    setError(problem);
    if (problem) return;
    try {
      const { changes } = await mutateAsync({
        frequency: values.frequency,
        interval: values.interval,
        ...(values.frequency === "weekly" ? { daysOfWeek: values.daysOfWeek } : {}),
        startDate: values.startDate,
        endDate: values.endDate || undefined,
        startTime: toApiTime(values.startTime),
        endTime: toApiTime(endTime),
        // A count limit has no input here; keep it unless an end date replaces it.
        occurrenceCount: values.endDate ? undefined : rule.occurrenceCount,
      });
      showSuccess(
        "Pattern updated",
        `${changes.created} added, ${changes.rescheduled} moved, ${changes.cancelled} cancelled.${notified(changes.membersNotified)}`,
      );
      onClose();
    } catch (err) {
      showError("Could not update the pattern", getApiErrorMessage(err, "Please try again."));
    }
  };

  return (
    <ActionDialog
      open={open}
      onClose={onClose}
      title="Edit repeat pattern"
      description="Future sessions are updated. Sessions you changed individually are left as they are."
      submitLabel="Save pattern"
      isPending={isPending}
      onSubmit={submit}
    >
      <RepeatFields idPrefix="edit-series" value={values} onChange={setValues} error={error} />
      <div className="grid gap-2">
        <Label htmlFor="edit-series-end-time">End time</Label>
        <Input
          id="edit-series-end-time"
          type="time"
          value={endTime}
          onChange={(e) => setEndTime(e.target.value)}
        />
      </div>
    </ActionDialog>
  );
}

export function EndSeriesDialog({
  classId,
  open,
  onClose,
}: {
  classId: string;
  open: boolean;
  onClose: () => void;
}) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync, isPending } = useEndRecurrenceMutation(classId);
  const [lastDate, setLastDate] = useState(gymNow().date);
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (!open) return;
    setLastDate(gymNow().date);
    setReason("");
  }, [open]);

  const submit = async () => {
    if (!lastDate || lastDate < gymNow().date) {
      showError("Check the date", "The last date can't be in the past.");
      return;
    }
    try {
      const { changes } = await mutateAsync({
        lastDate,
        reason: reason.trim() || undefined,
      });
      showSuccess(
        "Series ended",
        `${changes.removed + changes.cancelled} later session(s) removed or cancelled.${notified(changes.membersNotified)}`,
      );
      onClose();
    } catch (error) {
      showError("Could not end the series", getApiErrorMessage(error, "Please try again."));
    }
  };

  return (
    <ActionDialog
      open={open}
      onClose={onClose}
      title="End this series?"
      description="Sessions after the last date are removed, or cancelled with members notified. Past sessions are kept."
      submitLabel="End series"
      destructive
      isPending={isPending}
      onSubmit={submit}
    >
      <div className="grid gap-2">
        <Label htmlFor="end-series-date">Last date the class runs</Label>
        <Input
          id="end-series-date"
          type="date"
          min={gymNow().date}
          value={lastDate}
          onChange={(e) => setLastDate(e.target.value)}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="end-series-reason">Reason (optional)</Label>
        <Textarea
          id="end-series-reason"
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </div>
    </ActionDialog>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { QueryError } from "@/components/molecules/query-error";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MultiSelect } from "@/components/ui/multi-select";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useMembersQuery } from "@/features/members/services";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { isCancelledSession, splitSessions } from "../lib/sessions";
import {
  useAddClassScheduleAttendanceMutation,
  useSessionRosterQuery,
} from "../services";
import type { Class } from "../types";
import { formatScheduleSessionLabel } from "../utils/format-schedule-display";

const MAX_PROOF_BYTES = 10 * 1024 * 1024;
const PROOF_TYPES = ["image/png", "image/jpeg", "application/pdf"];

const schema = yup.object({
  classScheduleId: yup.string().required("Select a session"),
  memberIds: yup
    .array()
    .of(yup.string().required())
    .required()
    .test(
      "attendees",
      "Select at least one member who attended, or mark the rest as no-show",
      (ids, ctx) => ids.length > 0 || Boolean(ctx.parent.markRemainingAsNoShow),
    ),
  notes: yup.string().defined(),
  markRemainingAsNoShow: yup.boolean().defined(),
});

type FormValues = yup.InferType<typeof schema>;

export interface AddClassAttendanceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  classItem: Class;
  onSuccess: () => void;
}

const personName = (
  person?: { firstName?: string; lastName?: string; email?: string } | null,
) =>
  `${person?.firstName ?? ""} ${person?.lastName ?? ""}`.trim() ||
  person?.email ||
  "Unknown";

export function AddClassAttendanceModal({
  open,
  onOpenChange,
  classItem,
  onSuccess,
}: Readonly<AddClassAttendanceModalProps>) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync: addAttendance, isPending } =
    useAddClassScheduleAttendanceMutation();
  const [proof, setProof] = useState<File | null>(null);

  // Only sessions that have started can be marked, latest first.
  const sessions = useMemo(
    () =>
      splitSessions(classItem.schedules ?? []).past.filter(
        (s) => !isCancelledSession(s),
      ),
    [classItem.schedules],
  );

  const form = useForm<FormValues>({
    resolver: yupResolver(schema),
    defaultValues: {
      classScheduleId: "",
      memberIds: [],
      notes: "",
      markRemainingAsNoShow: false,
    },
  });
  const [sessionId, selectedIds] = useWatch({
    control: form.control,
    name: ["classScheduleId", "memberIds"],
  });

  const roster = useSessionRosterQuery(open ? sessionId : "");
  const members = useMembersQuery(classItem.locationId ?? undefined, {
    enabled: open,
  });

  const bookings = roster.data?.bookings;
  const booked = useMemo(
    () => (bookings ?? []).filter((b) => b.status === "booked"),
    [bookings],
  );

  const options = useMemo(() => {
    const byId = new Map<string, string>();
    // A cancelled or no-show booking can't be changed, so don't offer it.
    const closed = new Set(
      (bookings ?? [])
        .filter((b) => b.status !== "booked")
        .map((b) => b.memberId),
    );
    for (const booking of booked) {
      byId.set(booking.memberId, `${personName(booking.member)} (booked)`);
    }
    // Walk-ins must have an active membership.
    for (const sub of members.data ?? []) {
      if (sub.status !== "active" || !sub.member?.id) continue;
      if (closed.has(sub.member.id) || byId.has(sub.member.id)) continue;
      byId.set(sub.member.id, personName(sub.member));
    }
    return Array.from(byId, ([value, label]) => ({ value, label }));
  }, [bookings, booked, members.data]);

  const wasOpen = useRef(false);
  useEffect(() => {
    if (open && !wasOpen.current) {
      form.reset({
        classScheduleId: sessions[0]?.id ?? "",
        memberIds: [],
        notes: "",
        markRemainingAsNoShow: false,
      });
      setProof(null);
    }
    wasOpen.current = open;
  }, [open, sessions, form]);

  // Start from the session's bookings; staff untick whoever didn't come.
  const prefilledFor = useRef("");
  useEffect(() => {
    if (!open) {
      prefilledFor.current = "";
      return;
    }
    if (!bookings || prefilledFor.current === sessionId) return;
    prefilledFor.current = sessionId;
    form.setValue(
      "memberIds",
      booked.map((b) => b.memberId),
    );
  }, [open, bookings, booked, sessionId, form]);

  const noShowCount = booked.filter(
    (b) => !selectedIds.includes(b.memberId),
  ).length;

  const onProofChange = (file: File | undefined) => {
    if (file && (!PROOF_TYPES.includes(file.type) || file.size > MAX_PROOF_BYTES)) {
      showError("Unsupported file", "Attach a PNG, JPG or PDF of 10MB or less.");
      setProof(null);
      return false;
    }
    setProof(file ?? null);
    return true;
  };

  const onSubmit = async (data: FormValues) => {
    try {
      await addAttendance({
        classId: classItem.id,
        classScheduleId: data.classScheduleId,
        payload: {
          memberIds: data.memberIds,
          notes: data.notes.trim() || undefined,
          attendanceProof: proof ?? undefined,
          markRemainingAsNoShow: data.markRemainingAsNoShow || undefined,
        },
      });
      showSuccess("Attendance recorded", "Attendance was saved.");
      onSuccess();
    } catch (error) {
      showError(
        "Could not save attendance",
        getApiErrorMessage(error, "Something went wrong. Try again."),
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add attendance</DialogTitle>
          <DialogDescription>
            Booked members are ticked for you. Anyone left unticked stays booked
            and is settled automatically after the session, or you can mark them
            as no-show below. Entries can be corrected afterwards from the
            session roster.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="classScheduleId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Session *</FormLabel>
                  <Select
                    onValueChange={(value) => {
                      field.onChange(value);
                      form.setValue("memberIds", []);
                      prefilledFor.current = "";
                    }}
                    value={field.value}
                    disabled={sessions.length === 0}
                  >
                    <FormControl>
                      <SelectTrigger className="!h-10 w-full">
                        <SelectValue
                          placeholder={
                            sessions.length
                              ? "Select date & time"
                              : "No session has started yet"
                          }
                        />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {sessions.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {formatScheduleSessionLabel(s)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {roster.isError ? (
              <QueryError
                title="Couldn't load this session's bookings"
                error={roster.error}
                onRetry={() => void roster.refetch()}
              />
            ) : null}

            <FormField
              control={form.control}
              name="memberIds"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Members who attended *</FormLabel>
                  <FormControl>
                    <MultiSelect
                      options={options}
                      value={field.value}
                      onValueChange={field.onChange}
                      placeholder="Select members…"
                      emptyMessage="No eligible members"
                      loading={roster.isLoading || members.isLoading}
                      multipleSelectedText="members selected"
                    />
                  </FormControl>
                  <p className="text-muted-foreground text-xs">
                    {booked.length} booked. You can also add walk-ins with an
                    active membership.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes (optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="e.g. Full session completed"
                      className="min-h-[88px] resize-y"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-2">
              <Label htmlFor="attendance-proof">
                Sign-in sheet or photo (optional)
              </Label>
              <Input
                id="attendance-proof"
                type="file"
                accept=".png,.jpg,.jpeg,.pdf"
                onChange={(event) => {
                  if (!onProofChange(event.target.files?.[0])) {
                    event.target.value = "";
                  }
                }}
              />
            </div>

            <FormField
              control={form.control}
              name="markRemainingAsNoShow"
              render={({ field }) => (
                <FormItem className="flex items-start gap-2">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={(v) => field.onChange(v === true)}
                    />
                  </FormControl>
                  <div className="grid gap-1">
                    <FormLabel className="font-normal">
                      Mark the {noShowCount} booked member
                      {noShowCount === 1 ? "" : "s"} not ticked as no-show
                    </FormLabel>
                    <p className="text-muted-foreground text-xs">
                      Only works once the session has ended.
                    </p>
                  </div>
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                loading={isPending}
                disabled={sessions.length === 0 || !roster.isSuccess}
              >
                Save attendance
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

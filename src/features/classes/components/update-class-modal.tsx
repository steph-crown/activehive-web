import { useEffect, useRef } from "react";
import { useFieldArray, useForm, type Resolver } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { IconPlus, IconTrash } from "@tabler/icons-react";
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
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { classDetailsShape } from "../lib/class-schema";
import { isCancelledSession, sortSessions, toApiTime } from "../lib/sessions";
import { useUpdateClassMutation } from "../services";
import type { Class } from "../types";
import { ClassDetailsFields } from "./class-details-fields";

const schema = yup.object({
  ...classDetailsShape,
  isActive: yup.boolean().required(),
  schedules: yup
    .array()
    .of(
      yup.object({
        date: yup.string().required("Date is required"),
        startTime: yup.string().required("Start time is required"),
        endTime: yup
          .string()
          .required("End time is required")
          .test("after-start", "Must be after the start time", function (value) {
            const { startTime } = this.parent as { startTime?: string };
            return !value || !startTime || value > startTime;
          }),
        notes: yup.string().defined(),
      }),
    )
    .required(),
});

type Values = yup.InferType<typeof schema>;

const toFormValues = (item: Class): Values => ({
  name: item.name,
  description: item.description ?? "",
  capacity: item.capacity,
  duration: item.metadata?.duration ?? 60,
  category: item.metadata?.category ?? "",
  difficulty: item.metadata?.difficulty ?? "",
  trainerId: item.trainerId ?? "none",
  isActive: item.isActive,
  schedules: sortSessions(item.schedules ?? [])
    .filter((s) => !isCancelledSession(s))
    .map((s) => ({
      date: s.date.slice(0, 10),
      startTime: s.startTime.slice(0, 5),
      endTime: s.endTime.slice(0, 5),
      notes: s.notes ?? "",
    })),
});

interface UpdateClassModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  classItem: Class;
  onSuccess: () => void;
}

export function UpdateClassModal({
  open,
  onOpenChange,
  classItem,
  onSuccess,
}: UpdateClassModalProps) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync: updateClass, isPending } = useUpdateClassMutation();
  const form = useForm<Values>({
    resolver: yupResolver(schema) as unknown as Resolver<Values>,
    defaultValues: toFormValues(classItem),
  });
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "schedules",
  });

  // Reset only on opening, so a background refetch can't discard edits.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open && !wasOpen.current) form.reset(toFormValues(classItem));
    wasOpen.current = open;
  }, [open, classItem, form]);

  const isRecurring = Boolean(classItem.recurrence);
  const linkedPlans = classItem.plans ?? [];
  const { dirtyFields } = form.formState;

  const onSubmit = async (data: Values) => {
    // Sending schedules replaces every session, so only do it if they changed.
    const sessionsChanged = !isRecurring && Boolean(dirtyFields.schedules);
    try {
      await updateClass({
        id: classItem.id,
        payload: {
          name: data.name.trim(),
          description: data.description.trim(),
          capacity: data.capacity,
          category: data.category,
          difficulty: data.difficulty,
          duration: data.duration,
          trainerId: data.trainerId === "none" ? null : data.trainerId,
          isActive: data.isActive,
          schedules: sessionsChanged
            ? data.schedules.map((s) => ({
                date: s.date,
                startTime: toApiTime(s.startTime),
                endTime: toApiTime(s.endTime),
                notes: s.notes || undefined,
              }))
            : undefined,
        },
      });
      showSuccess("Success", "Class updated successfully!");
      onSuccess();
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Failed to update class."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Update Class</DialogTitle>
          <DialogDescription>
            Update class information for {classItem.name}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
            className="grid gap-4 py-4"
          >
            <ClassDetailsFields
              control={form.control}
              locationId={classItem.locationId}
              currentTrainer={classItem.trainer}
            />

            <FormField
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                  <FormControl>
                    <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel>Active</FormLabel>
                    <p className="text-sm text-muted-foreground">
                      Whether this class is currently active
                    </p>
                  </div>
                </FormItem>
              )}
            />

            <p className="text-muted-foreground text-sm">
              Linked membership plans:{" "}
              {linkedPlans.length
                ? linkedPlans.map((p) => p.name).join(", ")
                : "none"}
              . They can't be changed here yet.
            </p>

            {isRecurring ? (
              <p className="text-muted-foreground rounded-md border p-3 text-sm">
                This class repeats. Change its pattern or single sessions from the
                Schedules card on the class page.
              </p>
            ) : (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium">Sessions</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      append({ date: "", startTime: "", endTime: "", notes: "" })
                    }
                  >
                    <IconPlus className="h-4 w-4 " />
                    Add session
                  </Button>
                </div>
                <p className="text-muted-foreground mb-2 text-xs">
                  Editing this list replaces all sessions, which isn't possible
                  once members have booked. Use the Schedules card for those.
                </p>
                {fields.map((row, index) => (
                  <div
                    key={row.id}
                    className="mb-2 grid grid-cols-[1fr_1fr_1fr_auto] items-start gap-2"
                  >
                    {(
                      [
                        ["date", "Date", "date"],
                        ["startTime", "Start Time", "time"],
                        ["endTime", "End Time", "time"],
                      ] as const
                    ).map(([key, label, type]) => (
                      <FormField
                        key={key}
                        control={form.control}
                        name={`schedules.${index}.${key}`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs">{label}</FormLabel>
                            <FormControl>
                              <Input type={type} {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    ))}
                    <button
                      type="button"
                      onClick={() => remove(index)}
                      disabled={fields.length === 1}
                      aria-label="Remove session"
                      className="mt-6 flex h-10 items-center justify-center text-muted-foreground transition-colors hover:text-destructive disabled:pointer-events-none disabled:opacity-50"
                    >
                      <IconTrash className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={isPending}>
                Update Class
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

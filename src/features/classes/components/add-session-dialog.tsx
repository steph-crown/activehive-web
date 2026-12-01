import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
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
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TimeSelect } from "@/components/ui/time-select";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { gymNow } from "@/lib/gym-time";
import { useRestartClassMutation } from "../services";
import type { Class } from "../types";

const addSessionSchema = yup.object({
  date: yup
    .string()
    .required("Date is required")
    .test(
      "not-past",
      "Date cannot be in the past",
      (value) => !value || value >= gymNow().date,
    ),
  startTime: yup.string().required("Start time is required"),
  endTime: yup
    .string()
    .required("End time is required")
    .test("after-start", "End must be after the start", function (value) {
      const start = this.parent.startTime as string | undefined;
      return !value || !start || value > start;
    }),
  notes: yup.string().defined(),
});
type AddSessionValues = yup.InferType<typeof addSessionSchema>;

const emptyValues: AddSessionValues = {
  date: "",
  startTime: "",
  endTime: "",
  notes: "",
};

/** Adds one more session to an existing class (the API calls this restarting it). */
export function AddSessionDialog({
  classItem,
  open,
  onClose,
}: {
  classItem: Class;
  open: boolean;
  onClose: () => void;
}) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync, isPending } = useRestartClassMutation();
  const form = useForm<AddSessionValues>({
    resolver: yupResolver(addSessionSchema) as unknown as Resolver<AddSessionValues>,
    defaultValues: emptyValues,
  });

  useEffect(() => {
    if (open) form.reset(emptyValues);
  }, [open, form]);

  const onSubmit = async (values: AddSessionValues) => {
    try {
      await mutateAsync({
        classId: classItem.id,
        date: values.date,
        startTime: values.startTime,
        endTime: values.endTime,
        notes: values.notes.trim() || undefined,
      });
      showSuccess("Session added", "The new session is on the schedule.");
      onClose();
    } catch (error) {
      showError("Could not add session", getApiErrorMessage(error, "Please try again."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !isPending && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add a session</DialogTitle>
          <DialogDescription>
            Schedule another session of {classItem.name} on a date and time of
            your choice.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Date *</FormLabel>
                  <FormControl>
                    <Input type="date" min={gymNow().date} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 items-start gap-4">
              <FormField
                control={form.control}
                name="startTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Start time *</FormLabel>
                    <FormControl>
                      <TimeSelect value={field.value} onChange={field.onChange} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="endTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>End time *</FormLabel>
                    <FormControl>
                      <TimeSelect value={field.value} onChange={field.onChange} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes (optional)</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={isPending}
              >
                Close
              </Button>
              <Button type="submit" loading={isPending}>
                Add session
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

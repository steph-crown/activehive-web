import { useEffect } from "react";
import { useForm } from "react-hook-form";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { useCancelSubscriptionMutation } from "../services";
import type { CancellationReason } from "../types";

const REASONS: Record<CancellationReason, string> = {
  too_expensive: "Too expensive",
  not_using_enough: "Not using it enough",
  missing_features: "Missing features",
  switching_provider: "Switching provider",
  technical_issues: "Technical issues",
  poor_support: "Poor support",
  closing_business: "Closing the business",
  other: "Other",
};

const schema = yup.object({
  reason: yup
    .mixed<CancellationReason>()
    .oneOf(Object.keys(REASONS) as CancellationReason[], "Choose a reason")
    .required("Choose a reason"),
  note: yup.string().defined().max(500, "Keep it under 500 characters"),
});

type Values = yup.InferType<typeof schema>;

export function CancelSubscriptionDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync: cancel, isPending } = useCancelSubscriptionMutation();
  const form = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: { reason: undefined, note: "" },
  });

  useEffect(() => {
    if (!open) form.reset({ reason: undefined, note: "" });
  }, [open, form]);

  const onSubmit = async ({ reason, note }: Values) => {
    try {
      await cancel({ reason, note: note.trim() || undefined });
      showSuccess("Subscription cancelled", "You won't be billed again.");
      onOpenChange(false);
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Failed to cancel subscription."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel subscription?</DialogTitle>
          <DialogDescription>
            Any period you've already paid for, or an unfinished trial, stays
            usable until it ends. A plan with no end date is cancelled
            immediately.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason</FormLabel>
                  <Select value={field.value ?? ""} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Choose a reason" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {Object.entries(REASONS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Anything else? (optional)</FormLabel>
                  <FormControl>
                    <Textarea {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => onOpenChange(false)}
              >
                Keep subscription
              </Button>
              <Button type="submit" variant="destructive" loading={isPending}>
                Cancel subscription
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

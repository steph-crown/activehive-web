import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { formatNgn } from "@/lib/format-ngn";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { useRequestRefundMutation } from "../services/transactions";

const makeSchema = (refundable: number) =>
  yup.object({
    reason: yup
      .string()
      .trim()
      .min(3, "Give a reason of at least 3 characters")
      .max(500, "Keep the reason under 500 characters")
      .required("Give a reason"),
    amount: yup
      .string()
      .trim()
      .defined()
      .test("amount", `Enter an amount up to ${formatNgn(refundable, { decimals: true })}`, (value) => {
        if (!value) return true;
        const n = Number(value);
        return Number.isFinite(n) && n >= 0.01 && n <= refundable && Math.round(n * 100) === n * 100;
      }),
    cancelMembership: yup.boolean().defined(),
  });
type Values = yup.InferType<ReturnType<typeof makeSchema>>;

type Props = {
  open: boolean;
  paymentId: string;
  refundable: number;
  onClose: () => void;
};

/** Refund all or part of a payment. Leave the amount empty to refund everything left. */
export function RefundDialog({ open, paymentId, refundable, onClose }: Props) {
  const { showSuccess, showError } = useToast();
  const mutation = useRequestRefundMutation();
  // One key per opening: a retry after a network error refunds once.
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const form = useForm<Values>({
    resolver: yupResolver(makeSchema(refundable)),
    defaultValues: { reason: "", amount: "", cancelMembership: false },
  });

  useEffect(() => {
    if (open) {
      setIdempotencyKey(crypto.randomUUID());
      form.reset({ reason: "", amount: "", cancelMembership: false });
    }
  }, [open, form]);

  const onSubmit = (values: Values) => {
    mutation.mutate(
      {
        paymentId,
        payload: {
          reason: values.reason.trim(),
          amount: values.amount ? Number(values.amount) : undefined,
          cancelMembership: values.cancelMembership || undefined,
          idempotencyKey,
        },
      },
      {
        onSuccess: () => {
          showSuccess("Refund requested", "The refund is being processed.");
          onClose();
        },
        onError: (error) =>
          showError("Couldn't request refund", getApiErrorMessage(error, "Please try again.")),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !mutation.isPending && onClose()}>
      <DialogContent>
        <Form {...form}>
          <form noValidate className="grid gap-4" onSubmit={form.handleSubmit(onSubmit)}>
            <DialogHeader>
              <DialogTitle>Refund payment</DialogTitle>
              <DialogDescription>
                Up to {formatNgn(refundable, { decimals: true })} can still be refunded.
              </DialogDescription>
            </DialogHeader>
            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Amount (optional)</FormLabel>
                  <FormControl>
                    <Input inputMode="decimal" placeholder="Leave empty to refund everything left" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="cancelMembership"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start gap-3">
                  <FormControl>
                    <Checkbox checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} />
                  </FormControl>
                  <div className="grid gap-1">
                    <FormLabel>Also cancel the membership</FormLabel>
                    <FormDescription>The member loses access this payment bought.</FormDescription>
                  </div>
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="button" variant="outline" disabled={mutation.isPending} onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" variant="destructive" loading={mutation.isPending}>
                Request refund
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

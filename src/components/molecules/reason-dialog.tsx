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
import { Textarea } from "@/components/ui/textarea";

const REASON_MAX_LENGTH = 500;

const reasonSchema = yup.object({
  reason: yup
    .string()
    .trim()
    .max(REASON_MAX_LENGTH, `Keep the reason under ${REASON_MAX_LENGTH} characters`)
    .defined(),
});
type ReasonValues = yup.InferType<typeof reasonSchema>;

type ReasonDialogProps = {
  open: boolean;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** Label above the optional reason box. */
  reasonLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: (reason: string | undefined) => void;
  onClose: () => void;
};

/** Confirm dialog with an optional free-text reason. */
export function ReasonDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  reasonLabel = "Reason (optional)",
  destructive = false,
  loading = false,
  onConfirm,
  onClose,
}: ReasonDialogProps) {
  const form = useForm<ReasonValues>({
    resolver: yupResolver(reasonSchema),
    defaultValues: { reason: "" },
  });

  useEffect(() => {
    if (open) form.reset({ reason: "" });
  }, [open, form]);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !loading && onClose()}>
      <DialogContent>
        <Form {...form}>
          <form
            noValidate
            className="grid gap-4"
            onSubmit={form.handleSubmit((values) =>
              onConfirm(values.reason.trim() || undefined),
            )}
          >
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription>{description}</DialogDescription>
            </DialogHeader>
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{reasonLabel}</FormLabel>
                  <FormControl>
                    <Textarea rows={3} maxLength={REASON_MAX_LENGTH + 50} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={loading}
                onClick={onClose}
              >
                {cancelLabel}
              </Button>
              <Button
                type="submit"
                variant={destructive ? "destructive" : "default"}
                loading={loading}
              >
                {confirmLabel}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

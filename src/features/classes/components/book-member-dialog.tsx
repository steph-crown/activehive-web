import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { MemberSearchDropdown } from "@/components/molecules/member-search-dropdown";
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
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { useBookMemberMutation } from "../services";

const schema = yup.object({
  memberId: yup.string().required("Choose a member"),
  notes: yup.string().trim().max(500, "Keep notes under 500 characters").defined(),
});
type Values = yup.InferType<typeof schema>;

type Props = {
  open: boolean;
  sessionId: string;
  locationId?: string;
  onClose: () => void;
};

/** Owner books a member into a session on their behalf. */
export function BookMemberDialog({ open, sessionId, locationId, onClose }: Props) {
  const { showSuccess, showError } = useToast();
  const mutation = useBookMemberMutation();
  const form = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: { memberId: "", notes: "" },
  });

  useEffect(() => {
    if (open) form.reset({ memberId: "", notes: "" });
  }, [open, form]);

  const onSubmit = (values: Values) => {
    mutation.mutate(
      {
        classScheduleId: sessionId,
        memberId: values.memberId,
        notes: values.notes.trim() || undefined,
      },
      {
        onSuccess: (result) => {
          showSuccess("Member booked", result.message || "The member was told about the booking.");
          onClose();
        },
        // 400/403/409: membership or class limits, or a full session.
        onError: (error) =>
          showError("Couldn't book member", getApiErrorMessage(error, "Please try again.")),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !mutation.isPending && onClose()}>
      <DialogContent>
        <Form {...form}>
          <form noValidate className="grid gap-4" onSubmit={form.handleSubmit(onSubmit)}>
            <DialogHeader>
              <DialogTitle>Book a member</DialogTitle>
              <DialogDescription>
                The member's plan and class limits apply, and they are notified.
              </DialogDescription>
            </DialogHeader>
            <FormField
              control={form.control}
              name="memberId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Member</FormLabel>
                  <FormControl>
                    <MemberSearchDropdown
                      value={field.value}
                      onValueChange={field.onChange}
                      locationId={locationId}
                      activeOnly
                    />
                  </FormControl>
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
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="button" variant="outline" disabled={mutation.isPending} onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" loading={mutation.isPending}>
                Book member
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

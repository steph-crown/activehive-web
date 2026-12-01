import { getApiErrorMessage } from "@/lib/get-api-error-message";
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
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePicker } from "@/components/ui/date-picker";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import * as React from "react";
import {
  useUpdateSubscriptionStatusMutation,
  useCancelSubscriptionMutation,
  useChangeSubscriptionPlanMutation,
} from "../services";
import type { Subscription } from "../types";
import { SUBSCRIPTION_STATUS } from "../types";
import { useMembershipPlansQuery } from "@/features/membership-plans/services";
import { subscriptionMemberFullName } from "@/features/members/lib/subscription-display";
import { formatPlanDuration } from "@/features/membership-plans/constants/durations";
import { localCalendarDateKey } from "@/lib/display-datetime";
import { formatNgn } from "@/lib/format-ngn";
import { PaymentLinkDialog } from "@/features/members/components/payment-link-dialog";

// Update Status Modal
const updateStatusSchema = yup.object({
  status: yup
    .string()
    .oneOf([
      SUBSCRIPTION_STATUS.ACTIVE,
      SUBSCRIPTION_STATUS.EXPIRED,
      SUBSCRIPTION_STATUS.CANCELLED,
      SUBSCRIPTION_STATUS.PENDING,
      SUBSCRIPTION_STATUS.SUSPENDED,
    ])
    .required(),
  reason: yup.string().default(""),
  endDate: yup.string().default(""),
});

type UpdateStatusFormValues = yup.InferType<typeof updateStatusSchema>;

interface UpdateSubscriptionStatusModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subscription: Subscription | null;
  onSuccess: () => void;
}

export function UpdateSubscriptionStatusModal({
  open,
  onOpenChange,
  subscription,
  onSuccess,
}: UpdateSubscriptionStatusModalProps) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync: updateStatus, isPending } =
    useUpdateSubscriptionStatusMutation();

  const form = useForm<UpdateStatusFormValues>({
    resolver: yupResolver(updateStatusSchema),
    defaultValues: {
      status: subscription
        ? subscription.status
        : SUBSCRIPTION_STATUS.ACTIVE,
      reason: "",
      endDate: "",
    },
  });

  React.useEffect(() => {
    if (subscription) {
      form.reset({
        status: subscription.status,
        reason: "",
        endDate: localCalendarDateKey(subscription.endDate) ?? "",
      });
    }
  }, [subscription, form]);

  const onSubmit = async (data: UpdateStatusFormValues) => {
    if (!subscription) return;

    try {
      await updateStatus({
        id: subscription.id,
        payload: {
          status: data.status,
          reason: data.reason || undefined,
          // Re-sending an unchanged date would cut the stored end time to midnight.
          endDate:
            data.endDate && form.formState.dirtyFields.endDate
              ? new Date(`${data.endDate}T23:59:59`).toISOString()
              : undefined,
        },
      });
      showSuccess("Success", "Subscription status updated successfully!");
      onSuccess();
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Failed to update status."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Update Subscription Status</DialogTitle>
          <DialogDescription>
            Update the status of subscription for{" "}
            {subscriptionMemberFullName(subscription?.member)}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Status</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value={SUBSCRIPTION_STATUS.ACTIVE}>
                        Active
                      </SelectItem>
                      <SelectItem value={SUBSCRIPTION_STATUS.EXPIRED}>
                        Expired
                      </SelectItem>
                      <SelectItem value={SUBSCRIPTION_STATUS.CANCELLED}>
                        Cancelled
                      </SelectItem>
                      <SelectItem value={SUBSCRIPTION_STATUS.PENDING}>
                        Pending
                      </SelectItem>
                      <SelectItem value={SUBSCRIPTION_STATUS.SUSPENDED}>
                        Suspended
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason (Optional)</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Reason for status change"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="endDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>End Date (Optional)</FormLabel>
                  <FormControl>
                    <DatePicker
                      value={field.value}
                      onChange={(date) => field.onChange(date || "")}
                      placeholder="Select end date"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Updating..." : "Update Status"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

// Cancel Subscription Modal
const cancelSchema = yup.object({
  reason: yup.string().default(""),
});

type CancelFormValues = yup.InferType<typeof cancelSchema>;

interface CancelSubscriptionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subscription: Subscription | null;
  onSuccess: () => void;
}

export function CancelSubscriptionModal({
  open,
  onOpenChange,
  subscription,
  onSuccess,
}: CancelSubscriptionModalProps) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync: cancelSubscription, isPending } =
    useCancelSubscriptionMutation();

  const form = useForm<CancelFormValues>({
    resolver: yupResolver(cancelSchema),
    defaultValues: {
      reason: "",
    },
  });

  // A reason typed for one subscription must not carry over to the next.
  React.useEffect(() => {
    if (open) form.reset({ reason: "" });
  }, [open, subscription?.id, form]);

  const onSubmit = async (data: CancelFormValues) => {
    if (!subscription) return;

    try {
      await cancelSubscription({
        id: subscription.id,
        payload: data.reason ? { reason: data.reason } : undefined,
      });
      showSuccess("Success", "Subscription cancelled successfully!");
      onSuccess();
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Failed to cancel subscription."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel Subscription</DialogTitle>
          <DialogDescription>
            Are you sure you want to cancel the subscription for{" "}
            {subscriptionMemberFullName(subscription?.member)}? This action cannot
            be undone.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason (Optional)</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Reason for cancellation"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                No, Keep Subscription
              </Button>
              <Button type="submit" variant="destructive" disabled={isPending}>
                {isPending ? "Cancelling..." : "Yes, Cancel Subscription"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

// Change Plan Modal
const changePlanSchema = yup.object({
  newPlanId: yup.string().required("Please select a plan"),
  prorate: yup.boolean().default(false),
  extendEndDate: yup.boolean().default(true),
});

type ChangePlanFormValues = yup.InferType<typeof changePlanSchema>;

interface ChangeSubscriptionPlanModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subscription: Subscription | null;
  onSuccess: () => void;
}

export function ChangeSubscriptionPlanModal({
  open,
  onOpenChange,
  subscription,
  onSuccess,
}: ChangeSubscriptionPlanModalProps) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync: changePlan, isPending } =
    useChangeSubscriptionPlanMutation();
  const [paymentLink, setPaymentLink] = React.useState<string | null>(null);
  const { data: membershipPlans, isLoading: plansLoading } =
    useMembershipPlansQuery(subscription?.location?.id);

  const form = useForm<ChangePlanFormValues>({
    resolver: yupResolver(changePlanSchema),
    defaultValues: {
      newPlanId: "",
      prorate: false,
      extendEndDate: true,
    },
  });

  React.useEffect(() => {
    if (subscription) {
      // Start empty: the current plan isn't a valid choice.
      form.reset({
        newPlanId: "",
        prorate: false,
        extendEndDate: true,
      });
    }
  }, [subscription, form]);

  const onSubmit = async (data: ChangePlanFormValues) => {
    if (!subscription) return;

    try {
      // The server ignores prorate and extendEndDate: the plan changes once
      // the member pays the new plan's price.
      const result = await changePlan({
        id: subscription.id,
        payload: { newPlanId: data.newPlanId },
      });
      if (result.paymentUrl) {
        setPaymentLink(result.paymentUrl);
        return;
      }
      showSuccess("Success", result.message ?? "Plan change started.");
      onSuccess();
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Failed to change plan."));
    }
  };

  const availablePlans = (membershipPlans || []).filter(
    (plan) => plan.id !== subscription?.membershipPlanId
  );

  return (
    <>
    <PaymentLinkDialog
      url={paymentLink}
      title="Plan change pending payment"
      description="The member was sent this payment link. The plan stays the same, and the change is pending until it is paid."
      onClose={() => {
        setPaymentLink(null);
        onSuccess();
      }}
    />
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change Subscription Plan</DialogTitle>
          <DialogDescription>
            Change the membership plan for{" "}
            {subscriptionMemberFullName(subscription?.member)}. The member is
            sent a payment link for the new plan, and the change stays
            pending until it is paid.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="newPlanId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>New Plan</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
                    disabled={plansLoading}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a plan" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {plansLoading ? (
                        <SelectItem value="loading" disabled>
                          Loading plans...
                        </SelectItem>
                      ) : availablePlans.length === 0 ? (
                        <SelectItem value="no-plans" disabled>
                          No other plans available
                        </SelectItem>
                      ) : (
                        availablePlans.map((plan) => (
                          <SelectItem key={plan.id} value={plan.id}>
                            {plan.name} - {formatNgn(Number(plan.price) || 0)} /{" "}
                            {formatPlanDuration(plan.duration)}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="prorate"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>Prorate Price</FormLabel>
                    <div className="text-sm text-muted-foreground">
                      Not applied: the member pays the new plan's full price
                    </div>
                  </div>
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      disabled
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="extendEndDate"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>Extend End Date</FormLabel>
                    <div className="text-sm text-muted-foreground">
                      Not applied: the end date is set when the payment is
                      verified
                    </div>
                  </div>
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      disabled
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Sending..." : "Send payment link"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
    </>
  );
}

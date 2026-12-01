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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useMembershipPlansQuery } from "@/features/membership-plans/services";
import { useToast } from "@/hooks/use-toast";
import { toDateKey } from "@/lib/display-datetime";
import { formatNgn } from "@/lib/format-ngn";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { useAssignPlanMutation } from "../services";

const schema = yup.object({
  membershipPlanId: yup.string().required("Choose a plan"),
  startDate: yup.string().defined(),
  promoCode: yup.string().trim().max(50, "Promo code is too long").defined(),
  paymentMethod: yup
    .mixed<"online" | "offline">()
    .oneOf(["online", "offline"])
    .required(),
});
type Values = yup.InferType<typeof schema>;

type Props = {
  open: boolean;
  memberId: string;
  memberName: string;
  onClose: () => void;
  /** Called with the checkout link when the member is paying online. */
  onPaymentLink?: (url: string) => void;
};

/** Give an existing member another plan: pending membership plus a payment link or a cash payment to record. */
export function AssignPlanDialog({ open, memberId, memberName, onClose, onPaymentLink }: Props) {
  const { showSuccess, showError } = useToast();
  const mutation = useAssignPlanMutation();
  const plans = useMembershipPlansQuery();
  const form = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: {
      membershipPlanId: "",
      startDate: toDateKey(new Date()),
      promoCode: "",
      paymentMethod: "online",
    },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        membershipPlanId: "",
        startDate: toDateKey(new Date()),
        promoCode: "",
        paymentMethod: "online",
      });
    }
  }, [open, form]);

  const activePlans = (plans.data ?? []).filter((plan) => plan.isActive);

  const onSubmit = (values: Values) => {
    const plan = activePlans.find((item) => item.id === values.membershipPlanId);
    mutation.mutate(
      {
        memberId,
        payload: {
          membershipPlanId: values.membershipPlanId,
          locationId: plan?.locationId,
          startDate: values.startDate || undefined,
          promoCode: values.promoCode.trim() || undefined,
          paymentMethod: values.paymentMethod,
        },
      },
      {
        onSuccess: (response) => {
          showSuccess("Plan assigned", response.message);
          onClose();
          if (response.paymentUrl) onPaymentLink?.(response.paymentUrl);
        },
        onError: (error) =>
          showError("Couldn't assign plan", getApiErrorMessage(error, "Please try again.")),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !mutation.isPending && onClose()}>
      <DialogContent>
        <Form {...form}>
          <form noValidate className="grid gap-4" onSubmit={form.handleSubmit(onSubmit)}>
            <DialogHeader>
              <DialogTitle>Assign plan</DialogTitle>
              <DialogDescription>
                Give {memberName} another membership plan. It starts once it is paid.
              </DialogDescription>
            </DialogHeader>
            <FormField
              control={form.control}
              name="membershipPlanId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Plan</FormLabel>
                  <Select value={field.value || undefined} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="h-10 w-full">
                        <SelectValue placeholder={plans.isLoading ? "Loading plans..." : "Select a plan"} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {activePlans.map((plan) => (
                        <SelectItem key={plan.id} value={plan.id}>
                          {plan.name} - {formatNgn(Number(plan.price) || 0)}
                          {plan.location?.locationName ? ` (${plan.location.locationName})` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="startDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Start date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="promoCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Promo code (optional)</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="paymentMethod"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Payment</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="h-10 w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="online">Online: email the member a payment link</SelectItem>
                      <SelectItem value="offline">Offline: I will record the payment</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="button" variant="outline" disabled={mutation.isPending} onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" loading={mutation.isPending}>
                Assign plan
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

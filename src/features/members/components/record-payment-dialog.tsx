import { useEffect, useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { useMembershipPlansQuery } from "@/features/membership-plans/services";
import { useToast } from "@/hooks/use-toast";
import { formatNgn } from "@/lib/format-ngn";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { useRecordPaymentMutation } from "../services";

const KIND_LABELS = {
  initial: "First payment of a pending membership",
  renewal: "Renewal of an expired or cancelled membership",
  plan_change: "Move an active membership to another plan",
} as const;

const METHOD_LABELS = {
  cash: "Cash",
  pos: "POS",
  mobile_money: "Mobile money",
  other: "Other",
} as const;

const schema = yup.object({
  kind: yup
    .mixed<keyof typeof KIND_LABELS>()
    .oneOf(Object.keys(KIND_LABELS) as Array<keyof typeof KIND_LABELS>)
    .required(),
  method: yup
    .mixed<keyof typeof METHOD_LABELS>()
    .oneOf(Object.keys(METHOD_LABELS) as Array<keyof typeof METHOD_LABELS>)
    .required(),
  newPlanId: yup
    .string()
    .defined()
    .when("kind", {
      is: "plan_change",
      then: (s) => s.required("Choose the new plan"),
    }),
  promoCode: yup.string().trim().max(50, "Promo code is too long").defined(),
  note: yup.string().trim().max(500, "Keep the note under 500 characters").defined(),
});
type Values = yup.InferType<typeof schema>;

type Props = {
  open: boolean;
  subscriptionId: string;
  memberName: string;
  /** Membership status; used to suggest the kind of payment. */
  status?: string;
  onClose: () => void;
};

const suggestKind = (status?: string): Values["kind"] => {
  const s = status?.toLowerCase();
  if (s === "active") return "plan_change";
  if (s === "expired" || s === "cancelled") return "renewal";
  return "initial";
};

/** Record money the gym took itself (cash, POS, mobile money). The amount is the plan price. */
export function RecordPaymentDialog({ open, subscriptionId, memberName, status, onClose }: Props) {
  const { showSuccess, showError } = useToast();
  const mutation = useRecordPaymentMutation();
  const plans = useMembershipPlansQuery();
  // One key per opening: a retry after a network error records once.
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const form = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: { kind: suggestKind(status), method: "cash", newPlanId: "", promoCode: "", note: "" },
  });
  const kind = form.watch("kind");

  useEffect(() => {
    if (open) {
      setIdempotencyKey(crypto.randomUUID());
      form.reset({ kind: suggestKind(status), method: "cash", newPlanId: "", promoCode: "", note: "" });
    }
  }, [open, status, form]);

  const activePlans = (plans.data ?? []).filter((plan) => plan.isActive);

  const onSubmit = (values: Values) => {
    mutation.mutate(
      {
        subscriptionId,
        payload: {
          kind: values.kind,
          method: values.method,
          newPlanId: values.newPlanId || undefined,
          promoCode: values.kind === "renewal" ? values.promoCode.trim() || undefined : undefined,
          note: values.note.trim() || undefined,
          idempotencyKey,
        },
      },
      {
        onSuccess: (response) => {
          showSuccess(
            response.alreadyRecorded ? "Already recorded" : "Payment recorded",
            `${response.message} ${formatNgn(response.payment.amount, { decimals: true })}`,
          );
          onClose();
        },
        onError: (error) =>
          showError("Couldn't record payment", getApiErrorMessage(error, "Please try again.")),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !mutation.isPending && onClose()}>
      <DialogContent>
        <Form {...form}>
          <form noValidate className="grid gap-4" onSubmit={form.handleSubmit(onSubmit)}>
            <DialogHeader>
              <DialogTitle>Record payment</DialogTitle>
              <DialogDescription>
                Record a payment {memberName} made in person. The amount is the plan price.
              </DialogDescription>
            </DialogHeader>
            <FormField
              control={form.control}
              name="kind"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Payment for</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="h-10 w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {Object.entries(KIND_LABELS).map(([value, label]) => (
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
              name="method"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Method</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="h-10 w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {Object.entries(METHOD_LABELS).map(([value, label]) => (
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
            {kind !== "initial" ? (
              <FormField
                control={form.control}
                name="newPlanId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {kind === "plan_change" ? "New plan" : "Renew on plan (optional)"}
                    </FormLabel>
                    <Select
                      value={field.value || undefined}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger className="h-10 w-full">
                          <SelectValue placeholder={kind === "renewal" ? "Current plan" : "Select a plan"} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {activePlans.map((plan) => (
                          <SelectItem key={plan.id} value={plan.id}>
                            {plan.name} - {formatNgn(Number(plan.price) || 0)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}
            {kind === "renewal" ? (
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
            ) : null}
            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Receipt number or note (optional)</FormLabel>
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
                Record payment
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

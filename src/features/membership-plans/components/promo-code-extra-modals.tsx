import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { QueryError } from "@/components/molecules/query-error";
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
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  formatDisplayDate,
  localCalendarDateKey,
  parseDateKey,
} from "@/lib/display-datetime";
import { formatNgn } from "@/lib/format-ngn";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { usePromoRedemptionsQuery, useUpdatePromoCodeMutation } from "../services";
import type { MembershipPlan, PromoCode } from "../types";

const schema = yup.object({
  discountType: yup
    .mixed<"percentage" | "fixed">()
    .oneOf(["percentage", "fixed"])
    .required(),
  discountValue: yup
    .string()
    .trim()
    .required("Discount value is required")
    .test("positive", "Discount must be more than 0", (v) => Number(v) > 0),
  validFrom: yup.string().required("Start date is required"),
  validUntil: yup
    .string()
    .required("End date is required")
    .test("after-start", "End date can't be before the start date", function check(v) {
      const { validFrom } = this.parent as { validFrom: string };
      return !v || !validFrom || v >= validFrom;
    }),
  maxUses: yup
    .string()
    .trim()
    .defined()
    .test("count", "Use a whole number of at least 1", (v) => !v || (/^\d+$/.test(v) && Number(v) >= 1)),
});
type Values = yup.InferType<typeof schema>;

const toInstant = (dateKey: string, endOfDay: boolean) => {
  const date = parseDateKey(dateKey) as Date;
  if (endOfDay) date.setHours(23, 59, 59, 999);
  return date.toISOString();
};

type EditProps = {
  open: boolean;
  plan: MembershipPlan | null;
  promo: PromoCode | null;
  onClose: () => void;
};

/** Edit a plan promo code. The code itself can't change. */
export function EditPromoCodeModal({ open, plan, promo, onClose }: EditProps) {
  const { showSuccess, showError } = useToast();
  const mutation = useUpdatePromoCodeMutation();
  const form = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: { discountType: "percentage", discountValue: "", validFrom: "", validUntil: "", maxUses: "" },
  });

  useEffect(() => {
    if (open && promo) {
      form.reset({
        discountType: promo.discountType,
        discountValue: String(promo.discountValue),
        validFrom: localCalendarDateKey(promo.validFrom) ?? "",
        validUntil: localCalendarDateKey(promo.validUntil) ?? "",
        maxUses: promo.maxUses != null ? String(promo.maxUses) : "",
      });
    }
  }, [open, promo, form]);

  const onSubmit = (values: Values) => {
    if (!plan || !promo) return;
    const value = Number(values.discountValue);
    if (values.discountType === "percentage" && value > 100) {
      form.setError("discountValue", { message: "A percentage can't exceed 100" });
      return;
    }
    if (values.discountType === "fixed" && value >= Number(plan.price)) {
      form.setError("discountValue", { message: "A fixed discount must be less than the plan price" });
      return;
    }
    mutation.mutate(
      {
        id: plan.id,
        code: promo.code,
        payload: {
          discountType: values.discountType,
          discountValue: value,
          validFrom: toInstant(values.validFrom, false),
          validUntil: toInstant(values.validUntil, true),
          // null removes the limit.
          maxUses: values.maxUses ? Number(values.maxUses) : null,
        },
      },
      {
        onSuccess: () => {
          showSuccess("Promo code updated", `${promo.code} has been saved.`);
          onClose();
        },
        // 400 when max uses is below redemptions already made.
        onError: (error) =>
          showError("Couldn't update promo code", getApiErrorMessage(error, "Please try again.")),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !mutation.isPending && onClose()}>
      <DialogContent>
        <Form {...form}>
          <form noValidate className="grid gap-4" onSubmit={form.handleSubmit(onSubmit)}>
            <DialogHeader>
              <DialogTitle>Edit {promo?.code}</DialogTitle>
              <DialogDescription>Changes apply to future uses of this code.</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 items-start gap-4">
              <FormField
                control={form.control}
                name="discountType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Discount type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="!h-10 w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="percentage">Percentage</SelectItem>
                        <SelectItem value="fixed">Fixed amount</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="discountValue"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Discount value</FormLabel>
                    <FormControl>
                      <Input inputMode="decimal" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid grid-cols-2 items-start gap-4">
              <FormField
                control={form.control}
                name="validFrom"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Valid from</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="validUntil"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Valid until</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="maxUses"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Max uses (optional)</FormLabel>
                  <FormControl>
                    <Input inputMode="numeric" placeholder="Unlimited" {...field} />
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
                Save changes
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

type RedemptionsProps = { plan: MembershipPlan | null; code: string; onClose: () => void };

/** Who used a promo code, and what it saved them. */
export function PromoRedemptionsModal({ plan, code, onClose }: RedemptionsProps) {
  const [page, setPage] = useState(1);
  const query = usePromoRedemptionsQuery(plan?.id ?? null, code, page);
  const totalPages = Math.max(1, query.data?.pagination.totalPages ?? 1);
  return (
    <Dialog
      open={Boolean(plan)}
      onOpenChange={(next) => {
        if (!next) {
          setPage(1);
          onClose();
        }
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Redemptions of {code}</DialogTitle>
          <DialogDescription>{plan?.name}</DialogDescription>
        </DialogHeader>
        {query.isLoading && <Skeleton className="h-40 w-full" />}
        {query.isError && (
          <QueryError
            title="We couldn't load redemptions"
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        )}
        {query.data && query.data.data.length === 0 && (
          <p className="text-muted-foreground text-sm">This code hasn't been used yet.</p>
        )}
        {query.data && query.data.data.length > 0 && (
          <div className="grid gap-2">
            {query.data.data.map((row) => (
              <div key={row.id} className="flex items-start justify-between gap-3 border-b pb-2 text-sm">
                <span>{formatDisplayDate(row.createdAt)}</span>
                <span className="text-right">
                  Saved {formatNgn(Number(row.discountApplied) || 0, { decimals: true })}
                  <span className="text-muted-foreground block text-xs">
                    Paid {formatNgn(Number(row.amountPaid) || 0, { decimals: true })} of{" "}
                    {formatNgn(Number(row.originalPrice) || 0, { decimals: true })}
                  </span>
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between pt-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <span className="text-muted-foreground text-xs">
                Page {page} of {totalPages}
              </span>
              <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

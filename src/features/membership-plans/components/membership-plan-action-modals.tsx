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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { parseDateKey } from "@/lib/display-datetime";
import { useToast } from "@/hooks/use-toast";
import { useForm, type Resolver } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import * as React from "react";
import {
  useUpdateMembershipPlanMutation,
  useDeleteMembershipPlanMutation,
  useDuplicateMembershipPlanMutation,
  useAddPromoCodeMutation,
  useRemovePromoCodeMutation,
  useTogglePromoCodeMutation,
} from "../services";
import type {
  MembershipPlan,
  MembershipPlanWithPromoCodes,
} from "../types";
import { PLAN_DURATIONS, PLAN_DURATION_LABELS } from "../constants/durations";
import { splitFeatures } from "../lib/plan-features";
import { optionalCount, requiredNumber } from "../lib/plan-schema";
import { NumberField } from "./number-field";
import { useLocationsQuery } from "@/features/locations/services";

// Update Plan Modal
const updatePlanSchema = yup.object({
  name: yup.string().trim().required("Plan name is required"),
  description: yup.string().trim().required("Description is required"),
  price: requiredNumber("Price").positive("Price must be positive"),
  duration: yup.string().required("Duration is required"),
  featuresText: yup
    .string()
    .defined()
    .test(
      "has-feature",
      "At least one benefit is required",
      (value) => splitFeatures(value).length > 0,
    ),
  isActive: yup.boolean().required(),
  gracePeriodDays: requiredNumber("Grace period")
    .integer("Use whole days")
    .min(0, "Grace period cannot be negative"),
  hasTrialPeriod: yup.boolean().required(),
  trialPeriodDays: optionalCount("Trial period").when("hasTrialPeriod", {
    is: true,
    then: (s) => s.required("Enter the number of trial days"),
  }),
  classesPerWeek: optionalCount("Classes per week"),
});

type UpdatePlanFormValues = yup.InferType<typeof updatePlanSchema>;

const toUpdateFormValues = (plan: MembershipPlan): UpdatePlanFormValues => ({
  name: plan.name,
  description: plan.description ?? "",
  price: Number.parseFloat(plan.price),
  duration: plan.duration,
  featuresText: (plan.features ?? []).join("\n"),
  isActive: plan.isActive,
  gracePeriodDays: plan.gracePeriodDays,
  hasTrialPeriod: plan.hasTrialPeriod,
  trialPeriodDays: plan.trialPeriodDays,
  classesPerWeek: plan.classesPerWeek,
});

interface UpdateMembershipPlanModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: MembershipPlan | null;
  onSuccess: () => void;
}

export function UpdateMembershipPlanModal({
  open,
  onOpenChange,
  plan,
  onSuccess,
}: UpdateMembershipPlanModalProps) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync: updatePlan, isPending } =
    useUpdateMembershipPlanMutation();

  const form = useForm<UpdatePlanFormValues>({
    resolver: yupResolver(updatePlanSchema) as unknown as Resolver<UpdatePlanFormValues>,
  });

  // Reset every time the dialog opens, so abandoned edits don't come back.
  React.useEffect(() => {
    if (open && plan) form.reset(toUpdateFormValues(plan));
  }, [open, plan, form]);

  const onSubmit = async ({ featuresText, ...data }: UpdatePlanFormValues) => {
    if (!plan) return;

    try {
      await updatePlan({
        id: plan.id,
        payload: {
          ...data,
          features: splitFeatures(featuresText),
          // `null` clears a limit; leaving it out would keep the old one.
          trialPeriodDays: data.hasTrialPeriod ? data.trialPeriodDays : undefined,
          classesPerWeek: data.classesPerWeek,
        },
      });
      showSuccess("Success", "Membership plan updated successfully!");
      onSuccess();
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Failed to update plan."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Update Membership Plan</DialogTitle>
          <DialogDescription>
            Update the details of {plan?.name}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Plan Name</FormLabel>
                  <FormControl>
                    <Input {...field} value={field.value ?? ""} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Input {...field} value={field.value ?? ""} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid items-start grid-cols-2 gap-4">
              <NumberField control={form.control} name="price" label="Price (₦)" step="0.01" />
              <FormField
                control={form.control}
                name="duration"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Duration</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value ?? ""}>
                      <FormControl>
                        <SelectTrigger className="!h-10 w-full">
                          <SelectValue placeholder="Select duration" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {PLAN_DURATIONS.map((duration) => (
                          <SelectItem key={duration} value={duration}>
                            {PLAN_DURATION_LABELS[duration]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="featuresText"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Benefits (one per line or comma-separated)</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} value={field.value ?? ""} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid items-start grid-cols-2 gap-4">
              <NumberField control={form.control} name="gracePeriodDays" label="Grace Period (Days)" />
              <NumberField
                control={form.control}
                name="classesPerWeek"
                label="Classes Per Week"
                placeholder="Unlimited"
              />
            </div>
            <div className="grid items-start grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="hasTrialPeriod"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-md border p-3">
                    <FormLabel>Free trial</FormLabel>
                    <FormControl>
                      <Switch checked={Boolean(field.value)} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="isActive"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-md border p-3">
                    <FormLabel>Active</FormLabel>
                    <FormControl>
                      <Switch checked={Boolean(field.value)} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>
            {form.watch("hasTrialPeriod") && (
              <NumberField control={form.control} name="trialPeriodDays" label="Trial Period Days" />
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" loading={isPending}>
                Update Plan
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

// Delete Plan Modal
interface DeleteMembershipPlanModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: MembershipPlan | null;
  onSuccess: () => void;
}

export function DeleteMembershipPlanModal({
  open,
  onOpenChange,
  plan,
  onSuccess,
}: DeleteMembershipPlanModalProps) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync: deletePlan, isPending } =
    useDeleteMembershipPlanMutation();

  const onSubmit = async () => {
    if (!plan) return;

    try {
      await deletePlan(plan.id);
      showSuccess("Success", "Membership plan deleted successfully!");
      onSuccess();
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Failed to delete plan."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete Membership Plan</DialogTitle>
          <DialogDescription>
            Are you sure you want to delete "{plan?.name}"? This action cannot
            be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="button" variant="destructive" onClick={onSubmit} loading={isPending}>
            Delete Plan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Duplicate Plan Modal
const duplicatePlanSchema = yup.object({
  locationId: yup.string().required("Please select a location"),
});

type DuplicatePlanFormValues = yup.InferType<typeof duplicatePlanSchema>;

interface DuplicateMembershipPlanModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: MembershipPlan | null;
  onSuccess: () => void;
}

export function DuplicateMembershipPlanModal({
  open,
  onOpenChange,
  plan,
  onSuccess,
}: DuplicateMembershipPlanModalProps) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync: duplicatePlan, isPending } =
    useDuplicateMembershipPlanMutation();
  const { data: locations } = useLocationsQuery();

  const form = useForm<DuplicatePlanFormValues>({
    resolver: yupResolver(duplicatePlanSchema),
    defaultValues: {
      locationId: "",
    },
  });

  React.useEffect(() => {
    if (open) form.reset({ locationId: "" });
  }, [open, form]);

  const onSubmit = async (data: DuplicatePlanFormValues) => {
    if (!plan) return;

    try {
      await duplicatePlan({
        id: plan.id,
        payload: {
          targetLocationId: data.locationId,
        },
      });
      showSuccess("Success", "Membership plan duplicated successfully!");
      onSuccess();
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Failed to duplicate plan."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Duplicate Membership Plan</DialogTitle>
          <DialogDescription>
            Create a copy of "{plan?.name}" for another location
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="locationId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Location</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger className="!h-10 w-full">
                        <SelectValue placeholder="Select a location" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {locations
                        ?.filter((loc) => loc.id !== plan?.locationId)
                        .map((location) => (
                          <SelectItem key={location.id} value={location.id}>
                            {location.locationName}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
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
              <Button type="submit" loading={isPending}>
                Duplicate Plan
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

// Add Promo Code Modal
type AddPromoCodeFormValues = {
  planId: string;
  code: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  /** `YYYY-MM-DD`; converted to instants only when submitting. */
  validFrom: string;
  validUntil: string;
  maxUses: number | null;
  isActive: boolean;
};

const promoDefaults: AddPromoCodeFormValues = {
  planId: "",
  code: "",
  discountType: "percentage",
  discountValue: undefined as unknown as number,
  validFrom: "",
  validUntil: "",
  maxUses: null,
  isActive: true,
};

const buildPromoSchema = (
  findPrice: (planId: string) => number | undefined,
  needsPlan: boolean,
) =>
  yup.object({
    planId: needsPlan
      ? yup.string().required("Select a membership plan")
      : yup.string().defined(),
    code: yup
      .string()
      .trim()
      .required("Promo code is required")
      .min(3, "Use at least 3 characters")
      .max(50, "Use 50 characters or fewer")
      .matches(/^[A-Za-z0-9_-]+$/, "Use letters, numbers, - or _ only"),
    discountType: yup
      .mixed<"percentage" | "fixed">()
      .oneOf(["percentage", "fixed"])
      .required("Discount type is required"),
    discountValue: requiredNumber("Discount value")
      .positive("Discount must be more than 0")
      .test("within-range", "", function validateDiscount(value) {
        const { discountType, planId } = this.parent as AddPromoCodeFormValues;
        if (value === undefined) return true;
        if (discountType === "percentage") {
          return value <= 100
            ? true
            : this.createError({ message: "A percentage can't exceed 100" });
        }
        const price = findPrice(planId);
        return price === undefined || value < price
          ? true
          : this.createError({
              message: "A fixed discount must be less than the plan price",
            });
      }),
    validFrom: yup.string().required("Start date is required"),
    validUntil: yup
      .string()
      .required("End date is required")
      .test(
        "after-start",
        "End date can't be before the start date",
        function validateEnd(value) {
          const { validFrom } = this.parent as AddPromoCodeFormValues;
          return !value || !validFrom || value >= validFrom;
        },
      ),
    maxUses: optionalCount("Max uses"),
    isActive: yup.boolean().required(),
  });

const toInstant = (dateKey: string, endOfDay: boolean) => {
  const date = parseDateKey(dateKey) as Date;
  if (endOfDay) date.setHours(23, 59, 59, 999);
  return date.toISOString();
};

interface AddPromoCodeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: MembershipPlan | null;
  /** When `plan` is null, pass plans so the user can choose which plan receives the promo code. */
  plansForPicker?: MembershipPlan[];
  onSuccess: () => void;
}

export function AddPromoCodeModal({
  open,
  onOpenChange,
  plan,
  plansForPicker,
  onSuccess,
}: AddPromoCodeModalProps) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync: addPromoCode, isPending } = useAddPromoCodeMutation();

  const showPlanPicker = Boolean(!plan && plansForPicker && plansForPicker.length > 0);

  const schema = React.useMemo(
    () =>
      buildPromoSchema((planId) => {
        const target = plan ?? plansForPicker?.find((p) => p.id === planId);
        return target ? Number(target.price) : undefined;
      }, showPlanPicker),
    [plan, plansForPicker, showPlanPicker],
  );

  const form = useForm<AddPromoCodeFormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<AddPromoCodeFormValues>,
    defaultValues: promoDefaults,
  });

  React.useEffect(() => {
    if (open) form.reset(promoDefaults);
  }, [open, form]);

  const onSubmit = async (data: AddPromoCodeFormValues) => {
    const resolvedPlanId = plan?.id ?? data.planId;
    if (!resolvedPlanId) {
      showError("Error", "Select a membership plan.");
      return;
    }

    try {
      await addPromoCode({
        id: resolvedPlanId,
        payload: {
          code: data.code.trim().toUpperCase(),
          discountType: data.discountType,
          discountValue: data.discountValue,
          validFrom: toInstant(data.validFrom, false),
          validUntil: toInstant(data.validUntil, true),
          maxUses: data.maxUses ?? undefined,
          isActive: data.isActive,
        },
      });
      showSuccess("Success", "Promo code added successfully!");
      onSuccess();
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Failed to add promo code."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Promo Code</DialogTitle>
          <DialogDescription>
            {plan
              ? `Add a promo code to ${plan.name}`
              : showPlanPicker
                ? "Select a membership plan and configure the promo code."
                : "Add a promo code to a membership plan."}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {!plan && !showPlanPicker ? (
              <p className="text-sm text-destructive">
                No membership plans available. Create one under Membership Plans
                first.
              </p>
            ) : null}
            {showPlanPicker ? (
              <FormField
                control={form.control}
                name="planId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Membership plan</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="!h-10 w-full">
                          <SelectValue placeholder="Select a plan" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {plansForPicker?.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name} — {p.location?.locationName || "—"}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}
            <FormField
              control={form.control}
              name="code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Promo Code</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="SUMMER2026" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid items-start grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="discountType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Discount Type</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="!h-10 w-full">
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="percentage">Percentage</SelectItem>
                        <SelectItem value="fixed">Fixed Amount</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <NumberField
                control={form.control}
                name="discountValue"
                label="Discount Value"
                step="0.01"
              />
            </div>
            <div className="grid items-start grid-cols-2 gap-4">
              {(["validFrom", "validUntil"] as const).map((name) => (
                <FormField
                  key={name}
                  control={form.control}
                  name={name}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {name === "validFrom" ? "Valid From" : "Valid Until"}
                      </FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ))}
            </div>
            <NumberField
              control={form.control}
              name="maxUses"
              label="Max Uses (Optional)"
              placeholder="Unlimited"
            />
            <FormField
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-md border p-3">
                  <FormLabel>Active</FormLabel>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                loading={isPending}
                disabled={!plan && !showPlanPicker}
              >
                Add Promo Code
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

// Remove Promo Code Modal
interface RemovePromoCodeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: MembershipPlanWithPromoCodes | null;
  promoCode: string;
  onSuccess: () => void;
}

export function RemovePromoCodeModal({
  open,
  onOpenChange,
  plan,
  promoCode,
  onSuccess,
}: RemovePromoCodeModalProps) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync: removePromoCode, isPending } =
    useRemovePromoCodeMutation();

  const onSubmit = async () => {
    if (!plan) return;

    try {
      await removePromoCode({ id: plan.id, code: promoCode });
      showSuccess("Success", "Promo code removed successfully!");
      onSuccess();
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Failed to remove promo code."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remove Promo Code</DialogTitle>
          <DialogDescription>
            Are you sure you want to remove promo code "{promoCode}" from "
            {plan?.name}"? This action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="button" variant="destructive" onClick={onSubmit} loading={isPending}>
            Remove Promo Code
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Toggle Promo Code Modal
interface TogglePromoCodeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: MembershipPlanWithPromoCodes | null;
  promoCode: string;
  currentStatus: boolean;
  onSuccess: () => void;
}

export function TogglePromoCodeModal({
  open,
  onOpenChange,
  plan,
  promoCode,
  currentStatus,
  onSuccess,
}: TogglePromoCodeModalProps) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync: togglePromoCode, isPending } =
    useTogglePromoCodeMutation();

  const onSubmit = async () => {
    if (!plan) return;

    try {
      await togglePromoCode({
        id: plan.id,
        code: promoCode,
        payload: {
          isActive: !currentStatus,
        },
      });
      showSuccess(
        "Success",
        `Promo code ${!currentStatus ? "activated" : "deactivated"} successfully!`,
      );
      onSuccess();
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Failed to toggle promo code status."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {currentStatus ? "Deactivate" : "Activate"} Promo Code
          </DialogTitle>
          <DialogDescription>
            Are you sure you want to {currentStatus ? "deactivate" : "activate"}{" "}
            promo code "{promoCode}" for "{plan?.name}"?
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="button" onClick={onSubmit} loading={isPending} variant={currentStatus ? "destructive" : "default"}>
            {currentStatus ? "Deactivate" : "Activate"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

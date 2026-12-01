import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useLocationsQuery } from "@/features/locations/services";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { splitFeatures } from "../lib/plan-features";
import { optionalCount, requiredNumber } from "../lib/plan-schema";
import {
  PLAN_DURATIONS,
  PLAN_DURATION_LABELS,
} from "../constants/durations";
import { useCreateMembershipPlanMutation } from "../services";
import type { MembershipPlan } from "../types";
import { NumberField } from "./number-field";

// The server doesn't support weekly plans yet; it rejects them with an error.
const MODAL_DURATIONS = ["weekly", ...PLAN_DURATIONS] as const;
type ModalDuration = (typeof MODAL_DURATIONS)[number];
const durationLabel = (duration: ModalDuration) =>
  duration === "weekly" ? "Weekly" : PLAN_DURATION_LABELS[duration];

const schema = yup.object({
  locationId: yup.string().required("Location is required"),
  name: yup.string().trim().required("Plan name is required"),
  description: yup.string().trim().required("Description is required"),
  price: requiredNumber("Price").positive("Price must be positive"),
  duration: yup
    .mixed<ModalDuration>()
    .oneOf([...MODAL_DURATIONS], "Invalid duration")
    .required("Duration is required"),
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

type Values = yup.InferType<typeof schema>;

const defaultValues = (locationId: string): Values => ({
  locationId,
  name: "",
  description: "",
  price: undefined as unknown as number,
  duration: "monthly",
  featuresText: "",
  isActive: true,
  gracePeriodDays: 3,
  hasTrialPeriod: false,
  trialPeriodDays: null,
  classesPerWeek: null,
});

interface CreateMembershipPlanModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultLocationId?: string;
  onCreated?: (plan: MembershipPlan) => void;
}

export function CreateMembershipPlanModal({
  open,
  onOpenChange,
  defaultLocationId = "",
  onCreated,
}: CreateMembershipPlanModalProps) {
  const { showSuccess, showError } = useToast();
  const { data: locations, isLoading: locationsLoading } = useLocationsQuery();
  const { mutateAsync: createPlan, isPending } =
    useCreateMembershipPlanMutation();

  const form = useForm<Values>({
    resolver: yupResolver(schema) as unknown as Resolver<Values>,
    defaultValues: defaultValues(defaultLocationId),
  });

  useEffect(() => {
    if (open) form.reset(defaultValues(defaultLocationId));
  }, [open, defaultLocationId, form]);

  const hasTrialPeriod = form.watch("hasTrialPeriod");

  const onSubmit = async ({ featuresText, ...data }: Values) => {
    try {
      const plan = await createPlan({
        ...data,
        features: splitFeatures(featuresText),
        trialPeriodDays: data.hasTrialPeriod ? data.trialPeriodDays : undefined,
        classesPerWeek: data.classesPerWeek ?? undefined,
      });
      showSuccess("Success", "Membership plan created successfully");
      onCreated?.(plan);
      onOpenChange(false);
    } catch (error) {
      showError(
        "Error",
        getApiErrorMessage(error, "Failed to create membership plan"),
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Membership Plan</DialogTitle>
          <DialogDescription>
            Create a new membership plan for a specific location.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Plan Name *</FormLabel>
                  <FormControl>
                    <Input placeholder="Basic Monthly Plan" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="locationId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Location *</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
                    disabled={locationsLoading}
                  >
                    <FormControl>
                      <SelectTrigger className="!h-10 w-full">
                        <SelectValue placeholder="Select a location" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {locations?.map((location) => (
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

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description *</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Access to all gym facilities, group classes, and locker room"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid items-start grid-cols-2 gap-4">
              <NumberField
                control={form.control}
                name="price"
                label="Price (₦) *"
                step="0.01"
                placeholder="15000"
              />

              <FormField
                control={form.control}
                name="duration"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Duration *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="!h-10 w-full">
                          <SelectValue placeholder="Select duration" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {MODAL_DURATIONS.map((duration) => (
                          <SelectItem key={duration} value={duration}>
                            {durationLabel(duration)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {field.value === "weekly" && (
                      <p className="text-muted-foreground text-sm">
                        Weekly plans aren't supported by the server yet.
                      </p>
                    )}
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
                  <FormLabel>Benefits (comma-separated) *</FormLabel>
                  <FormControl>
                    <Textarea rows={3} placeholder="Gym Access, Pool, Sauna" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid items-start grid-cols-2 gap-4">
              <NumberField
                control={form.control}
                name="gracePeriodDays"
                label="Grace Period (Days) *"
                placeholder="3"
              />
              <NumberField
                control={form.control}
                name="classesPerWeek"
                label="Classes Per Week (Optional)"
                placeholder="Unlimited"
              />
            </div>

            <FormField
              control={form.control}
              name="hasTrialPeriod"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-md border p-3">
                  <FormLabel>Free trial</FormLabel>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

            {hasTrialPeriod && (
              <NumberField
                control={form.control}
                name="trialPeriodDays"
                label="Trial Period (Days)"
                placeholder="7"
              />
            )}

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
              <Button type="submit" loading={isPending}>
                Create Plan
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

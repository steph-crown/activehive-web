import { useEffect, useMemo, useState } from "react";
import { useFieldArray, useForm, useWatch, type Resolver } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import type * as yup from "yup";
import { IconPlus, IconTrash } from "@tabler/icons-react";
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
import { MultiSelect } from "@/components/ui/multi-select";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLocationsQuery } from "@/features/locations/services";
import { useMembershipPlansQuery } from "@/features/membership-plans/services";
import { useSelectedLocationId } from "@/hooks/use-selected-location";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { gymNow } from "@/lib/gym-time";
import { createClassSchema, validateRepeat } from "../lib/class-schema";
import { addMinutes, toApiTime } from "../lib/sessions";
import { useCreateClassMutation } from "../services";
import { ClassDetailsFields } from "./class-details-fields";
import { RepeatFields } from "./repeat-fields";

type Values = yup.InferType<typeof createClassSchema>;

const GYM_LEVEL = "none";

const defaultValues = (locationId: string): Values => ({
  name: "",
  description: "",
  capacity: 20,
  duration: 60,
  category: "",
  difficulty: "",
  trainerId: "none",
  locationId,
  membershipPlanIds: [],
  mode: "once",
  schedules: [{ date: "", startTime: "" }],
  repeat: {
    frequency: "weekly",
    interval: 1,
    daysOfWeek: [],
    startDate: gymNow().date,
    endDate: "",
    startTime: "",
  },
});

interface CreateClassModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function CreateClassModal({
  open,
  onOpenChange,
  onSuccess,
}: CreateClassModalProps) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync: createClass, isPending } = useCreateClassMutation();
  const { data: locations } = useLocationsQuery();
  const selectedLocationId = useSelectedLocationId();
  const plans = useMembershipPlansQuery();
  const [repeatError, setRepeatError] =
    useState<ReturnType<typeof validateRepeat>>(null);

  const form = useForm<Values>({
    resolver: yupResolver(createClassSchema) as unknown as Resolver<Values>,
    defaultValues: defaultValues(selectedLocationId ?? GYM_LEVEL),
  });

  useEffect(() => {
    if (!open) return;
    form.reset(defaultValues(selectedLocationId ?? GYM_LEVEL));
    setRepeatError(null);
  }, [open, selectedLocationId, form]);

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "schedules",
  });
  const [locationId, mode, repeat, duration] = useWatch({
    control: form.control,
    name: ["locationId", "mode", "repeat", "duration"],
  });
  const branchId = locationId === GYM_LEVEL ? undefined : locationId;

  // A plan tied to a location can only book classes at that location.
  const planOptions = useMemo(
    () =>
      (plans.data ?? [])
        .filter(
          (p) =>
            p.isActive && (!branchId || !p.locationId || p.locationId === branchId),
        )
        .map((p) => ({
          value: p.id,
          label: p.location?.locationName
            ? `${p.name} (${p.location.locationName})`
            : p.name,
        })),
    [plans.data, branchId],
  );

  const onLocationChange = (value: string) => {
    form.setValue("locationId", value);
    // Trainers and plans differ per branch.
    form.setValue("trainerId", "none");
    form.setValue("membershipPlanIds", []);
  };

  const onSubmit = async (data: Values) => {
    let recurrence;
    if (data.mode === "repeat") {
      const { startTime, endDate, interval, daysOfWeek, ...rest } = data.repeat;
      const endTime = startTime ? addMinutes(startTime, data.duration) : null;
      const problem = validateRepeat(data.repeat, endTime);
      setRepeatError(problem);
      if (problem || !endTime) return;
      recurrence = {
        ...rest,
        interval,
        ...(data.repeat.frequency === "weekly" ? { daysOfWeek } : {}),
        startTime: toApiTime(startTime),
        endTime: toApiTime(endTime),
        endDate: endDate || undefined,
      };
    }

    try {
      await createClass({
        name: data.name.trim(),
        description: data.description.trim() || undefined,
        capacity: data.capacity,
        category: data.category,
        difficulty: data.difficulty,
        duration: data.duration,
        equipment: [],
        locationId: data.locationId === GYM_LEVEL ? undefined : data.locationId,
        trainerId: data.trainerId === "none" ? undefined : data.trainerId,
        membershipPlanIds: data.membershipPlanIds,
        recurrence,
        schedules: recurrence
          ? undefined
          : data.schedules.map((s) => ({
              date: s.date,
              startTime: toApiTime(s.startTime),
              // The schema rejects sessions that would cross midnight.
              endTime: toApiTime(addMinutes(s.startTime, data.duration) as string),
            })),
      });
      showSuccess("Success", "Class created successfully!");
      onSuccess();
    } catch (error) {
      showError(
        "Could not create class",
        getApiErrorMessage(error, "Failed to create class."),
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Class</DialogTitle>
          <DialogDescription>
            Create a new class for your gym location. Times are Nigerian (WAT).
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
            className="grid gap-4 py-4"
          >
            <FormField
              control={form.control}
              name="locationId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Location (Optional)</FormLabel>
                  <Select onValueChange={onLocationChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger className="!h-10 w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value={GYM_LEVEL}>
                        Gym-level (all locations)
                      </SelectItem>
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

            <ClassDetailsFields control={form.control} locationId={branchId} />

            <FormField
              control={form.control}
              name="membershipPlanIds"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Membership Plans (Optional)</FormLabel>
                  <FormControl>
                    <MultiSelect
                      options={planOptions}
                      value={field.value}
                      onValueChange={field.onChange}
                      loading={plans.isLoading}
                      placeholder="Select plans that can book this class"
                      emptyMessage="No membership plans available"
                      multipleSelectedText="plans selected"
                    />
                  </FormControl>
                  <p className="text-sm text-muted-foreground">
                    Members on the selected plans will be able to book this class.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-3">
              <p className="text-sm font-medium">Sessions *</p>
              <Tabs
                value={mode}
                onValueChange={(value) =>
                  form.setValue("mode", value as Values["mode"])
                }
              >
                <TabsList>
                  <TabsTrigger value="once">Specific dates</TabsTrigger>
                  <TabsTrigger value="repeat">Repeats</TabsTrigger>
                </TabsList>
              </Tabs>

              {mode === "repeat" ? (
                <RepeatFields
                  idPrefix="create-class"
                  value={repeat}
                  error={repeatError}
                  onChange={(next) => {
                    form.setValue("repeat", next);
                    if (repeatError) {
                      setRepeatError(
                        validateRepeat(
                          next,
                          next.startTime
                            ? addMinutes(next.startTime, duration)
                            : null,
                        ),
                      );
                    }
                  }}
                />
              ) : (
                <div className="space-y-2">
                  {fields.map((row, index) => (
                    <div key={row.id} className="flex w-full items-start gap-2">
                      {(
                        [
                          ["date", "Date *"],
                          ["startTime", "Start Time *"],
                        ] as const
                      ).map(([key, label]) => (
                        <FormField
                          key={key}
                          control={form.control}
                          name={`schedules.${index}.${key}`}
                          render={({ field }) => (
                            <FormItem className="flex-1">
                              <FormLabel className="text-xs">{label}</FormLabel>
                              <FormControl>
                                <Input
                                  type={key === "date" ? "date" : "time"}
                                  min={key === "date" ? gymNow().date : undefined}
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      ))}
                      <button
                        type="button"
                        onClick={() => remove(index)}
                        disabled={fields.length === 1}
                        aria-label="Remove session"
                        className="mt-6 flex h-10 items-center justify-center text-muted-foreground transition-colors hover:text-destructive disabled:pointer-events-none disabled:opacity-50"
                      >
                        <IconTrash className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                  {form.formState.errors.schedules?.root?.message ||
                  form.formState.errors.schedules?.message ? (
                    <p role="alert" className="text-destructive text-sm">
                      {form.formState.errors.schedules.root?.message ??
                        form.formState.errors.schedules.message}
                    </p>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => append({ date: "", startTime: "" })}
                  >
                    <IconPlus className="h-4 w-4 " />
                    Add date
                  </Button>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={isPending}>
                Create Class
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

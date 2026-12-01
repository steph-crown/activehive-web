import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useForm, useFieldArray, useWatch, type FieldErrors } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { ChevronDown } from "lucide-react";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import {
  useLocationsStepMutation,
  useCompleteRegistrationMutation,
  useSessionStatusQuery,
} from "@/features/gym-owner-registration/services";
import { useGymOwnerRegistrationStore } from "@/store";
import { MissingSessionCard } from "../missing-session-card";
import { cn } from "@/lib/utils";
import {
  locationsSchema,
  type LocationsFormValues,
} from "@/features/gym-owner-registration/schema";
import type { LocationPayload } from "@/features/gym-owner-registration/types";
import { toCoverImageDataUrl } from "../../lib/cover-image";
import { NIGERIA_STATES } from "@/features/gym-owner-registration/constants/nigeria-states";
import {
  ONBOARDING_COUNTRY,
  ONBOARDING_COUNTRY_OPTIONS,
} from "@/features/gym-owner-registration/constants/country-options";

export function LocationsStepForm({
  className,
  ...props
}: React.ComponentProps<"form">) {
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();
  const sessionId = useGymOwnerRegistrationStore((state) => state.sessionId);
  const registrationEmail = useGymOwnerRegistrationStore((state) => state.email);
  const resetRegistration = useGymOwnerRegistrationStore((state) => state.reset);
  const { data: sessionStatus } = useSessionStatusQuery(sessionId);
  // Step 4 creates payment accounts on the server, so it must never run twice.
  const [locationsSaved, setLocationsSaved] = useState(false);
  const alreadySaved =
    locationsSaved || Boolean(sessionStatus?.stepsCompleted.step4);
  const { mutateAsync: submitLocations, isPending } =
    useLocationsStepMutation();
  const { mutateAsync: completeRegistration, isPending: isCompleting } =
    useCompleteRegistrationMutation();
  const [isPreparing, setIsPreparing] = useState(false);
  const [isSkipping, setIsSkipping] = useState(false);
  const [openItems, setOpenItems] = useState<Set<number>>(new Set([0]));
  const [hqError, setHqError] = useState<string | null>(null);

  const form = useForm<LocationsFormValues>({
    resolver: yupResolver(locationsSchema) as never,
    defaultValues: {
      locations: [
        {
          locationName: "",
          address: "",
          city: "",
          state: "",
          country: ONBOARDING_COUNTRY,
          phone: "",
          email: registrationEmail ?? "",
          isHeadquarters: true,
          coverImageFile: undefined,
        },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "locations",
  });

  const watchedLocations = useWatch({ control: form.control, name: "locations" });

  // Declared before the early returns below, which narrow nothing inside closures.
  const finishRegistration = async (id: string) => {
    await completeRegistration({ sessionId: id });
    showSuccess(
      "Registration complete",
      "Your application is being reviewed. You'll receive an email once approved.",
    );
    // Navigate first so this page never renders without a session.
    navigate("/pending-approval", { replace: true });
    resetRegistration();
  };

  if (!sessionId) {
    return <MissingSessionCard />;
  }

  if (sessionStatus?.completed) {
    return <Navigate to="/pending-approval" replace />;
  }

  const toggleItem = (index: number) => {
    setOpenItems((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const handleRemove = (index: number) => {
    const wasHQ = form.getValues(`locations.${index}.isHeadquarters`);
    remove(index);
    if (wasHQ) {
      setTimeout(() => {
        form.setValue("locations.0.isHeadquarters", true, {
          shouldValidate: true,
        });
      }, 0);
    }
    setOpenItems((prev) => {
      const next = new Set<number>();
      prev.forEach((i) => {
        if (i < index) next.add(i);
        else if (i > index) next.add(i - 1);
      });
      return next;
    });
  };

  const handleAddLocation = () => {
    const newIndex = fields.length;
    append({
      locationName: "",
      address: "",
      city: "",
      state: "",
      country: ONBOARDING_COUNTRY,
      phone: "",
      email: registrationEmail ?? "",
      isHeadquarters: false,
    });
    setOpenItems((prev) => new Set([...prev, newIndex]));
  };

  const onSubmit = async (data: LocationsFormValues) => {
    setHqError(null);
    try {
      setIsPreparing(true);
      const imageCount = data.locations.filter((l) => l.coverImageFile).length;
      const mappedLocations: LocationPayload[] = [];
      for (const location of data.locations) {
        mappedLocations.push({
          locationName: location.locationName,
          address: location.address,
          city: location.city,
          state: location.state,
          country: location.country,
          phone: location.phone,
          email: location.email,
          isHeadquarters: location.isHeadquarters,
          // The API requires a postal code that this form doesn't collect.
          zipCode: location.zipCode || "0000",
          coverImage: location.coverImageFile
            ? await toCoverImageDataUrl(location.coverImageFile, imageCount)
            : undefined,
        });
      }
      await submitLocations({
        sessionId,
        hasMultipleLocations: data.locations.length > 1,
        locations: mappedLocations,
      });
      setLocationsSaved(true);
      await finishRegistration(sessionId);
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Unable to save locations."));
    } finally {
      setIsPreparing(false);
    }
  };

  const onInvalid = (errors: FieldErrors<LocationsFormValues>) => {
    const locErrors = errors.locations;

    if (Array.isArray(locErrors)) {
      // Per-item field errors — open those accordions so errors are visible
      const indicesToOpen = locErrors.reduce<number[]>((acc, err, i) => {
        if (err) acc.push(i);
        return acc;
      }, []);
      setOpenItems((prev) => new Set([...prev, ...indicesToOpen]));
    }

    // Root-level array error (e.g. no HQ selected) — surface via local state
    // because react-hook-form types errors.locations as an array and .message is unreliable
    const locations = form.getValues("locations");
    if (!locations.some((l) => l.isHeadquarters)) {
      setHqError("One location must be set as headquarters");
    }
  };

  const isFormSubmitBusy =
    isPending || isPreparing || (isCompleting && !isSkipping);

  const handleSkip = async () => {
    setIsSkipping(true);
    try {
      await finishRegistration(sessionId);
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Unable to complete registration."));
    } finally {
      setIsSkipping(false);
    }
  };

  if (alreadySaved) {
    return (
      <div className="flex flex-col gap-4 text-center">
        <h1 className="text-2xl font-bold">Your locations are saved</h1>
        <p className="text-muted-foreground text-sm">
          Submit your application to send it for review.
        </p>
        <Button onClick={() => void handleSkip()} loading={isSkipping}>
          Submit application
        </Button>
      </div>
    );
  }

  return (
    <Form {...form}>
      <form
        className={cn("flex flex-col gap-6", className)}
        onSubmit={form.handleSubmit(onSubmit, onInvalid)}
        {...props}
      >
        <div className="flex flex-col items-center gap-2 text-center">
          <h1 className="text-2xl font-bold">Step 4 · Gym locations</h1>
          <p className="text-muted-foreground text-sm text-balance">
            Add each address you operate from. You can always come back to add
            more later.
          </p>
        </div>

        <div className="space-y-3">
          {fields.map((field, index) => {
            const isOpen = openItems.has(index);
            const locationName = watchedLocations?.[index]?.locationName?.trim();
            const isHQ = watchedLocations?.[index]?.isHeadquarters;
            const label = locationName || `Location ${index + 1}`;

            return (
              <div
                key={field.id}
                className="rounded-lg border border-border/60 overflow-hidden"
              >
                {/* Accordion header */}
                <div className="flex items-center px-4">
                  <button
                    type="button"
                    className="flex flex-1 items-center gap-2 py-3 text-left"
                    onClick={() => toggleItem(index)}
                  >
                    <ChevronDown
                      className={cn(
                        "size-4 text-muted-foreground shrink-0 transition-transform duration-200",
                        isOpen && "rotate-180",
                      )}
                    />
                    <span className="font-medium text-sm">{label}</span>
                    {isHQ && (
                      <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">
                        HQ
                      </span>
                    )}
                  </button>
                  {fields.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive shrink-0"
                      onClick={() => handleRemove(index)}
                    >
                      Remove
                    </Button>
                  )}
                </div>

                {/* Accordion content */}
                {isOpen && (
                  <div className="px-4 pb-4 space-y-4 border-t border-border/60 pt-4">
                    <FormField
                      control={form.control}
                      name={`locations.${index}.locationName`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Main Gym" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name={`locations.${index}.address`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Address</FormLabel>
                          <FormControl>
                            <Input placeholder="123 Main Street" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
                      <FormField
                        control={form.control}
                        name={`locations.${index}.state`}
                        render={({ field }) => (
                          <FormItem className="min-w-0">
                            <FormLabel>State / Region</FormLabel>
                            <FormControl>
                              <Select
                                onValueChange={(value) => field.onChange(value)}
                                value={field.value ?? ""}
                              >
                                <SelectTrigger className="h-10 w-full min-w-0">
                                  <SelectValue placeholder="Select state" />
                                </SelectTrigger>
                                <SelectContent>
                                  {NIGERIA_STATES.map((state) => (
                                    <SelectItem
                                      key={state.value}
                                      value={state.value}
                                    >
                                      {state.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </FormControl>
                            <div className="min-h-5"><FormMessage /></div>
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name={`locations.${index}.city`}
                        render={({ field }) => (
                          <FormItem className="min-w-0">
                            <FormLabel>City</FormLabel>
                            <FormControl>
                              <Input className="w-full" {...field} />
                            </FormControl>
                            <div className="min-h-5"><FormMessage /></div>
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name={`locations.${index}.country`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Country</FormLabel>
                          <FormControl>
                            <Select
                              onValueChange={(value) => field.onChange(value)}
                              value={field.value ?? ONBOARDING_COUNTRY}
                            >
                              <SelectTrigger className="h-10 w-full min-w-0">
                                <SelectValue placeholder="Select country" />
                              </SelectTrigger>
                              <SelectContent>
                                {ONBOARDING_COUNTRY_OPTIONS.map((c) => (
                                  <SelectItem key={c.value} value={c.value}>
                                    {c.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name={`locations.${index}.phone`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Phone</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Enter phone number"
                              type="tel"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name={`locations.${index}.email`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email</FormLabel>
                          <FormControl>
                            <Input
                              type="email"
                              placeholder="location@gym.com"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name={`locations.${index}.coverImageFile`}
                      render={({ field: { onChange, onBlur, name, ref } }) => (
                        <FormItem>
                          <FormLabel>Cover image (optional)</FormLabel>
                          <FormControl>
                            <Input
                              ref={ref}
                              name={name}
                              onBlur={onBlur}
                              type="file"
                              accept="image/jpeg,image/png,image/gif,image/webp"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                onChange(file ?? undefined);
                              }}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name={`locations.${index}.isHeadquarters`}
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              disabled={fields.length === 1}
                              onCheckedChange={(checked) => {
                                const isChecked = Boolean(checked);
                                const locations = form.getValues("locations");
                                locations.forEach((_, i) => {
                                  form.setValue(
                                    `locations.${i}.isHeadquarters`,
                                    i === index ? isChecked : false,
                                    { shouldValidate: true },
                                  );
                                });
                                if (isChecked) setHqError(null);
                              }}
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel>Set as headquarters</FormLabel>
                            <p className="text-sm text-muted-foreground">
                              {fields.length === 1
                                ? "This location is your headquarters."
                                : "Only one location can be marked as headquarters at a time."}
                            </p>
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}
              </div>
            );
          })}

          {hqError && (
            <p className="text-sm text-destructive">{hqError}</p>
          )}

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={handleAddLocation}
          >
            Add another location
          </Button>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            type="submit"
            className="flex-1"
            loading={isFormSubmitBusy}
            disabled={isFormSubmitBusy || isSkipping}
          >
            Save & continue
          </Button>
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={() => void handleSkip()}
            disabled={isFormSubmitBusy || isSkipping}
            loading={isSkipping}
          >
            Skip for now
          </Button>
        </div>
      </form>
    </Form>
  );
}

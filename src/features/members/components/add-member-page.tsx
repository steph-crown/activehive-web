import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import {
  IconChevronLeft,
  IconChevronRight,
  IconUserPlus,
} from "@tabler/icons-react";
import { QueryError } from "@/components/molecules/query-error";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { DashboardLayout } from "@/features/dashboard/components/dashboard-layout";
import { useLocationsQuery } from "@/features/locations/services";
import { CreateMembershipPlanModal } from "@/features/membership-plans/components/create-membership-plan-modal";
import { formatPlanDuration } from "@/features/membership-plans/constants/durations";
import { planEndDateKey } from "@/features/membership-plans/lib/plan-dates";
import {
  membershipPlansApi,
  useMembershipPlansQuery,
} from "@/features/membership-plans/services";
import {
  useAssignTrainerToMemberMutation,
  useTrainersQuery,
} from "@/features/trainers/services";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useToast } from "@/hooks/use-toast";
import { formatNgn } from "@/lib/format-ngn";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { toDateKey } from "@/lib/display-datetime";
import {
  FITNESS_GOALS,
  addMemberSchema,
  type AddMemberValues,
} from "../lib/add-member-schema";
import { useCreateMemberMutation } from "../services";
import { PaymentLinkDialog } from "./payment-link-dialog";

const STEPS: Array<{ title: string; fields: FieldPath<AddMemberValues>[] }> = [
  {
    title: "Basic Info",
    fields: [
      "firstName",
      "lastName",
      "email",
      "phoneNumber",
      "dateOfBirth",
      "gender",
      "address",
    ],
  },
  { title: "Gym Assignment", fields: ["locationId", "trainerId"] },
  {
    title: "Membership",
    fields: ["membershipPlanId", "startDate", "promoCode", "paymentMethod"],
  },
  {
    title: "Profile & Compliance",
    fields: [
      "profileOption",
      "emergencyContactName",
      "emergencyContactRelationship",
      "emergencyContactPhone",
      "termsAccepted",
    ],
  },
];

const NO_TRAINER = "none";

const formatPrice = (value: string | number) =>
  formatNgn(Number(value) || 0, { decimals: true });

const BASIC_FIELDS = [
  ["firstName", "First Name *", "text"],
  ["lastName", "Last Name *", "text"],
  ["email", "Email *", "email"],
  ["phoneNumber", "Phone Number", "tel"],
  ["dateOfBirth", "Date of Birth", "date"],
] as const;

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="bg-card grid gap-4 rounded-md border p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </div>
  );
}

export function AddMemberPage() {
  const navigate = useNavigate();
  const { showError, showSuccess } = useToast();
  const [step, setStep] = useState(0);
  const [isCreatePlanOpen, setIsCreatePlanOpen] = useState(false);
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);

  const form = useForm<AddMemberValues>({
    resolver: yupResolver(addMemberSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phoneNumber: "",
      dateOfBirth: "",
      gender: "",
      address: "",
      locationId: "",
      trainerId: NO_TRAINER,
      membershipPlanId: "",
      startDate: toDateKey(new Date()),
      promoCode: "",
      paymentMethod: "online",
      paymentNotes: "",
      profileOption: "invite",
      emergencyContactName: "",
      emergencyContactRelationship: "",
      emergencyContactPhone: "",
      fitnessGoals: [],
      medicalConditions: "",
      injuries: "",
      allergies: "",
      termsAccepted: false,
    },
  });
  const [
    locationId,
    membershipPlanId,
    startDate,
    promoInput,
    profileOption,
    fitnessGoals,
  ] = useWatch({
    control: form.control,
    name: [
      "locationId",
      "membershipPlanId",
      "startDate",
      "promoCode",
      "profileOption",
      "fitnessGoals",
    ],
  });

  const locations = useLocationsQuery();
  const plans = useMembershipPlansQuery(locationId || undefined);
  const trainers = useTrainersQuery(
    { locationId },
    { enabled: Boolean(locationId) },
  );
  const { mutateAsync: createMember, isPending } = useCreateMemberMutation();
  const { mutateAsync: assignTrainer, isPending: isAssigning } =
    useAssignTrainerToMemberMutation();

  const activePlans = (plans.data ?? []).filter((plan) => plan.isActive);
  const selectedPlan = activePlans.find((plan) => plan.id === membershipPlanId);
  const endDate = selectedPlan
    ? planEndDateKey(startDate, selectedPlan.duration)
    : "";

  const promoCode = promoInput.trim();
  const debouncedPromoCode = useDebouncedValue(promoCode);
  const promo = useQuery({
    queryKey: ["membership-plans", "promo", membershipPlanId, debouncedPromoCode],
    queryFn: () =>
      membershipPlansApi.validatePromoCode(membershipPlanId, debouncedPromoCode),
    enabled: Boolean(membershipPlanId && debouncedPromoCode),
    staleTime: 30_000,
  });
  const isCheckingPromo =
    Boolean(promoCode && membershipPlanId) &&
    (promoCode !== debouncedPromoCode || promo.isFetching);
  const promoResult = promoCode && !isCheckingPromo ? promo.data : undefined;
  const isPromoBlocking = Boolean(promoCode) && !promoResult?.valid;

  const amount = selectedPlan
    ? formatPrice(promoResult?.valid ? (promoResult.finalPrice ?? selectedPlan.price) : selectedPlan.price)
    : "—";

  const onLocationChange = (value: string) => {
    form.setValue("locationId", value, { shouldValidate: true });
    // Plans and trainers belong to a branch, so the old picks no longer apply.
    form.setValue("membershipPlanId", "");
    form.setValue("trainerId", NO_TRAINER);
  };

  const onSubmit = async (values: AddMemberValues) => {
    if (isPromoBlocking) return;
    try {
      const response = await createMember({
        email: values.email.trim(),
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        phoneNumber: values.phoneNumber.trim() || undefined,
        dateOfBirth: values.dateOfBirth || undefined,
        membershipPlanId: values.membershipPlanId,
        locationId: values.locationId,
        startDate: values.startDate,
        promoCode: values.promoCode.trim() || undefined,
        payment: {
          paymentMethod: values.paymentMethod,
          notes: values.paymentNotes.trim() || undefined,
        },
        gender: values.gender || undefined,
        address: values.address.trim() || undefined,
        // Profile details only count when the owner chose to fill them in now.
        ...(values.profileOption === "fill"
          ? {
              emergencyContactName: values.emergencyContactName.trim(),
              emergencyContactRelationship:
                values.emergencyContactRelationship.trim(),
              emergencyContactPhone: values.emergencyContactPhone.trim(),
              fitnessGoals: values.fitnessGoals,
              medicalConditions: values.medicalConditions.trim() || undefined,
              injuries: values.injuries.trim() || undefined,
              allergies: values.allergies.trim() || undefined,
              termsAccepted: values.termsAccepted,
            }
          : {}),
      });

      let trainerError: string | null = null;
      if (values.trainerId !== NO_TRAINER) {
        try {
          await assignTrainer({
            trainerId: values.trainerId,
            memberId: response.member.id,
            locationId: values.locationId,
          });
        } catch (error) {
          trainerError = getApiErrorMessage(error, "Assign the trainer later.");
        }
      }

      if (trainerError) {
        showError("Member created, but the trainer wasn't assigned", trainerError);
      } else {
        showSuccess("Success", "Member created successfully.");
      }

      const url = response.payment?.authorizationUrl;
      if (url) {
        setPaymentUrl(url);
        return;
      }
      navigate("/dashboard/members");
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Failed to create member."));
    }
  };

  const isLastStep = step === STEPS.length - 1;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isLastStep) {
      await form.handleSubmit(onSubmit)();
      return;
    }
    if (await form.trigger(STEPS[step].fields)) setStep(step + 1);
  };

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="px-4 lg:px-6">
          <h1 className="text-3xl font-medium">Add Member</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Step {step + 1} of {STEPS.length} - {STEPS[step].title}
          </p>
        </div>

        <div className="px-4 lg:px-6">
          <div className="mb-4 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            {STEPS.map((item, index) => (
              <div
                key={item.title}
                aria-current={index === step ? "step" : undefined}
                className={`rounded-md border px-3 py-2 text-center ${
                  index <= step
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border text-muted-foreground"
                }`}
              >
                {item.title}
              </div>
            ))}
          </div>

          <Form {...form}>
            <form noValidate onSubmit={(event) => void handleSubmit(event)}>
              {step === 0 && (
                <Panel title="Personal Details">
                  <div className="grid items-start gap-4 md:grid-cols-2">
                    {BASIC_FIELDS.map(([name, label, type]) => (
                      <FormField
                        key={name}
                        control={form.control}
                        name={name}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{label}</FormLabel>
                            <FormControl>
                              <Input
                                type={type}
                                {...(type === "date" ? { max: toDateKey(new Date()) } : {})}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    ))}
                  </div>
                  <div className="grid items-start gap-4 md:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="gender"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Gender</FormLabel>
                          <Select
                            value={field.value || undefined}
                            onValueChange={field.onChange}
                          >
                            <FormControl>
                              <SelectTrigger className="h-10 w-full">
                                <SelectValue placeholder="Select gender" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="male">Male</SelectItem>
                              <SelectItem value="female">Female</SelectItem>
                              <SelectItem value="other">Other</SelectItem>
                              <SelectItem value="prefer-not">
                                Prefer not to say
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    control={form.control}
                    name="address"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Address</FormLabel>
                        <FormControl>
                          <Textarea rows={3} {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <p className="text-muted-foreground text-sm">
                    The member is emailed an invitation to set a password and
                    finish their profile in the ActiveHive app.
                  </p>
                </Panel>
              )}

              {step === 1 && (
                <Panel title="Gym Assignment">
                  {locations.isError && (
                    <QueryError
                      title="We couldn't load your branches"
                      error={locations.error}
                      onRetry={() => void locations.refetch()}
                    />
                  )}
                  <div className="grid items-start gap-4 md:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="locationId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Assigned Branch *</FormLabel>
                          <Select
                            value={field.value}
                            onValueChange={onLocationChange}
                            disabled={locations.isLoading}
                          >
                            <FormControl>
                              <SelectTrigger className="h-10 w-full">
                                <SelectValue placeholder="Select branch" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {locations.data?.map((location) => (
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
                      name="trainerId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Assigned Trainer</FormLabel>
                          <Select
                            value={field.value}
                            onValueChange={field.onChange}
                            disabled={!locationId || trainers.isLoading}
                          >
                            <FormControl>
                              <SelectTrigger className="h-10 w-full">
                                <SelectValue placeholder="Select trainer" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value={NO_TRAINER}>No Trainer</SelectItem>
                              {trainers.data?.map((trainer) => (
                                <SelectItem key={trainer.id} value={trainer.id}>
                                  {`${trainer.firstName} ${trainer.lastName}`.trim() ||
                                    trainer.email}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {trainers.isError && (
                            <p className="text-destructive text-sm">
                              Trainers couldn't be loaded.
                            </p>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </Panel>
              )}

              {step === 2 && (
                <Panel title="Membership Assignment">
                  {plans.isError && (
                    <QueryError
                      title="We couldn't load membership plans"
                      error={plans.error}
                      onRetry={() => void plans.refetch()}
                    />
                  )}
                  <div className="grid items-start gap-4 md:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="membershipPlanId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Membership Plan *</FormLabel>
                          <Select
                            value={field.value}
                            onValueChange={field.onChange}
                            disabled={plans.isLoading || activePlans.length === 0}
                          >
                            <FormControl>
                              <SelectTrigger className="h-10 w-full">
                                <SelectValue
                                  placeholder={
                                    plans.isLoading
                                      ? "Loading plans…"
                                      : "Select a membership plan"
                                  }
                                />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {activePlans.map((plan) => (
                                <SelectItem key={plan.id} value={plan.id}>
                                  {plan.name} - {formatPrice(plan.price)} [
                                  {formatPlanDuration(plan.duration)}]
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {plans.isSuccess && activePlans.length === 0 && (
                            <p className="text-muted-foreground text-sm">
                              No active plans for this branch yet.{" "}
                              <button
                                type="button"
                                className="text-primary font-medium underline-offset-4 hover:underline"
                                onClick={() => setIsCreatePlanOpen(true)}
                              >
                                Create a membership plan
                              </button>
                            </p>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="promoCode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Promo Code</FormLabel>
                          <FormControl>
                            <Input placeholder="Optional" {...field} />
                          </FormControl>
                          <div aria-live="polite" className="text-sm">
                            {isCheckingPromo && (
                              <p className="text-muted-foreground">Validating…</p>
                            )}
                            {promoCode && !membershipPlanId && (
                              <p className="text-muted-foreground">
                                Choose a plan to check this code.
                              </p>
                            )}
                            {promoResult && (
                              <p
                                className={
                                  promoResult.valid ? "text-green-600" : "text-destructive"
                                }
                              >
                                {promoResult.message ??
                                  (promoResult.valid ? "Code applied." : "Invalid code.")}
                              </p>
                            )}
                            {promoCode && !isCheckingPromo && promo.isError && (
                              <p className="text-destructive">
                                Couldn't check this code. Remove it or try again.
                              </p>
                            )}
                          </div>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="startDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Start Date *</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="grid gap-2">
                      <label className="text-sm font-medium" htmlFor="member-end-date">
                        End Date
                      </label>
                      <Input
                        id="member-end-date"
                        type="date"
                        value={endDate}
                        readOnly
                        disabled
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name="paymentMethod"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Payment Method *</FormLabel>
                          <Select value={field.value} onValueChange={field.onChange}>
                            <FormControl>
                              <SelectTrigger className="h-10 w-full">
                                <SelectValue placeholder="Select payment method" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="online">Online</SelectItem>
                              <SelectItem value="offline">Offline</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="grid gap-2">
                      <label className="text-sm font-medium" htmlFor="member-amount">
                        Amount
                      </label>
                      <Input
                        id="member-amount"
                        value={amount}
                        readOnly
                        disabled
                        className="bg-muted/50"
                      />
                    </div>
                  </div>

                  <FormField
                    control={form.control}
                    name="paymentNotes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Payment Notes</FormLabel>
                        <FormControl>
                          <Textarea
                            rows={3}
                            placeholder="e.g. Paid via bank transfer, ref: ABC123"
                            {...field}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </Panel>
              )}

              {step === 3 && (
                <div className="grid gap-4">

                  <div className="grid items-start gap-4 md:grid-cols-2">
                    {(
                      [
                        [
                          "fill",
                          "Fill Profile Now",
                          "Complete emergency contact, health and agreements before creating.",
                        ],
                        [
                          "invite",
                          "Send Invite Link",
                          "Create account now and let member complete profile from invite.",
                        ],
                      ] as const
                    ).map(([value, title, text]) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={profileOption === value}
                        onClick={() => form.setValue("profileOption", value)}
                        className={`bg-card rounded-md border p-6 text-left transition hover:border-primary ${
                          profileOption === value ? "border-primary" : ""
                        }`}
                      >
                        <h3 className="text-lg font-semibold">{title}</h3>
                        <p className="text-muted-foreground mt-2 text-sm">{text}</p>
                      </button>
                    ))}
                  </div>

                  {profileOption === "fill" && (
                    <>
                      <Panel title="Emergency Contact">
                        <div className="grid items-start gap-4 md:grid-cols-3">
                          {(
                            [
                              ["emergencyContactName", "Contact Name *", "text"],
                              ["emergencyContactRelationship", "Relationship *", "text"],
                              ["emergencyContactPhone", "Phone *", "tel"],
                            ] as const
                          ).map(([name, label, type]) => (
                            <FormField
                              key={name}
                              control={form.control}
                              name={name}
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>{label}</FormLabel>
                                  <FormControl>
                                    <Input type={type} {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          ))}
                        </div>
                      </Panel>

                      <Panel title="Health & Fitness">
                        <div className="grid gap-2">
                          <span className="text-sm font-medium">Fitness Goals</span>
                          <div className="flex flex-wrap gap-2">
                            {FITNESS_GOALS.map((goal) => {
                              const selected = fitnessGoals.includes(goal);
                              return (
                                <button
                                  key={goal}
                                  type="button"
                                  aria-pressed={selected}
                                  onClick={() =>
                                    form.setValue(
                                      "fitnessGoals",
                                      selected
                                        ? fitnessGoals.filter((item) => item !== goal)
                                        : [...fitnessGoals, goal],
                                    )
                                  }
                                  className={`rounded-md border px-3 py-1.5 text-sm ${
                                    selected
                                      ? "border-primary bg-primary/10"
                                      : "border-border"
                                  }`}
                                >
                                  {goal}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        {(
                          [
                            ["medicalConditions", "Medical Conditions"],
                            ["injuries", "Injuries"],
                            ["allergies", "Allergies"],
                          ] as const
                        ).map(([name, label]) => (
                          <FormField
                            key={name}
                            control={form.control}
                            name={name}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>{label}</FormLabel>
                                <FormControl>
                                  <Textarea rows={2} {...field} />
                                </FormControl>
                              </FormItem>
                            )}
                          />
                        ))}
                      </Panel>

                      <Panel title="Agreements">
                        <FormField
                          control={form.control}
                          name="termsAccepted"
                          render={({ field }) => (
                            <FormItem>
                              <div className="flex items-start gap-2">
                                <FormControl>
                                  <Checkbox
                                    checked={field.value}
                                    onCheckedChange={(value) =>
                                      field.onChange(value === true)
                                    }
                                  />
                                </FormControl>
                                <FormLabel className="text-sm leading-5">
                                  I confirm the member has accepted the gym terms
                                  and privacy policy.
                                </FormLabel>
                              </div>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </Panel>
                    </>
                  )}
                </div>
              )}

              <div className="mt-6 flex items-center justify-between gap-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    step === 0 ? navigate("/dashboard/members") : setStep(step - 1)
                  }
                >
                  <IconChevronLeft className="h-4 w-4" />
                  {step === 0 ? "Cancel" : "Back"}
                </Button>

                {isLastStep ? (
                  <Button
                    key="submit"
                    type="submit"
                    loading={isPending || isAssigning}
                    disabled={isPromoBlocking || Boolean(paymentUrl)}
                  >
                    <IconUserPlus className="h-4 w-4" />
                    Create Member
                  </Button>
                ) : (
                  <Button key="next" type="submit">
                    Next
                    <IconChevronRight className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </form>
          </Form>
        </div>
      </div>

      <CreateMembershipPlanModal
        open={isCreatePlanOpen}
        onOpenChange={setIsCreatePlanOpen}
        defaultLocationId={locationId}
        onCreated={(plan) => {
          if (plan.locationId === form.getValues("locationId")) {
            form.setValue("membershipPlanId", plan.id);
          }
        }}
      />
      <PaymentLinkDialog
        url={paymentUrl}
        onClose={() => navigate("/dashboard/members")}
      />
    </DashboardLayout>
  );
}

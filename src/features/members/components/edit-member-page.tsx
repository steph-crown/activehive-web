import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { QueryError } from "@/components/molecules/query-error";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardLayout } from "@/features/dashboard/components/dashboard-layout";
import { useToast } from "@/hooks/use-toast";
import { toDateKey } from "@/lib/display-datetime";
import { FITNESS_GOALS, addMemberSchema } from "../lib/add-member-schema";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { useMemberByIdQuery, useUpdateMemberMutation } from "../services";
import type { UpdateMemberPayload } from "../types";

const editMemberSchema = addMemberSchema.pick([
  "firstName",
  "lastName",
  "phoneNumber",
  "dateOfBirth",
  "gender",
  "address",
  "emergencyContactName",
  "emergencyContactRelationship",
  "fitnessGoals",
  "medicalConditions",
  "injuries",
  "allergies",
]).shape({
  email: yup.string().defined(),
  emergencyContactPhone: yup
    .string()
    .defined()
    .matches(/^(\+?[\d\s()-]{7,20})?$/, "Enter a valid phone number"),
  termsAccepted: yup.boolean().defined(),
});

/** The API keeps the typed address as the street line of an address object. */
const streetOf = (address: unknown): string => {
  if (address && typeof address === "object" && "street" in address) {
    const street = (address as { street?: unknown }).street;
    return typeof street === "string" ? street : "";
  }
  return "";
};

/** Same trimming the API does: comma / newline separated text to a list. */
const toList = (text: string): string[] =>
  text
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter(Boolean);

const sameList = (a: string[], b: string[]) =>
  a.length === b.length && a.every((item, i) => item === b[i]);
type EditMemberValues = yup.InferType<typeof editMemberSchema>;

const EDITABLE_FIELDS = [
  ["firstName", "First Name *", "text"],
  ["lastName", "Last Name *", "text"],
  ["phoneNumber", "Phone Number", "tel"],
  ["dateOfBirth", "Date of Birth", "date"],
] as const;

export function EditMemberPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { showSuccess, showError } = useToast();
  const updateMember = useUpdateMemberMutation();
  const { data: detail, isLoading, isError, error, refetch } =
    useMemberByIdQuery(id);

  const form = useForm<EditMemberValues>({
    resolver: yupResolver(editMemberSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phoneNumber: "",
      dateOfBirth: "",
      gender: "",
      address: "",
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

  useEffect(() => {
    const member = detail?.member;
    if (!member) return;
    form.reset({
      firstName: member.firstName ?? "",
      lastName: member.lastName ?? "",
      email: member.email ?? "",
      phoneNumber: member.phoneNumber ?? "",
      dateOfBirth: member.dateOfBirth ? member.dateOfBirth.slice(0, 10) : "",
      gender: member.gender ?? "",
      address: streetOf(member.address),
      emergencyContactName: detail.emergencyContact?.name ?? "",
      emergencyContactRelationship: detail.emergencyContact?.relationship ?? "",
      emergencyContactPhone: detail.emergencyContact?.phone ?? "",
      fitnessGoals: detail.fitnessGoals ?? [],
      medicalConditions: detail.health?.medicalConditions ?? "",
      injuries: detail.health?.injuries ?? "",
      allergies: detail.health?.allergies ?? "",
      termsAccepted: false,
    });
  }, [detail, form]);

  const onSubmit = async (values: EditMemberValues) => {
    const member = detail?.member;
    if (!member || !id) return;

    // Send only what changed. Emptying phone or birth date clears it.
    const payload: UpdateMemberPayload = {};
    const firstName = values.firstName.trim();
    const lastName = values.lastName.trim();
    const phoneNumber = values.phoneNumber.trim();
    const dateOfBirth = values.dateOfBirth;
    const initialDob = member.dateOfBirth ? member.dateOfBirth.slice(0, 10) : "";
    if (firstName !== (member.firstName ?? "")) payload.firstName = firstName;
    if (lastName !== (member.lastName ?? "")) payload.lastName = lastName;
    if (phoneNumber !== (member.phoneNumber ?? "")) {
      payload.phoneNumber = phoneNumber || null;
    }
    if (dateOfBirth !== initialDob) payload.dateOfBirth = dateOfBirth || null;

    // Profile extras: an emptied text field clears the stored value.
    if (values.gender !== (member.gender ?? "")) {
      payload.gender = values.gender || null;
    }
    const address = values.address.trim();
    if (address !== streetOf(member.address)) payload.address = address || null;
    const contact = detail?.emergencyContact;
    const textFields = [
      ["emergencyContactName", contact?.name],
      ["emergencyContactRelationship", contact?.relationship],
      ["emergencyContactPhone", contact?.phone],
    ] as const;
    for (const [key, initial] of textFields) {
      const next = values[key].trim();
      if (next !== (initial ?? "")) payload[key] = next || null;
    }
    const listFields = [
      ["medicalConditions", detail?.health?.medicalConditions],
      ["injuries", detail?.health?.injuries],
      ["allergies", detail?.health?.allergies],
    ] as const;
    for (const [key, initial] of listFields) {
      const next = toList(values[key]);
      if (!sameList(next, toList(initial ?? ""))) payload[key] = next;
    }
    if (!sameList(values.fitnessGoals, detail?.fitnessGoals ?? [])) {
      payload.fitnessGoals = values.fitnessGoals;
    }
    if (values.termsAccepted) payload.termsAccepted = true;

    if (Object.keys(payload).length === 0) {
      navigate(`/dashboard/members/${id}`);
      return;
    }

    try {
      await updateMember.mutateAsync({ memberId: id, payload });
      showSuccess("Member updated", "The member's details were saved.");
      navigate(`/dashboard/members/${id}`);
    } catch (error) {
      showError(
        "Couldn't update member",
        getApiErrorMessage(error, "Please try again."),
      );
    }
  };

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="px-4 lg:px-6">
          <h1 className="text-3xl font-medium">Edit Member</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Update this member's personal details.
          </p>
        </div>

        <div className="px-4 lg:px-6">
          {isLoading && (
            <div className="bg-card grid gap-4 rounded-md border p-6">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={`edit-member-skel-${i}`} className="h-10 w-full" />
              ))}
            </div>
          )}

          {isError && (
            <QueryError
              title="We couldn't load this member"
              error={error}
              onRetry={() => void refetch()}
            />
          )}

          {detail && !detail.member && (
            <p className="text-muted-foreground text-sm">
              This member's details aren't available.
            </p>
          )}

          {detail?.member && (
            <Form {...form}>
              <form noValidate onSubmit={form.handleSubmit(onSubmit)}>
                <div className="bg-card grid gap-4 rounded-md border p-6">
                  <h2 className="text-lg font-semibold">Personal Details</h2>
                  <div className="grid items-start gap-4 md:grid-cols-2">
                    {EDITABLE_FIELDS.map(([name, label, type]) => (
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
                                {...(type === "date"
                                  ? { max: toDateKey(new Date()) }
                                  : {})}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    ))}
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email</FormLabel>
                          <FormControl>
                            <Input type="email" readOnly disabled {...field} />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  </div>
                  <p className="text-muted-foreground text-sm">
                    The email address can only be changed by the member.
                  </p>
                </div>

                <div className="bg-card mt-6 grid gap-4 rounded-md border p-6">
                  <h2 className="text-lg font-semibold">Profile</h2>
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
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="address"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Address</FormLabel>
                          <FormControl>
                            <Textarea rows={2} {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <div className="bg-card mt-6 grid gap-4 rounded-md border p-6">
                  <h2 className="text-lg font-semibold">Emergency contact</h2>
                  <div className="grid items-start gap-4 md:grid-cols-3">
                    {(
                      [
                        ["emergencyContactName", "Name"],
                        ["emergencyContactRelationship", "Relationship"],
                        ["emergencyContactPhone", "Phone"],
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
                              <Input {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    ))}
                  </div>
                </div>

                <div className="bg-card mt-6 grid gap-4 rounded-md border p-6">
                  <h2 className="text-lg font-semibold">Health &amp; goals</h2>
                  <div className="grid items-start gap-4 md:grid-cols-3">
                    {(
                      [
                        ["medicalConditions", "Medical conditions"],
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
                              <Textarea
                                rows={2}
                                placeholder="Separate with commas"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    ))}
                  </div>
                  <FormField
                    control={form.control}
                    name="fitnessGoals"
                    render={({ field }) => {
                      const options = Array.from(
                        new Set<string>([...FITNESS_GOALS, ...field.value]),
                      );
                      return (
                        <FormItem>
                          <FormLabel>Fitness goals</FormLabel>
                          <div className="flex flex-wrap gap-2">
                            {options.map((goal) => {
                              const selected = field.value.includes(goal);
                              return (
                                <Button
                                  key={goal}
                                  type="button"
                                  size="sm"
                                  variant={selected ? "default" : "outline"}
                                  aria-pressed={selected}
                                  onClick={() =>
                                    field.onChange(
                                      selected
                                        ? field.value.filter(
                                            (item) => item !== goal,
                                          )
                                        : [...field.value, goal],
                                    )
                                  }
                                >
                                  {goal}
                                </Button>
                              );
                            })}
                          </div>
                          <FormMessage />
                        </FormItem>
                      );
                    }}
                  />
                  <FormField
                    control={form.control}
                    name="termsAccepted"
                    render={({ field }) => (
                      <FormItem className="flex items-center gap-2">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            disabled={Boolean(detail.compliance?.termsAcceptedAt)}
                            onCheckedChange={(v) => field.onChange(v === true)}
                          />
                        </FormControl>
                        <FormLabel className="font-normal">
                          {detail.compliance?.termsAcceptedAt
                            ? "Terms already accepted"
                            : "The member accepted the terms at the gym"}
                        </FormLabel>
                      </FormItem>
                    )}
                  />
                </div>

                <div className="mt-6 flex items-center justify-between gap-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => navigate(`/dashboard/members/${id}`)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" loading={updateMember.isPending}>
                    Save changes
                  </Button>
                </div>
              </form>
            </Form>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

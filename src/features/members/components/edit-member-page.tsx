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
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardLayout } from "@/features/dashboard/components/dashboard-layout";
import { useToast } from "@/hooks/use-toast";
import { toDateKey } from "@/lib/display-datetime";
import { addMemberSchema } from "../lib/add-member-schema";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { useMemberByIdQuery, useUpdateMemberMutation } from "../services";
import type { UpdateMemberPayload } from "../types";

const editMemberSchema = addMemberSchema.pick([
  "firstName",
  "lastName",
  "phoneNumber",
  "dateOfBirth",
]).shape({
  email: yup.string().defined(),
});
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

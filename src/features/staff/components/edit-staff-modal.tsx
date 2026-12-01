import * as React from "react";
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
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import {
  staffFirstName,
  staffFullName,
  staffLastName,
  staffPhone,
} from "../lib/staff-display";
import { useUpdateStaffMutation } from "../services";
import type { Staff, UpdateStaffPayload } from "../types";

const schema = yup.object({
  firstName: yup.string().trim().required("First name is required").max(100),
  lastName: yup.string().trim().required("Last name is required").max(100),
  phoneNumber: yup
    .string()
    .trim()
    .defined()
    .matches(/^(\+?[\d\s()-]{7,20})?$/, "Enter a valid phone number"),
  department: yup.string().trim().max(100, "Keep it under 100 characters").defined(),
});
type Values = yup.InferType<typeof schema>;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staff: Staff | null;
};

export function EditStaffModal({ open, onOpenChange, staff }: Props) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync, isPending } = useUpdateStaffMutation();
  const form = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: { firstName: "", lastName: "", phoneNumber: "", department: "" },
  });

  React.useEffect(() => {
    if (!open || !staff) return;
    form.reset({
      firstName: staffFirstName(staff),
      lastName: staffLastName(staff),
      phoneNumber: staffPhone(staff),
      department: staff.department ?? "",
    });
  }, [open, staff, form]);

  const onSubmit = async (values: Values) => {
    if (!staff) return;
    const payload: UpdateStaffPayload = {};
    if (values.firstName !== staffFirstName(staff)) payload.firstName = values.firstName;
    if (values.lastName !== staffLastName(staff)) payload.lastName = values.lastName;
    if (values.phoneNumber !== staffPhone(staff)) payload.phoneNumber = values.phoneNumber;
    if (values.department !== (staff.department ?? "")) payload.department = values.department;
    if (Object.keys(payload).length === 0) {
      onOpenChange(false);
      return;
    }
    try {
      await mutateAsync({ staffId: staff.id, payload });
      showSuccess("Staff updated", `${staffFullName(staff)}'s details were saved.`);
      onOpenChange(false);
    } catch (error) {
      showError("Couldn't update staff", getApiErrorMessage(error, "Please try again."));
    }
  };

  if (!staff) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit staff</DialogTitle>
          <DialogDescription>
            Change name, phone and department. Role and locations have their own actions.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 py-2">
            {(
              [
                ["firstName", "First name *"],
                ["lastName", "Last name *"],
                ["phoneNumber", "Phone number"],
                ["department", "Department"],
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
            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="outline" disabled={isPending} onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={isPending}>
                Save
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

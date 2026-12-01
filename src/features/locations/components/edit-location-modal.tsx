import * as React from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { displayPostalCode } from "../lib/postal-code";
import { useUpdateLocationMutation } from "../services";
import type { GymLocation, UpdateLocationPayload } from "../types";

const required = (label: string, max = 150) =>
  yup.string().trim().required(`${label} is required`).max(max, `${label} is too long`);

const schema = yup.object({
  locationName: required("Name"),
  address: required("Street address", 300),
  city: required("City", 100),
  state: required("State", 100),
  zipCode: yup.string().trim().max(20, "Postal code is too long").defined(),
  country: required("Country", 100),
  phone: required("Phone", 30),
  email: yup.string().trim().email("Enter a valid email address").required("Email is required"),
  isHeadquarters: yup.boolean().defined(),
});
type Values = yup.InferType<typeof schema>;

const FIELDS = [
  ["locationName", "Name"],
  ["address", "Street address"],
  ["city", "City"],
  ["state", "State"],
  ["zipCode", "Postal code"],
  ["country", "Country"],
  ["phone", "Phone"],
  ["email", "Email"],
] as const;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  location: GymLocation | null;
};

const valuesOf = (location: GymLocation): Values => ({
  locationName: location.locationName,
  address: location.address.street,
  city: location.address.city,
  state: location.address.state,
  zipCode: displayPostalCode(location.address.zipCode),
  country: location.address.country,
  phone: location.phone,
  email: location.email,
  isHeadquarters: location.isHeadquarters,
});

export function EditLocationModal({ open, onOpenChange, location }: Props) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync, isPending } = useUpdateLocationMutation();
  const form = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: {
      locationName: "",
      address: "",
      city: "",
      state: "",
      zipCode: "",
      country: "",
      phone: "",
      email: "",
      isHeadquarters: false,
    },
  });

  React.useEffect(() => {
    if (open && location) form.reset(valuesOf(location));
  }, [open, location, form]);

  const onSubmit = async (values: Values) => {
    if (!location) return;
    const initial = valuesOf(location);
    const payload: UpdateLocationPayload = {};
    for (const [key] of FIELDS) {
      // An emptied postal code is left as it was: the API refuses empty values.
      if (values[key] !== initial[key] && values[key] !== "") {
        payload[key] = values[key];
      }
    }
    // The API only accepts true: a gym always keeps one headquarters.
    if (values.isHeadquarters && !location.isHeadquarters) {
      payload.isHeadquarters = true;
    }
    if (Object.keys(payload).length === 0) {
      onOpenChange(false);
      return;
    }
    try {
      await mutateAsync({ id: location.id, payload });
      showSuccess("Location updated", `${values.locationName} was saved.`);
      onOpenChange(false);
    } catch (error) {
      showError("Couldn't update location", getApiErrorMessage(error, "Please try again."));
    }
  };

  if (!location) return null;

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit location</DialogTitle>
          <DialogDescription>Update the details of {location.locationName}.</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 py-2">
            <div className="grid gap-4 sm:grid-cols-2">
              {FIELDS.map(([name, label]) => (
                <FormField
                  key={name}
                  control={form.control}
                  name={name}
                  render={({ field }) => (
                    <FormItem className={name === "locationName" || name === "address" ? "sm:col-span-2" : undefined}>
                      <FormLabel>{label}{name === "zipCode" ? "" : " *"}</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ))}
            </div>
            <FormField
              control={form.control}
              name="isHeadquarters"
              render={({ field }) => (
                <FormItem className="flex items-center gap-2">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      // A gym always keeps one headquarters: move it from another location instead.
                      disabled={location.isHeadquarters}
                      onCheckedChange={(v) => field.onChange(v === true)}
                    />
                  </FormControl>
                  <FormLabel className="font-normal">
                    {location.isHeadquarters
                      ? "This is the headquarters"
                      : "Make this the headquarters"}
                  </FormLabel>
                </FormItem>
              )}
            />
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

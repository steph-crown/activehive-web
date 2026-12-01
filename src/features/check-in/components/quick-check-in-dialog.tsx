import { useEffect, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";

import { MemberSearchDropdown } from "@/components/molecules/member-search-dropdown";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useLocationsQuery } from "@/features/locations/services";
import { useSelectedLocationId } from "@/hooks/use-selected-location";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { useCreateCheckInMutation } from "../services";

const schema = yup.object({
  locationId: yup.string().required("Select a location"),
  memberId: yup.string().required("Select a member to check in"),
  notes: yup.string().defined(),
});

type Values = yup.InferType<typeof schema>;

type QuickCheckInDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function QuickCheckInDialog({
  open,
  onOpenChange,
}: Readonly<QuickCheckInDialogProps>) {
  const { showSuccess, showError } = useToast();
  const selectedLocationId = useSelectedLocationId();
  const { data: locations, isLoading: locationsLoading } = useLocationsQuery();
  const { mutateAsync: createCheckIn, isPending } = useCreateCheckInMutation();
  const form = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: { locationId: "", memberId: "", notes: "" },
  });
  const locationId = useWatch({ control: form.control, name: "locationId" });
  const defaultLocationId = selectedLocationId ?? locations?.[0]?.id ?? "";

  // Reset on opening only; a background refetch must not clear what was typed.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open && !wasOpen.current) {
      form.reset({ locationId: "", memberId: "", notes: "" });
    }
    wasOpen.current = open;
  }, [open, form]);
  useEffect(() => {
    if (open && !form.getValues("locationId") && defaultLocationId) {
      form.setValue("locationId", defaultLocationId);
    }
  }, [open, defaultLocationId, form]);

  const onSubmit = async (values: Values) => {
    try {
      await createCheckIn({
        memberId: values.memberId,
        locationId: values.locationId,
        notes: values.notes.trim() || undefined,
      });
      showSuccess("Check-in recorded", "The member has been checked in.");
      onOpenChange(false);
    } catch (error) {
      showError(
        "Check-in failed",
        getApiErrorMessage(error, "Failed to create check-in."),
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-3xl uppercase">Quick Check-In</DialogTitle>
          <DialogDescription>
            Search member and record an attendance check-in.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="grid gap-5 py-2">
            <FormField
              control={form.control}
              name="locationId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Location *</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value);
                      // Membership plans can be tied to a branch.
                      form.setValue("memberId", "");
                    }}
                    disabled={locationsLoading}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select location" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {(locations ?? []).map((loc) => (
                        <SelectItem key={loc.id} value={loc.id}>
                          {loc.locationName}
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
              name="memberId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Member *</FormLabel>
                  <MemberSearchDropdown
                    key={locationId}
                    value={field.value}
                    onValueChange={field.onChange}
                    locationId={locationId || undefined}
                    disabled={!locationId}
                    activeOnly
                    placeholder={locationId ? "Search member…" : "Select a location first"}
                  />
                  <p className="text-muted-foreground text-xs">
                    Only members with an active membership at this location are listed.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes (optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={2}
                      placeholder="e.g. Member arrived early for class"
                      className="resize-none"
                      {...field}
                    />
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
                Check In
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

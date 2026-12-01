import { useEffect, useRef } from "react";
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
import { useUpload } from "@/hooks/use-upload";
import { toDateKey } from "@/lib/display-datetime";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { useUpdateProfileMutation } from "../services";
import type { UpdateProfilePayload, UserProfile } from "../types";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ADDRESS_FIELDS = [
  ["street", "Street"],
  ["city", "City"],
  ["state", "State"],
  ["zipCode", "Zip Code"],
  ["country", "Country"],
] as const;

const schema = yup.object({
  firstName: yup.string().trim().required("First name is required"),
  lastName: yup.string().trim().required("Last name is required"),
  phoneNumber: yup
    .string()
    .defined()
    .matches(/^(\+?[\d\s()-]{7,20})?$/, "Enter a valid phone number"),
  dateOfBirth: yup
    .string()
    .defined()
    .test(
      "past",
      "Date of birth can't be in the future",
      (value) => !value || value <= toDateKey(new Date()),
    ),
  bio: yup.string().defined(),
  profileImage: yup.string().defined(),
  address: yup
    .object({
      street: yup.string().defined(),
      city: yup.string().defined(),
      state: yup.string().defined(),
      zipCode: yup.string().defined(),
      country: yup.string().defined(),
    })
    .required(),
});

type Values = yup.InferType<typeof schema>;

const toFormValues = (profile: UserProfile): Values => ({
  firstName: profile.firstName ?? "",
  lastName: profile.lastName ?? "",
  phoneNumber: profile.phoneNumber ?? "",
  dateOfBirth: profile.dateOfBirth?.split("T")[0] ?? "",
  bio: profile.bio ?? "",
  profileImage: profile.profileImage ?? "",
  address: {
    street: profile.address?.street ?? "",
    city: profile.address?.city ?? "",
    state: profile.address?.state ?? "",
    zipCode: profile.address?.zipCode ?? "",
    country: profile.address?.country ?? "",
  },
});

export function UpdateProfileDialog({
  profile,
  open,
  onOpenChange,
}: {
  profile: UserProfile;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync: updateProfile, isPending } = useUpdateProfileMutation();
  const { upload, isUploading } = useUpload();
  const fileInput = useRef<HTMLInputElement>(null);
  const form = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: toFormValues(profile),
  });

  // Reset only when the dialog opens, so a background refetch can't wipe edits.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open && !wasOpen.current) form.reset(toFormValues(profile));
    wasOpen.current = open;
  }, [open, profile, form]);

  const onImageChange = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_IMAGE_BYTES) {
      showError("Image too large", "Choose an image of 5MB or less.");
      return;
    }
    try {
      const url = await upload(file, "profile-images");
      form.setValue("profileImage", url, { shouldDirty: true });
    } catch (error) {
      showError("Upload failed", getApiErrorMessage(error, "Couldn't upload the image."));
    }
  };

  const onSubmit = async (values: Values) => {
    const dirty = form.formState.dirtyFields;
    const payload: UpdateProfilePayload = {};
    for (const key of [
      "firstName",
      "lastName",
      "phoneNumber",
      "bio",
      "profileImage",
    ] as const) {
      if (dirty[key]) payload[key] = values[key].trim();
    }
    if (dirty.dateOfBirth) payload.dateOfBirth = values.dateOfBirth || null;
    // The API replaces the whole address, so send every field together.
    if (dirty.address) payload.address = values.address;

    if (Object.keys(payload).length === 0) {
      onOpenChange(false);
      return;
    }

    try {
      await updateProfile(payload);
      showSuccess("Success", "Profile updated successfully!");
      onOpenChange(false);
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Failed to update profile."));
    }
  };

  const image = form.watch("profileImage");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Update Profile</DialogTitle>
          <DialogDescription>Update your profile information</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid items-start gap-4 sm:grid-cols-2">
              {(
                [
                  ["firstName", "First Name", "text", "given-name"],
                  ["lastName", "Last Name", "text", "family-name"],
                  ["phoneNumber", "Phone Number", "tel", "tel"],
                  ["dateOfBirth", "Date of Birth", "date", "bday"],
                ] as const
              ).map(([name, label, type, autoComplete]) => (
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
                          autoComplete={autoComplete}
                          {...(type === "date"
                            ? { min: "1900-01-01", max: toDateKey(new Date()) }
                            : {})}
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
              name="bio"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Bio</FormLabel>
                  <FormControl>
                    <Input placeholder="Tell us about yourself" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="space-y-2">
              <p className="text-sm font-medium">Profile image</p>
              <div className="flex flex-wrap items-center gap-3">
                {image ? (
                  <img
                    src={image}
                    alt="Profile preview"
                    className="size-16 rounded-full object-cover"
                  />
                ) : null}
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/png,image/jpeg,image/gif,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    void onImageChange(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  loading={isUploading}
                  onClick={() => fileInput.current?.click()}
                >
                  {image ? "Change image" : "Upload image"}
                </Button>
                {image ? (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      form.setValue("profileImage", "", { shouldDirty: true })
                    }
                  >
                    Remove
                  </Button>
                ) : null}
              </div>
            </div>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Address</legend>
              <div className="grid items-start gap-4 sm:grid-cols-2">
                {ADDRESS_FIELDS.map(([name, label]) => (
                  <FormField
                    key={name}
                    control={form.control}
                    name={`address.${name}`}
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
            </fieldset>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={isPending} disabled={isUploading}>
                Update Profile
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

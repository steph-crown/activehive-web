import { useEffect, useMemo, useRef } from "react";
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
import { MultiSelect } from "@/components/ui/multi-select";
import { Textarea } from "@/components/ui/textarea";
import { useLocationsQuery } from "@/features/locations/services";
import { useToast } from "@/hooks/use-toast";
import { useUpload } from "@/hooks/use-upload";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { trainerSpecialtyTags } from "../lib/trainer-display";
import {
  useActiveTrainerSpecialtiesQuery,
  useCreateTrainerMutation,
  useUpdateTrainerMutation,
} from "../services";
import type { TrainerListItem } from "../types";

const PROFILE_IMAGE_MAX_BYTES = 3 * 1024 * 1024;

const schema = yup.object({
  firstName: yup.string().trim().required("First name is required"),
  lastName: yup.string().trim().required("Last name is required"),
  email: yup
    .string()
    .trim()
    .email("Enter a valid email address")
    .required("Email is required"),
  phoneNumber: yup
    .string()
    .trim()
    .required("Phone number is required")
    .matches(/^\+?[\d\s()-]{7,20}$/, "Enter a valid phone number"),
  specialtyIds: yup.array().of(yup.string().required()).required(),
  locationIds: yup
    .array()
    .of(yup.string().required())
    .min(1, "Select at least one location")
    .required(),
  bio: yup.string().defined(),
  profileImage: yup.string().defined(),
});

type Values = yup.InferType<typeof schema>;

export function TrainerFormDialog({
  open,
  onOpenChange,
  trainer,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Present when editing; absent when adding. */
  trainer?: TrainerListItem | null;
}) {
  const { showSuccess, showError } = useToast();
  const locations = useLocationsQuery();
  const specialties = useActiveTrainerSpecialtiesQuery();
  const create = useCreateTrainerMutation();
  const update = useUpdateTrainerMutation();
  const { upload, isUploading } = useUpload();
  const fileInput = useRef<HTMLInputElement>(null);
  const isEdit = Boolean(trainer);

  const specialtyOptions = useMemo(
    () =>
      [...(specialties.data ?? [])]
        .sort((a, b) => a.displayOrder - b.displayOrder)
        .map((s) => ({ value: s.id, label: s.name })),
    [specialties.data],
  );

  const initialValues = useMemo((): Values => {
    const names = trainer ? trainerSpecialtyTags(trainer) : [];
    return {
      firstName: trainer?.firstName ?? "",
      lastName: trainer?.lastName ?? "",
      email: trainer?.email ?? "",
      phoneNumber: trainer?.phoneNumber ?? "",
      // The list returns specialty names; the form and API use ids.
      specialtyIds: specialtyOptions
        .filter((option) => names.includes(option.label))
        .map((option) => option.value),
      locationIds: trainer?.trainerLocations?.map((l) => l.id) ?? [],
      bio: trainer?.bio ?? "",
      profileImage: trainer?.profileImage ?? "",
    };
  }, [trainer, specialtyOptions]);

  const form = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: initialValues,
  });

  // Reset on open, and once specialties arrive, without discarding typed edits.
  useEffect(() => {
    if (open) form.reset(initialValues, { keepDirtyValues: true });
  }, [open, initialValues, form]);
  useEffect(() => {
    if (!open) form.reset();
  }, [open, form]);

  const onImageChange = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showError("Invalid file", "Please choose an image file.");
      return;
    }
    if (file.size > PROFILE_IMAGE_MAX_BYTES) {
      showError("File too large", "Image must be 3 MB or smaller.");
      return;
    }
    try {
      const url = await upload(file, "trainers/profile");
      form.setValue("profileImage", url, { shouldDirty: true });
    } catch (error) {
      showError("Upload failed", getApiErrorMessage(error, "Could not upload image."));
    }
  };

  const onSubmit = async (values: Values) => {
    try {
      if (!trainer) {
        await create.mutateAsync({
          email: values.email.trim(),
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          phoneNumber: values.phoneNumber.trim(),
          specialties: values.specialtyIds,
          bio: values.bio.trim(),
          locationIds: values.locationIds,
          profileImage: values.profileImage || undefined,
        });
        showSuccess("Trainer added", "Trainer has been added successfully.");
      } else {
        const dirty = form.formState.dirtyFields;
        const before = trainer.trainerLocations?.map((l) => l.id) ?? [];
        await update.mutateAsync({
          id: trainer.id,
          details: {
            firstName: values.firstName.trim(),
            lastName: values.lastName.trim(),
            phoneNumber: values.phoneNumber.trim(),
            bio: values.bio.trim(),
            ...(dirty.specialtyIds ? { specialties: values.specialtyIds } : {}),
            ...(dirty.profileImage ? { profileImage: values.profileImage } : {}),
          },
          addLocationIds: values.locationIds.filter((id) => !before.includes(id)),
          removeLocationIds: before.filter(
            (id) => !values.locationIds.includes(id),
          ),
        });
        showSuccess("Trainer updated", "Changes saved.");
      }
      onOpenChange(false);
    } catch (error) {
      showError(
        isEdit ? "Could not update trainer" : "Could not add trainer",
        getApiErrorMessage(error, "Something went wrong. Please try again."),
      );
    }
  };

  const image = form.watch("profileImage");
  const isSaving = create.isPending || update.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Trainer" : "Add Trainer"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Update the trainer's profile." : "Create a new trainer profile."}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid items-start gap-4 sm:grid-cols-2">
              {(
                [
                  ["firstName", "First Name", "text"],
                  ["lastName", "Last Name", "text"],
                  ["email", "Email", "email"],
                  ["phoneNumber", "Phone", "tel"],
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
                        <Input
                          type={type}
                          readOnly={isEdit && name === "email"}
                          disabled={isEdit && name === "email"}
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
              name="specialtyIds"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Specializations (optional)</FormLabel>
                  <MultiSelect
                    options={specialtyOptions}
                    value={field.value}
                    onValueChange={field.onChange}
                    placeholder={
                      specialties.isError
                        ? "Could not load specialties"
                        : "Select specialties"
                    }
                    emptyMessage="No specialties available"
                    loading={specialties.isLoading}
                    disabled={specialties.isError}
                    multipleSelectedText="specialties selected"
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="locationIds"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Locations</FormLabel>
                  <MultiSelect
                    options={(locations.data ?? []).map((location) => ({
                      value: location.id,
                      label: location.locationName,
                    }))}
                    value={field.value}
                    onValueChange={field.onChange}
                    placeholder="Select locations"
                    emptyMessage="No locations"
                    loading={locations.isLoading}
                    multipleSelectedText="locations selected"
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="bio"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Bio</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="space-y-2">
              <p className="text-sm font-medium">Profile photo (optional)</p>
              <div className="flex flex-wrap items-center gap-3">
                {image ? (
                  <img src={image} alt="" className="size-10 rounded-full object-cover" />
                ) : null}
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/*"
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
                  disabled={isSaving}
                  onClick={() => fileInput.current?.click()}
                >
                  Choose image
                </Button>
                <span className="text-muted-foreground text-xs">
                  PNG, JPG, or WebP · max 3 MB
                </span>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button type="submit" loading={isSaving} disabled={isUploading}>
                {isEdit ? "Save changes" : "Add Trainer"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

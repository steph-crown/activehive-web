import { useState } from "react";
import { QueryError } from "@/components/molecules/query-error";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardLayout } from "@/features/dashboard/components/dashboard-layout";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import type { GymOwnerProfile, GymOwnerProfilePatchPayload } from "../types";
import {
  useGymProfileQuery,
  usePatchGymProfileMutation,
} from "../services";

type GymProfileForm = {
  gymName: string;
  businessRegistrationNumber: string;
  description: string;
  gymEmail: string;
  gymPhone: string;
  website: string;
  instagram: string;
  facebook: string;
  twitterX: string;
  logoUrl: string;
};

function profileToForm(profile: GymOwnerProfile): GymProfileForm {
  return {
    gymName: profile.gymName ?? "",
    businessRegistrationNumber: profile.businessRegistrationNumber ?? "",
    description: profile.description ?? "",
    gymEmail: profile.gymEmail ?? "",
    gymPhone: profile.gymPhone ?? "",
    website: profile.website ?? "",
    instagram: profile.instagram ?? "",
    facebook: profile.facebook ?? "",
    twitterX: profile.twitterX ?? "",
    logoUrl: profile.logoUrl ?? "",
  };
}

const EDITABLE_FIELDS = [
  "description",
  "gymEmail",
  "gymPhone",
  "website",
  "instagram",
  "facebook",
  "twitterX",
] as const;
type EditableField = (typeof EDITABLE_FIELDS)[number];

const isWebAddress = (value: string) =>
  !value || /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(value);

type FieldProps = {
  label: string;
  required?: boolean;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: "text" | "email" | "url" | "number";
  textarea?: boolean;
  disabled?: boolean;
};

function ProfileField({
  label,
  required,
  value,
  onChange,
  placeholder,
  type = "text",
  textarea = false,
  disabled = false,
}: Readonly<FieldProps>) {
  return (
    <div className="grid gap-2">
      <label className="text-sm font-medium text-[#3C3C3C]">
        {label}
        {required ? <span className="text-destructive"> *</span> : null}
      </label>
      {textarea ? (
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          className="border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 min-h-32 w-full rounded-md border bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50"
        />
      ) : (
        <Input
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          disabled={disabled}
        />
      )}
    </div>
  );
}

export function GymProfilePage() {
  const { data: profile, isLoading, isError, error, refetch } =
    useGymProfileQuery();
  const patchMutation = usePatchGymProfileMutation();
  const { showSuccess, showError } = useToast();
  // Only what has been typed; everything else follows the latest server data.
  const [edits, setEdits] = useState<Partial<Record<EditableField, string>>>({});

  const formData = profile ? { ...profileToForm(profile), ...edits } : null;
  const changed = EDITABLE_FIELDS.filter(
    (field) => edits[field] !== undefined && edits[field] !== (profile?.[field] ?? ""),
  );

  const updateField = (field: EditableField, value: string) => {
    setEdits((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = () => {
    const payload: GymOwnerProfilePatchPayload = Object.fromEntries(
      changed.map((field) => [field, (edits[field] ?? "").trim()]),
    );
    if (payload.gymEmail !== undefined) {
      if (!payload.gymEmail) {
        showError("Check the email", "The gym email can't be empty.");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.gymEmail)) {
        showError("Check the email", "Enter a valid email address.");
        return;
      }
    }
    if (payload.website !== undefined && !isWebAddress(payload.website)) {
      showError("Check the website", "Enter a web address such as yourgym.com.");
      return;
    }
    patchMutation.mutate(payload, {
      onSuccess: () => {
        setEdits({});
        showSuccess("Profile updated", "Your gym profile was saved.");
      },
      onError: (err) => {
        showError(
          "Could not save",
          getApiErrorMessage(err, "Something went wrong while saving."),
        );
      },
    });
  };

  const loading = isLoading;
  const saving = patchMutation.isPending;
  const canEdit = formData !== null && !loading && !isError;
  const canSave = canEdit && !saving && changed.length > 0;

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="px-4 lg:px-6">
          <div>
            <h1 className="text-3xl font-medium">Gym Profile</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Access and manage all gym information and branding in one place.
            </p>
          </div>
        </div>

        <div className="px-4 lg:px-6">
          {loading ? (
            <Card className="gap-6 border-[#F4F4F4] bg-white p-6 shadow-none">
              <div className="grid gap-4">
                <Skeleton className="h-8 w-48" />
                <Skeleton className="h-64 w-full" />
              </div>
            </Card>
          ) : isError ? (
            <QueryError
              title="Could not load gym profile"
              error={error}
              onRetry={() => void refetch()}
            />
          ) : (
            <Card className="gap-6 border-[#F4F4F4] bg-white p-6 shadow-none">
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
                <div className="grid gap-6">
                  <div className="grid gap-4">
                    <h2 className="text-lg font-semibold">Basic Information</h2>
                    <p className="text-muted-foreground text-sm">
                      The gym name, registration number and logo were verified
                      when your application was approved, so they can't be
                      changed here. Contact support if they need to change.
                    </p>
                    <Card className="gap-4 border-[#F4F4F4] p-5 shadow-none">
                      <ProfileField
                        label="Gym Name"
                        required
                        value={formData?.gymName ?? ""}
                        onChange={() => undefined}
                        placeholder="Enter gym name"
                        disabled
                      />
                      <ProfileField
                        label="Business Registration #"
                        value={formData?.businessRegistrationNumber ?? ""}
                        onChange={() => undefined}
                        placeholder="Enter registration number"
                        disabled
                      />
                      <ProfileField
                        label="Description"
                        value={formData?.description ?? ""}
                        onChange={(value) => updateField("description", value)}
                        placeholder="Enter gym description"
                        textarea
                        disabled={!canEdit || saving}
                      />
                    </Card>
                  </div>

                  <div className="grid gap-4">
                    <h2 className="text-lg font-semibold">Contact & Social</h2>
                    <Card className="gap-4 border-[#F4F4F4] p-5 shadow-none">
                      <ProfileField
                        label="Gym Email"
                        value={formData?.gymEmail ?? ""}
                        onChange={(value) => updateField("gymEmail", value)}
                        placeholder="Enter gym email"
                        type="email"
                        disabled={!canEdit || saving}
                      />
                      <ProfileField
                        label="Gym Phone"
                        value={formData?.gymPhone ?? ""}
                        onChange={(value) => updateField("gymPhone", value)}
                        placeholder="Enter gym phone"
                        disabled={!canEdit || saving}
                      />
                      <ProfileField
                        label="Website"
                        value={formData?.website ?? ""}
                        onChange={(value) => updateField("website", value)}
                        placeholder="Enter website URL"
                        type="text"
                        disabled={!canEdit || saving}
                      />
                      <ProfileField
                        label="Instagram"
                        value={formData?.instagram ?? ""}
                        onChange={(value) => updateField("instagram", value)}
                        placeholder="Enter Instagram handle"
                        disabled={!canEdit || saving}
                      />
                      <ProfileField
                        label="Facebook"
                        value={formData?.facebook ?? ""}
                        onChange={(value) => updateField("facebook", value)}
                        placeholder="Enter Facebook profile"
                        disabled={!canEdit || saving}
                      />
                      <ProfileField
                        label="Twitter / X"
                        value={formData?.twitterX ?? ""}
                        onChange={(value) => updateField("twitterX", value)}
                        placeholder="Enter X handle"
                        disabled={!canEdit || saving}
                      />
                    </Card>
                  </div>
                </div>

                <div className="grid h-fit gap-4">
                  <h2 className="text-lg font-semibold">Branding</h2>
                  <Card className="gap-5 border-[#F4F4F4] p-5 shadow-none">
                    <div className="grid gap-3">
                      <label className="text-sm font-medium text-[#3C3C3C]">
                        Gym Logo
                      </label>
                      <div className="flex items-center gap-4">
                        <Avatar className="size-20 border border-[#F4F4F4]">
                          {formData?.logoUrl ? (
                            <AvatarImage
                              src={formData.logoUrl}
                              alt="Gym logo"
                            />
                          ) : null}
                          <AvatarFallback>GYM</AvatarFallback>
                        </Avatar>
                      </div>
                    </div>
                  </Card>
                </div>
              </div>

              <Separator />

              <div className="flex justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEdits({})}
                  disabled={saving || changed.length === 0}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleSave}
                  loading={saving}
                  disabled={!canSave}
                >
                  Save changes
                </Button>
              </div>
            </Card>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

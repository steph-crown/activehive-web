import * as React from "react";
import { QueryError } from "@/components/molecules/query-error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardLayout } from "@/features/dashboard/components/dashboard-layout";
import { formatDisplayDate, formatDisplayDateTime } from "@/lib/display-datetime";
import { useProfileQuery } from "../services";
import { ChangePasswordDialog } from "./change-password-dialog";
import { UpdateProfileDialog } from "./update-profile-dialog";

const ROLE_LABELS: Record<string, string> = {
  gym_owner: "Gym owner",
  staff: "Staff",
};

export function ProfilePage() {
  const { data: profile, isLoading, error, refetch } = useProfileQuery();
  const [isUpdateOpen, setIsUpdateOpen] = React.useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = React.useState(false);

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "N/A";
    return formatDisplayDate(dateString);
  };

  const formatDateTime = (dateString: string | null) => {
    if (!dateString) return "N/A";
    return formatDisplayDateTime(dateString);
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex flex-col gap-4 px-4 py-4 md:gap-6 md:px-6 md:py-6">
          <Skeleton className="h-10 w-32" />
          <Skeleton className="h-4 w-72" />
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <Skeleton className="h-5 w-44" />
                <Skeleton className="h-4 w-64 mt-2" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3 mt-3" />
                <Skeleton className="h-4 w-3/4 mt-3" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <Skeleton className="h-5 w-56" />
                <Skeleton className="h-4 w-44 mt-2" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-1/2 mt-3" />
                <Skeleton className="h-4 w-3/5 mt-3" />
              </CardContent>
            </Card>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (!profile) {
    return (
      <DashboardLayout>
        <div className="px-4 py-10 lg:px-6">
          <QueryError
            title="We couldn't load your profile"
            error={error}
            onRetry={() => void refetch()}
          />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="px-4 lg:px-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-medium">Profile</h1>
              <p className="text-muted-foreground mt-1 text-sm">
                Manage your account information and settings
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setIsChangePasswordOpen(true)}
              >
                Change Password
              </Button>
              <Button onClick={() => setIsUpdateOpen(true)}>
                Update Profile
              </Button>
            </div>
          </div>
        </div>

        <div className="px-4 lg:px-6 space-y-6">
          {/* Profile Overview */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Profile Overview</CardTitle>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={profile.isEmailVerified ? "default" : "secondary"}
                  >
                    {profile.isEmailVerified ? "Verified" : "Unverified"}
                  </Badge>
                  <Badge variant="outline" className="capitalize">
                    {profile.status}
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid items-start grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Name</p>
                  <p className="font-medium">
                    {profile.firstName} {profile.lastName}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Email</p>
                  <p className="font-medium">{profile.email}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Phone</p>
                  <p className="font-medium">{profile.phoneNumber || "N/A"}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Date of Birth</p>
                  <p className="font-medium">
                    {formatDate(profile.dateOfBirth)}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Role</p>
                  <p className="font-medium">
                    {ROLE_LABELS[profile.role] ?? profile.role}
                  </p>
                </div>
              </div>
              {profile.bio && (
                <div>
                  <p className="text-sm text-muted-foreground">Bio</p>
                  <p className="font-medium">{profile.bio}</p>
                </div>
              )}
              {profile.profileImage && (
                <div>
                  <p className="text-sm text-muted-foreground">Profile Image</p>
                  <img
                    src={profile.profileImage}
                    alt="Profile"
                    className="mt-2 rounded-lg max-w-xs"
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Address Information */}
          {profile.address && (
            <Card>
              <CardHeader>
                <CardTitle>Address</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid items-start grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Street</p>
                    <p className="font-medium">{profile.address.street}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">City</p>
                    <p className="font-medium">{profile.address.city}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">State</p>
                    <p className="font-medium">{profile.address.state}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Zip Code</p>
                    <p className="font-medium">{profile.address.zipCode}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Country</p>
                    <p className="font-medium">{profile.address.country}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Timestamps */}
          <Card>
            <CardHeader>
              <CardTitle>Timestamps</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div>
                <p className="text-sm text-muted-foreground">Created At</p>
                <p className="font-medium">
                  {formatDateTime(profile.createdAt)}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Updated At</p>
                <p className="font-medium">
                  {formatDateTime(profile.updatedAt)}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <UpdateProfileDialog
        profile={profile}
        open={isUpdateOpen}
        onOpenChange={setIsUpdateOpen}
      />
      <ChangePasswordDialog
        open={isChangePasswordOpen}
        onOpenChange={setIsChangePasswordOpen}
      />
    </DashboardLayout>
  );
}

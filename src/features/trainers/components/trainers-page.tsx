import { useEffectiveLocationFilter } from "@/hooks/use-selected-location";
import { TableFilterBar } from "@/components/molecules/table-filter-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardLayout } from "@/features/dashboard/components/dashboard-layout";
import { useLocationsQuery } from "@/features/locations/services";
import { QueryError } from "@/components/molecules/query-error";
import {
  trainerDisplayName,
  trainerInitials,
  trainerSpecialtyTags,
  trainerStatusVariant,
} from "../lib/trainer-display";
import {
  useResendTrainerInvitationMutation,
  useSetTrainerSuspendedMutation,
  useTrainersQuery,
} from "../services";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useAccess } from "@/features/access/hooks/use-access";
import { PERMISSIONS } from "@/features/access/lib/permissions";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import type { TrainerListItem } from "../types";
import { TrainerFormDialog } from "./trainer-form-dialog";
import { IconPlus } from "@tabler/icons-react";
import * as React from "react";

function TrainersGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="rounded-md border border-[#F4F4F4] bg-white p-5 shadow-none"
        >
          <div className="mb-3 flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-36 max-w-full" />
                <Skeleton className="h-3 w-48 max-w-full" />
              </div>
            </div>
            <Skeleton className="h-5 w-16 shrink-0 rounded-full" />
          </div>
          <div className="mb-3 flex flex-wrap gap-1">
            <Skeleton className="h-5 w-16 rounded" />
            <Skeleton className="h-5 w-24 rounded" />
            <Skeleton className="h-5 w-14 rounded" />
          </div>
          <Skeleton className="h-4 w-32" />
        </div>
      ))}
    </div>
  );
}

export function TrainersPage() {
  const { showSuccess, showError } = useToast();
  const resendInvitation = useResendTrainerInvitationMutation();
  const setSuspended = useSetTrainerSuspendedMutation();
  const { can } = useAccess();
  const canEdit = can(PERMISSIONS.trainersEdit);
  const canSuspend = can(PERMISSIONS.trainersSuspend);
  const [includeSuspended, setIncludeSuspended] = React.useState(false);
  const handleSuspendToggle = async (trainer: TrainerListItem) => {
    const suspend = !trainer.isSuspended;
    try {
      await setSuspended.mutateAsync({ id: trainer.id, suspended: suspend });
      showSuccess(
        suspend ? "Trainer suspended" : "Trainer activated",
        `${trainerDisplayName(trainer)} was ${suspend ? "suspended" : "activated"}.`,
      );
      // The list changes under the dialog; close it rather than show stale state.
      setIsViewOpen(false);
    } catch (error) {
      showError(
        suspend ? "Couldn't suspend trainer" : "Couldn't activate trainer",
        getApiErrorMessage(error, "Please try again."),
      );
    }
  };
  const handleResendInvitation = async (trainer: TrainerListItem) => {
    try {
      const result = await resendInvitation.mutateAsync(trainer.id);
      if (result.emailSent) {
        showSuccess("Invitation sent", result.message);
      } else {
        showError("Invitation not sent", result.message);
      }
    } catch (error) {
      showError(
        "Couldn't resend invitation",
        getApiErrorMessage(error, "Please try again."),
      );
    }
  };
  const { data: locations, isLoading: locationsLoading } = useLocationsQuery();
  const [searchQuery, setSearchQuery] = React.useState("");
  const [localLocationFilter, setLocationFilter] = React.useState("all");
  const locationFilter = useEffectiveLocationFilter(localLocationFilter);
  const [selectedTrainer, setSelectedTrainer] =
    React.useState<TrainerListItem | null>(null);
  const [isViewOpen, setIsViewOpen] = React.useState(false);
  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [editingTrainer, setEditingTrainer] =
    React.useState<TrainerListItem | null>(null);

  const listParams = {
    ...(locationFilter === "all" ? {} : { locationId: locationFilter }),
    ...(includeSuspended ? { includeSuspended: true } : {}),
  };
  const {
    data: trainers = [],
    isLoading: trainersLoading,
    error: trainersError,
    refetch,
  } = useTrainersQuery(listParams);

  const filteredTrainers = React.useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();
    return trainers.filter((trainer) => {
      if (normalizedSearch.length === 0) return true;
      const tags = trainerSpecialtyTags(trainer).join(" ");
      const haystack =
        `${trainerDisplayName(trainer)} ${trainer.email} ${tags}`.toLowerCase();
      return haystack.includes(normalizedSearch);
    });
  }, [searchQuery, trainers]);

  const openForm = (trainer: TrainerListItem | null) => {
    setEditingTrainer(trainer);
    setIsViewOpen(false);
    setIsFormOpen(true);
  };

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="flex items-center justify-between px-4 lg:px-6">
          <div>
            <h1 className="text-3xl font-medium">All Trainers</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Manage trainer profiles and assignments.
            </p>
          </div>
          <Button onClick={() => openForm(null)}>
            <IconPlus className="h-4 w-4" />
            Add Trainer
          </Button>
        </div>

        <div className="px-4 lg:px-6">
          <TableFilterBar
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search trainers..."
            locationValue={locationFilter}
            onLocationChange={setLocationFilter}
            locations={(locations ?? []).map((location) => ({
              value: location.id,
              label: location.locationName,
            }))}
            locationDisabled={locationsLoading}
          />

          <div className="mb-4 flex items-center gap-2">
            <Checkbox
              id="include-suspended"
              checked={includeSuspended}
              onCheckedChange={(v) => setIncludeSuspended(v === true)}
            />
            <Label htmlFor="include-suspended" className="font-normal">
              Show suspended trainers
            </Label>
          </div>

          {trainersLoading ? (
            <TrainersGridSkeleton />
          ) : trainersError ? (
            <QueryError
              title="We couldn't load trainers"
              error={trainersError}
              onRetry={() => void refetch()}
            />
          ) : filteredTrainers.length === 0 ? (
            <div className="text-muted-foreground text-sm">
              No trainers found.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredTrainers.map((trainer) => {
                const tags = trainerSpecialtyTags(trainer);
                const locationNames =
                  trainer.trainerLocations?.map((l) => l.locationName) ?? [];
                return (
                  <button
                    key={trainer.id}
                    type="button"
                    className="cursor-pointer rounded-md border border-input/70 bg-white p-5 text-left shadow-none transition hover:border-primary hover:shadow-sm"
                    onClick={() => {
                      setSelectedTrainer(trainer);
                      setIsViewOpen(true);
                    }}
                  >
                    <div className="mb-3 flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        {trainer.profileImage ? (
                          <img
                            src={trainer.profileImage}
                            alt=""
                            className="h-10 w-10 shrink-0 rounded-full object-cover"
                          />
                        ) : (
                          <div className="bg-primary/10 text-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
                            {trainerInitials(trainer)}
                          </div>
                        )}
                        <div>
                          <h3 className="text-base font-semibold">
                            {trainerDisplayName(trainer)}
                          </h3>
                          <p className="text-muted-foreground text-xs">
                            {trainer.email}
                          </p>
                        </div>
                      </div>
                      <Badge
                        variant={
                          trainer.isSuspended
                            ? "destructive"
                            : trainerStatusVariant(trainer.status)
                        }
                      >
                        {trainer.isSuspended ? "suspended" : trainer.status}
                      </Badge>
                    </div>

                    <div className="mb-3 flex flex-wrap gap-1">
                      {tags.length === 0 ? (
                        <span className="text-muted-foreground text-xs">
                          No specialties listed
                        </span>
                      ) : (
                        tags.map((specialization) => (
                          <span
                            key={`${trainer.id}-${specialization}`}
                            className="bg-muted rounded px-2 py-0.5 text-xs"
                          >
                            {specialization}
                          </span>
                        ))
                      )}
                    </div>

                    <div className="text-muted-foreground text-sm">
                      {locationNames.length === 0
                        ? "No locations"
                        : locationNames.length === 1
                          ? locationNames[0]
                          : `${locationNames.length} locations`}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <TrainerFormDialog
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        trainer={editingTrainer}
      />

      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedTrainer
                ? trainerDisplayName(selectedTrainer)
                : "Trainer Profile"}
            </DialogTitle>
            <DialogDescription>
              Trainer details and specialization info.
            </DialogDescription>
          </DialogHeader>
          {selectedTrainer ? (
            <div className="space-y-4">
              <div>
                <p className="text-muted-foreground text-xs">Email</p>
                <p className="text-sm">{selectedTrainer.email}</p>
              </div>
              {selectedTrainer.phoneNumber ? (
                <div>
                  <p className="text-muted-foreground text-xs">Phone</p>
                  <p className="text-sm">{selectedTrainer.phoneNumber}</p>
                </div>
              ) : null}
              <div>
                <p className="text-muted-foreground text-xs">Status</p>
                <Badge
                  className="mt-1"
                  variant={
                    selectedTrainer.isSuspended
                      ? "destructive"
                      : trainerStatusVariant(selectedTrainer.status)
                  }
                >
                  {selectedTrainer.isSuspended
                    ? "suspended"
                    : selectedTrainer.status}
                </Badge>
              </div>
              {selectedTrainer.bio?.trim() ? (
                <div>
                  <p className="text-muted-foreground text-xs">Bio</p>
                  <p className="text-sm">{selectedTrainer.bio.trim()}</p>
                </div>
              ) : null}
              <div>
                <p className="text-muted-foreground mb-2 text-xs">
                  Specializations
                </p>
                <div className="flex flex-wrap gap-1">
                  {trainerSpecialtyTags(selectedTrainer).length === 0 ? (
                    <span className="text-muted-foreground text-xs">—</span>
                  ) : (
                    trainerSpecialtyTags(selectedTrainer).map((item) => (
                      <span
                        key={`${selectedTrainer.id}-${item}`}
                        className="bg-muted rounded px-2 py-0.5 text-xs"
                      >
                        {item}
                      </span>
                    ))
                  )}
                </div>
              </div>
              {(selectedTrainer.trainerLocations?.length ?? 0) > 0 ? (
                <div>
                  <p className="text-muted-foreground mb-2 text-xs">
                    Locations
                  </p>
                  <ul className="text-sm list-disc pl-4">
                    {selectedTrainer.trainerLocations!.map((loc) => (
                      <li key={loc.id}>{loc.locationName}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsViewOpen(false)}
            >
              Close
            </Button>
            {selectedTrainer?.status.toLowerCase() === "pending" ? (
              <Button
                type="button"
                variant="outline"
                loading={resendInvitation.isPending}
                onClick={() => void handleResendInvitation(selectedTrainer)}
              >
                Resend invitation
              </Button>
            ) : null}
            {canSuspend && selectedTrainer ? (
              <Button
                type="button"
                variant="outline"
                loading={setSuspended.isPending}
                onClick={() => void handleSuspendToggle(selectedTrainer)}
              >
                {selectedTrainer.isSuspended ? "Activate" : "Suspend"}
              </Button>
            ) : null}
            {canEdit ? (
              <Button type="button" onClick={() => openForm(selectedTrainer)}>
                Edit trainer
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}

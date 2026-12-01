import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/store/auth.store";
import { gymProfileApi, locationsApi } from "./api";
import type {
  GymLocation,
  GymOwnerProfile,
  GymOwnerProfilePatchPayload,
  LocationDetailsResponse,
  CreateLocationPayload,
  UpdateLocationPayload,
  Facility,
  LocationOperatingHoursDay,
  PutLocationOperatingHoursPayload,
} from "../types";

export const gymProfileQueryKeys = {
  detail: () => ["gym-owner", "gym-profile"] as const,
};

export const useGymProfileQuery = () =>
  useQuery<GymOwnerProfile>({
    queryKey: gymProfileQueryKeys.detail(),
    queryFn: () => gymProfileApi.get(),
  });

export const usePatchGymProfileMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: GymOwnerProfilePatchPayload) =>
      gymProfileApi.patch(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(gymProfileQueryKeys.detail(), data);
    },
  });
};

export const locationsQueryKeys = {
  all: ["locations"] as const,
  list: () => [...locationsQueryKeys.all, "list"] as const,
  detail: (id: string) => [...locationsQueryKeys.all, "detail", id] as const,
  facilities: (locationId: string) =>
    [...locationsQueryKeys.all, "facilities", locationId] as const,
  coverImage: (locationId: string) =>
    [...locationsQueryKeys.all, "cover-image", locationId] as const,
  operatingHours: (locationId: string) =>
    [...locationsQueryKeys.all, "operating-hours", locationId] as const,
};

/** The API only lets gym owners list locations, so staff never request them. */
export const useLocationsQuery = (options?: { enabled?: boolean }) => {
  const isOwner = useAuthStore((state) => state.user?.role === "gym_owner");
  return useQuery<GymLocation[]>({
    queryKey: locationsQueryKeys.list(),
    queryFn: () => locationsApi.getLocations(),
    enabled: isOwner && (options?.enabled ?? true),
  });
};

export const useLocationQuery = (id: string) =>
  useQuery<LocationDetailsResponse>({
    queryKey: locationsQueryKeys.detail(id),
    queryFn: () => locationsApi.getLocationById(id),
    enabled: !!id,
  });

export const useOperatingHoursQuery = (locationId: string | undefined) =>
  useQuery<LocationOperatingHoursDay[]>({
    queryKey: locationsQueryKeys.operatingHours(locationId ?? ""),
    queryFn: () => locationsApi.getOperatingHours(locationId!),
    enabled: Boolean(locationId),
  });

export const usePutOperatingHoursMutation = (locationId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: PutLocationOperatingHoursPayload) =>
      locationsApi.putOperatingHours(locationId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: locationsQueryKeys.operatingHours(locationId),
      });
    },
  });
};

export const useCreateLocationMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateLocationPayload) =>
      locationsApi.createLocation(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: locationsQueryKeys.all,
      });
    },
  });
};

export const useFacilitiesQuery = (locationId: string) =>
  useQuery<Facility[]>({
    queryKey: locationsQueryKeys.facilities(locationId),
    queryFn: () => locationsApi.getFacilities(locationId),
    enabled: !!locationId,
  });

export const useCreateFacilityMutation = (locationId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: FormData) =>
      locationsApi.createFacility(locationId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: locationsQueryKeys.facilities(locationId),
      });
    },
  });
};

export const useUpdateFacilityMutation = (locationId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      facilityId,
      payload,
    }: {
      facilityId: string;
      payload: FormData;
    }) => locationsApi.updateFacility(facilityId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: locationsQueryKeys.facilities(locationId),
      });
    },
  });
};

export const useDeleteFacilityMutation = (locationId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (facilityId: string) =>
      locationsApi.deleteFacility(facilityId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: locationsQueryKeys.facilities(locationId),
      });
    },
  });
};

export const useUploadLocationImageMutation = (locationId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (image: File) =>
      locationsApi.uploadLocationImage(locationId, image),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: locationsQueryKeys.detail(locationId),
      });
    },
  });
};

export const useDeleteLocationImageMutation = (locationId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (imageIndex: string) =>
      locationsApi.deleteLocationImage(locationId, imageIndex),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: locationsQueryKeys.detail(locationId),
      });
    },
  });
};

export const useUploadCoverImageMutation = (locationId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (image: File) =>
      locationsApi.uploadCoverImage(locationId, image),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: locationsQueryKeys.detail(locationId),
      });
      queryClient.invalidateQueries({
        queryKey: locationsQueryKeys.list(),
      });
    },
  });
};

export const useRemoveCoverImageMutation = (locationId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => locationsApi.removeCoverImage(locationId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: locationsQueryKeys.detail(locationId),
      });
      queryClient.invalidateQueries({
        queryKey: locationsQueryKeys.list(),
      });
    },
  });
};

export const useUpdateLocationMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateLocationPayload }) =>
      locationsApi.updateLocation(id, payload),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: locationsQueryKeys.all }),
  });
};

export const useSetLocationActiveMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      locationsApi.setLocationActive(id, active),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: locationsQueryKeys.all }),
  });
};

export const useDeleteLocationMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => locationsApi.deleteLocation(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: locationsQueryKeys.all }),
  });
};

export const useDeleteLocationImageByUrlMutation = (locationId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (url: string) =>
      locationsApi.deleteLocationImageByUrl(locationId, url),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: locationsQueryKeys.detail(locationId),
      });
      queryClient.invalidateQueries({ queryKey: locationsQueryKeys.list() });
    },
  });
};

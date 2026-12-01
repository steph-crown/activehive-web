import { apiClient } from "@/lib/api-client";
import type {
  AssignTrainerToMemberPayload,
  ReassignTrainerPayload,
  CreateTrainerPayload,
  ResendInvitationResult,
  TrainerAssignment,
  TrainerAssignmentsListParams,
  TrainerListItem,
  TrainersListParams,
  TrainerSpecialty,
  UpdateTrainerPayload,
} from "../types";

const trainersPath = "/api/trainers";
const specialtiesActivePath = "/api/admin/specialties/active";

export const trainerSpecialtiesApi = {
  getActive: (): Promise<TrainerSpecialty[]> =>
    apiClient.get<TrainerSpecialty[]>(specialtiesActivePath),
};

export const trainersApi = {
  list: (params: TrainersListParams = {}): Promise<TrainerListItem[]> => {
    const query: Record<string, string> = {};
    if (params.locationId) query.locationId = params.locationId;
    if (params.includeSuspended) query.includeSuspended = "true";
    return apiClient.get<TrainerListItem[]>(trainersPath, { params: query });
  },

  create: (payload: CreateTrainerPayload): Promise<unknown> => {
    const body: Record<string, unknown> = {
      email: payload.email,
      firstName: payload.firstName,
      lastName: payload.lastName,
      phoneNumber: payload.phoneNumber,
      specialties: payload.specialties,
      bio: payload.bio,
      locationIds: payload.locationIds,
    };
    if (payload.profileImage?.trim()) {
      body.profileImage = payload.profileImage.trim();
    }
    return apiClient.post<unknown>(trainersPath, body);
  },

  update: (id: string, payload: UpdateTrainerPayload): Promise<unknown> =>
    apiClient.put<unknown>(`${trainersPath}/${id}`, payload),

  suspend: (id: string): Promise<unknown> =>
    apiClient.patch<unknown>(`${trainersPath}/${id}/suspend`, {}),

  activate: (id: string): Promise<unknown> =>
    apiClient.patch<unknown>(`${trainersPath}/${id}/activate`, {}),

  resendInvitation: (id: string): Promise<ResendInvitationResult> =>
    apiClient.post<ResendInvitationResult>(`${trainersPath}/${id}/resend-invitation`),

  addLocations: (id: string, locationIds: string[]): Promise<unknown> =>
    apiClient.post<unknown>(`${trainersPath}/${id}/locations`, { locationIds }),

  removeLocations: (id: string, locationIds: string[]): Promise<unknown> =>
    apiClient.delete<unknown>(`${trainersPath}/${id}/locations`, {
      data: { locationIds },
    }),

  assignTrainer: (payload: AssignTrainerToMemberPayload): Promise<unknown> => {
    const body: Record<string, string> = {
      trainerId: payload.trainerId,
      memberId: payload.memberId,
      locationId: payload.locationId,
    };
    const notes = payload.notes?.trim();
    if (notes) body.notes = notes;
    return apiClient.post<unknown>(`${trainersPath}/assignments`, body);
  },

  unassign: (assignmentId: string): Promise<unknown> =>
    apiClient.delete<unknown>(`${trainersPath}/assignments/${assignmentId}`),

  reassign: (payload: ReassignTrainerPayload): Promise<unknown> =>
    apiClient.post<unknown>(`${trainersPath}/assignments/reassign`, payload),

  listAssignments: (
    params: TrainerAssignmentsListParams = {},
  ): Promise<TrainerAssignment[]> => {
    const query: Record<string, string> = {};
    if (params.locationId) query.locationId = params.locationId;
    if (params.trainerId) query.trainerId = params.trainerId;
    if (params.memberId) query.memberId = params.memberId;
    return apiClient.get<TrainerAssignment[]>(`${trainersPath}/assignments`, {
      params: query,
    });
  },
};

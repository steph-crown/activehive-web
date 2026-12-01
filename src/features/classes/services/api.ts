import { apiClient } from "@/lib/api-client";
import type {
  Class,
  ClassTemplate,
  CreateClassPayload,
  UpdateClassPayload,
  CreateTemplatePayload,
  RestartClassPayload,
  UseTemplatePayload,
  AssignTrainerPayload,
  ReuseClassPayload,
  ClassReport,
  AddClassAttendancePayload,
  CorrectAttendancePayload,
  OwnerBookMemberPayload,
  ClassAttendanceListQuery,
  ScheduleAttendanceQuery,
  ClassRecurrence,
  SeriesChangeResponse,
  SessionChangeResponse,
  SessionRoster,
  UpdateSessionPayload,
} from "../types";

const classesPath = "/api/classes";
const classAttendancePath = "/api/gym-owner/class-attendance";

export const classesApi = {
  getClasses: (locationId?: string): Promise<Class[]> => {
    const params = locationId ? { locationId } : {};
    return apiClient.get<Class[]>(classesPath, { params });
  },
  getClassById: (id: string): Promise<Class> =>
    apiClient.get<Class>(`${classesPath}/${id}`),
  createClass: (payload: CreateClassPayload): Promise<Class> =>
    apiClient.post<Class>(classesPath, payload),
  updateClass: (id: string, payload: UpdateClassPayload): Promise<Class> =>
    apiClient.put<Class>(`${classesPath}/${id}`, payload),
  deleteClass: (id: string): Promise<void> =>
    apiClient.delete<void>(`${classesPath}/${id}`),
  assignTrainer: (
    id: string,
    payload: AssignTrainerPayload
  ): Promise<Class> =>
    apiClient.post<Class>(`${classesPath}/${id}/assign-trainer`, payload),
  /** Returns only the copies made; locations that already have it are skipped. */
  reuseClass: (id: string, payload: ReuseClassPayload): Promise<Class[]> =>
    apiClient.post<Class[]>(`${classesPath}/${id}/reuse`, payload),
  updateSession: (
    classId: string,
    scheduleId: string,
    payload: UpdateSessionPayload,
  ): Promise<SessionChangeResponse> =>
    apiClient.patch<SessionChangeResponse>(
      `${classesPath}/${classId}/schedules/${scheduleId}`,
      payload,
    ),
  cancelSession: (
    classId: string,
    scheduleId: string,
    payload: { reason?: string },
  ): Promise<SessionChangeResponse> =>
    apiClient.post<SessionChangeResponse>(
      `${classesPath}/${classId}/schedules/${scheduleId}/cancel`,
      payload,
    ),
  updateRecurrence: (
    classId: string,
    payload: ClassRecurrence,
  ): Promise<SeriesChangeResponse> =>
    apiClient.patch<SeriesChangeResponse>(
      `${classesPath}/${classId}/recurrence`,
      payload,
    ),
  endRecurrence: (
    classId: string,
    payload: { lastDate?: string; reason?: string },
  ): Promise<SeriesChangeResponse> =>
    apiClient.post<SeriesChangeResponse>(
      `${classesPath}/${classId}/recurrence/end`,
      payload,
    ),
  getClassReport: (id: string): Promise<ClassReport> =>
    apiClient.get<ClassReport>(`${classesPath}/${id}/report`),
  /** Adds one more session to an existing class. */
  restartClass: (payload: RestartClassPayload): Promise<unknown> =>
    apiClient.post<unknown>("/api/class-booking/owner/restart", payload),
  getTemplates: (): Promise<ClassTemplate[]> =>
    apiClient.get<ClassTemplate[]>(`${classesPath}/templates`),
  createTemplate: (payload: CreateTemplatePayload): Promise<ClassTemplate> =>
    apiClient.post<ClassTemplate>(`${classesPath}/templates`, payload),
  useTemplate: (payload: UseTemplatePayload): Promise<Class> =>
    apiClient.post<Class>(`${classesPath}/use-template`, payload),
};

function omitEmptyParams<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(obj).filter(
      ([, v]) => v !== undefined && v !== "" && v !== null,
    ),
  );
}

export const classAttendanceApi = {
  addAttendance: (
    classScheduleId: string,
    { attendanceProof, ...payload }: AddClassAttendancePayload,
  ): Promise<unknown> => {
    const url = `${classAttendancePath}/${classScheduleId}/attendance`;
    if (!attendanceProof) return apiClient.post<unknown>(url, payload);

    const form = new FormData();
    form.append("memberIds", JSON.stringify(payload.memberIds));
    if (payload.notes) form.append("notes", payload.notes);
    if (payload.markRemainingAsNoShow) {
      form.append("markRemainingAsNoShow", "true");
    }
    form.append("attendanceProof", attendanceProof);
    return apiClient.post<unknown>(url, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },

  /** Change a booking between attended, no-show and booked. */
  correctAttendance: (
    classScheduleId: string,
    bookingId: string,
    payload: CorrectAttendancePayload,
  ): Promise<unknown> =>
    apiClient.patch<unknown>(
      `${classAttendancePath}/${classScheduleId}/attendance/${bookingId}`,
      payload,
    ),

  /** Book a member into a session on their behalf. */
  bookMember: (payload: OwnerBookMemberPayload): Promise<{ message?: string }> =>
    apiClient.post<{ message?: string }>(
      "/api/class-booking/owner/book",
      payload,
    ),

  /** Who is booked on a session. */
  getSessionRoster: (
    classScheduleId: string,
  ): Promise<SessionRoster> =>
    apiClient.get<SessionRoster>(
      `/api/class-booking/owner/schedule/${classScheduleId}`,
    ),

  /** Cancel a member's booking; the member is told and the seat goes to the waitlist. */
  cancelBooking: (
    bookingId: string,
    reason?: string,
  ): Promise<{ message: string; waitlistNotified?: boolean }> =>
    apiClient.post(
      `/api/class-booking/owner/bookings/${bookingId}/cancel`,
      reason ? { reason } : {},
    ),

  /** Book a waitlisted member into a free seat. */
  promoteFromWaitlist: (waitlistId: string): Promise<{ message: string }> =>
    apiClient.post(`/api/class-booking/owner/waitlist/${waitlistId}/promote`),

  /** CSV of booked and waitlisted members for one session. */
  exportSessionRoster: (classScheduleId: string): Promise<Blob> =>
    apiClient.getBlob(
      `/api/class-booking/owner/schedule/${classScheduleId}/export`,
    ),

  /** CSV of one session's attendance, with the screen's filters applied. */
  exportAttendance: (
    classScheduleId: string,
    params: { status?: string; hasCheckedIn?: boolean } = {},
  ): Promise<Blob> =>
    apiClient.getBlob(
      `${classAttendancePath}/${classScheduleId}/attendance/export`,
      { params },
    ),

  /** Paginated attendance across classes (optional filters). */
  listAttendance: (params: ClassAttendanceListQuery): Promise<unknown> =>
    apiClient.get<unknown>(classAttendancePath, {
      params: omitEmptyParams(params as Record<string, unknown>),
    }),

  /** Attendance for one class schedule session. */
  getScheduleAttendance: (
    classScheduleId: string,
    params: ScheduleAttendanceQuery,
  ): Promise<unknown> =>
    apiClient.get<unknown>(
      `${classAttendancePath}/${classScheduleId}/attendance`,
      { params: omitEmptyParams(params as Record<string, unknown>) },
    ),
};

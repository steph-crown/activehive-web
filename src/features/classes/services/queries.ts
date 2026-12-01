import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { classAttendanceApi, classesApi } from "./api";
import type {
  Class,
  ClassTemplate,
  CreateClassPayload,
  UpdateClassPayload,
  CreateTemplatePayload,
  UseTemplatePayload,
  RestartClassPayload,
  AssignTrainerPayload,
  ReuseClassPayload,
  AddClassAttendancePayload,
  CorrectAttendancePayload,
  OwnerBookMemberPayload,
  ClassAttendanceListQuery,
  ScheduleAttendanceQuery,
  ClassAttendancePaginated,
  ClassAttendanceTableRow,
  ClassRecurrence,
  UpdateSessionPayload,
} from "../types";

export const classesQueryKeys = {
  all: ["classes"] as const,
  list: (locationId?: string) => [...classesQueryKeys.all, "list", locationId] as const,
  detail: (id: string) => [...classesQueryKeys.all, "detail", id] as const,
  templates: () => [...classesQueryKeys.all, "templates"] as const,
  report: (id: string) => [...classesQueryKeys.all, "report", id] as const,
};

export const classAttendanceQueryKeys = {
  all: ["class-attendance"] as const,
  list: (params: ClassAttendanceListQuery) =>
    [...classAttendanceQueryKeys.all, "list", params] as const,
  schedule: (scheduleId: string, params: ScheduleAttendanceQuery) =>
    [...classAttendanceQueryKeys.all, "schedule", scheduleId, params] as const,
  roster: (scheduleId: string) =>
    [...classAttendanceQueryKeys.all, "roster", scheduleId] as const,
};

function memberNameFromUnknown(m: unknown): string {
  if (m == null) return "—";
  if (typeof m === "string") return m;
  if (typeof m !== "object") return "—";
  const o = m as Record<string, unknown>;
  const first = String(o.firstName ?? "").trim();
  const last = String(o.lastName ?? "").trim();
  const joined = `${first} ${last}`.trim();
  if (joined) return joined;
  const email = o.email;
  if (typeof email === "string" && email.trim()) return email.trim();
  return "—";
}

const asRecord = (value: unknown) =>
  value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : undefined;

/**
 * The list endpoint puts `class`, `schedule` and `location` on every row; the
 * single-session endpoint sends one top-level `schedule` for all of them.
 */
function normalizeAttendanceResponse(
  raw: unknown,
  { classNameFallback = "", perRow = false } = {},
): ClassAttendancePaginated {
  const r = asRecord(raw);
  if (!r) return { rows: [], total: 0, totalPages: 1 };

  const attendance = Array.isArray(r.attendance) ? r.attendance : [];
  const pagination = asRecord(r.pagination);
  const total = Number(pagination?.total ?? attendance.length) || 0;
  const totalPages = Number(pagination?.totalPages ?? 1) || 1;
  const sharedSchedule = perRow ? undefined : asRecord(r.schedule);

  const rows = attendance.map((item, i): ClassAttendanceTableRow => {
    const a = asRecord(item) ?? {};
    const schedule = asRecord(a.schedule) ?? sharedSchedule;
    const classInfo = asRecord(a.class) ?? asRecord(schedule?.class);
    const location = asRecord(a.location) ?? asRecord(schedule?.location);
    return {
      id: String(a.id ?? `row-${i}`),
      className: String(classInfo?.name || classNameFallback || "—"),
      member: memberNameFromUnknown(a.member),
      date: typeof schedule?.date === "string" ? schedule.date : "—",
      time:
        typeof schedule?.startTime === "string" && schedule.startTime
          ? schedule.startTime
          : undefined,
      status: String(a.status ?? "—"),
      location: String(location?.name ?? "—"),
      checkedIn: a.checkedInAt != null ? "Yes" : "No",
    };
  });

  return { rows, total, totalPages };
}

export const useClassAttendanceListQuery = (
  params: ClassAttendanceListQuery,
  options?: { enabled?: boolean },
) =>
  useQuery({
    queryKey: classAttendanceQueryKeys.list(params),
    queryFn: async () => {
      const raw = await classAttendanceApi.listAttendance(params);
      return normalizeAttendanceResponse(raw, { perRow: true });
    },
    enabled: options?.enabled ?? true,
  });

export const useScheduleAttendanceQuery = (
  classScheduleId: string,
  params: ScheduleAttendanceQuery,
  classNameFallback: string,
  options?: { enabled?: boolean },
) =>
  useQuery({
    queryKey: classAttendanceQueryKeys.schedule(classScheduleId, params),
    queryFn: async () => {
      const raw = await classAttendanceApi.getScheduleAttendance(
        classScheduleId,
        params,
      );
      return normalizeAttendanceResponse(raw, { classNameFallback });
    },
    enabled: (options?.enabled ?? true) && Boolean(classScheduleId),
  });

export const useClassesQuery = (
  locationId?: string,
  options?: { enabled?: boolean },
) =>
  useQuery<Class[]>({
    queryKey: classesQueryKeys.list(locationId),
    queryFn: () => classesApi.getClasses(locationId),
    enabled: options?.enabled ?? true,
  });

export const useClassQuery = (id: string) =>
  useQuery<Class>({
    queryKey: classesQueryKeys.detail(id),
    queryFn: () => classesApi.getClassById(id),
    enabled: !!id,
  });

export const useCreateClassMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateClassPayload) =>
      classesApi.createClass(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: classesQueryKeys.all,
      });
    },
  });
};

export const useUpdateClassMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateClassPayload }) =>
      classesApi.updateClass(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: classesQueryKeys.all,
      });
      queryClient.invalidateQueries({
        queryKey: classesQueryKeys.detail(variables.id),
      });
    },
  });
};

export const useDeleteClassMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => classesApi.deleteClass(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: classesQueryKeys.all,
      });
    },
  });
};

export const useAssignTrainerMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: AssignTrainerPayload }) =>
      classesApi.assignTrainer(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: classesQueryKeys.all,
      });
      queryClient.invalidateQueries({
        queryKey: classesQueryKeys.detail(variables.id),
      });
    },
  });
};

export const useReuseClassMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ReuseClassPayload }) =>
      classesApi.reuseClass(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: classesQueryKeys.all,
      });
    },
  });
};

export const useClassReportQuery = (id: string) =>
  useQuery({
    queryKey: classesQueryKeys.report(id),
    queryFn: () => classesApi.getClassReport(id),
    enabled: !!id,
  });

export const useTemplatesQuery = () =>
  useQuery<ClassTemplate[]>({
    queryKey: classesQueryKeys.templates(),
    queryFn: () => classesApi.getTemplates(),
  });

export const useCreateTemplateMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateTemplatePayload) =>
      classesApi.createTemplate(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: classesQueryKeys.templates(),
      });
    },
  });
};

export const useUseTemplateMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UseTemplatePayload) =>
      classesApi.useTemplate(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: classesQueryKeys.all,
      });
    },
  });
};

export const useAddClassScheduleAttendanceMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      classId: string;
      classScheduleId: string;
      payload: AddClassAttendancePayload;
    }) =>
      classAttendanceApi.addAttendance(
        variables.classScheduleId,
        variables.payload,
      ),
    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: classesQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: classAttendanceQueryKeys.all }),
        queryClient.invalidateQueries({
          queryKey: classAttendanceQueryKeys.roster(variables.classScheduleId),
        }),
      ]);
    },
  });
};

export const useSessionRosterQuery = (classScheduleId: string) =>
  useQuery({
    queryKey: classAttendanceQueryKeys.roster(classScheduleId),
    queryFn: () => classAttendanceApi.getSessionRoster(classScheduleId),
    enabled: Boolean(classScheduleId),
  });

/** Session and series changes all refresh the class they belong to. */
function useClassChange<Variables, Result>(
  mutationFn: (variables: Variables) => Promise<Result>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: classesQueryKeys.all });
    },
  });
}

export const useUpdateSessionMutation = (classId: string) =>
  useClassChange(
    ({ scheduleId, payload }: { scheduleId: string; payload: UpdateSessionPayload }) =>
      classesApi.updateSession(classId, scheduleId, payload),
  );

export const useCancelSessionMutation = (classId: string) =>
  useClassChange(({ scheduleId, reason }: { scheduleId: string; reason?: string }) =>
    classesApi.cancelSession(classId, scheduleId, { reason }),
  );

export const useUpdateRecurrenceMutation = (classId: string) =>
  useClassChange((payload: ClassRecurrence) =>
    classesApi.updateRecurrence(classId, payload),
  );

export const useEndRecurrenceMutation = (classId: string) =>
  useClassChange((payload: { lastDate?: string; reason?: string }) =>
    classesApi.endRecurrence(classId, payload),
  );

export const useCancelBookingMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, reason }: { bookingId: string; reason?: string }) =>
      classAttendanceApi.cancelBooking(bookingId, reason),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: classAttendanceQueryKeys.all }),
  });
};

export const usePromoteWaitlistMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (waitlistId: string) =>
      classAttendanceApi.promoteFromWaitlist(waitlistId),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: classAttendanceQueryKeys.all }),
  });
};

export const useRestartClassMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: RestartClassPayload) =>
      classesApi.restartClass(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: classesQueryKeys.all });
    },
  });
};

export const useCorrectAttendanceMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      classScheduleId,
      bookingId,
      payload,
    }: {
      classScheduleId: string;
      bookingId: string;
      payload: CorrectAttendancePayload;
    }) => classAttendanceApi.correctAttendance(classScheduleId, bookingId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: classAttendanceQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: classesQueryKeys.all });
    },
  });
};

export const useBookMemberMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: OwnerBookMemberPayload) =>
      classAttendanceApi.bookMember(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: classAttendanceQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: classesQueryKeys.all });
    },
  });
};

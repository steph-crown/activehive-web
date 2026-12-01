export type ClassSchedule = {
  id: string;
  classId: string;
  date: string;
  startTime: string;
  endTime: string;
  isActive: boolean;
  notes: string | null;
  /** The pattern date this session was generated for, if part of a series. */
  seriesDate?: string | null;
  isException?: boolean;
  cancelledAt?: string | null;
  cancellationReason?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ClassRecurrence = {
  frequency: "daily" | "weekly";
  interval?: number;
  /** Weekly only: 0 = Sunday … 6 = Saturday. */
  daysOfWeek?: number[];
  startTime: string;
  endTime: string;
  startDate: string;
  endDate?: string | null;
  occurrenceCount?: number | null;
};

/** PATCH `/api/classes/{id}/schedules/{scheduleId}` */
export type UpdateSessionPayload = {
  date?: string;
  startTime?: string;
  endTime?: string;
  notes?: string;
};

export type SessionChangeResponse = {
  schedule: ClassSchedule;
  membersNotified: number;
};

export type SeriesChangeResponse = {
  changes: {
    created: number;
    rescheduled: number;
    cancelled: number;
    removed: number;
    membersNotified: number;
  };
};

export type ClassScheduleInput = {
  date: string;
  startTime: string;
  endTime: string;
  notes?: string;
};

export type Class = {
  id: string;
  name: string;
  description: string | null;
  capacity: number;
  locationId: string | null;
  gymId: string;
  trainerId: string | null;
  createdById: string;
  isTemplate: boolean;
  isActive: boolean;
  metadata: {
    category: string;
    duration: number;
    equipment: string[];
    difficulty: string;
  };
  createdAt: string;
  updatedAt: string;
  location: {
    id: string;
    gymId: string;
    locationName: string;
    address: {
      city: string;
      state: string;
      street: string;
      country: string;
      zipCode: string;
    };
    phone: string;
    email: string;
    images: string[];
    paymentAccount: unknown | null;
    isHeadquarters: boolean;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
  } | null;
  gym: {
    id: string;
    name: string;
    description: string | null;
    logo: string | null;
    coverImage: string | null;
    address: {
      city: string;
      state: string;
      street: string;
      country: string;
      zipCode: string;
    };
    phoneNumber: string;
    email: string;
    website: string | null;
    operatingHours: unknown | null;
    amenities: unknown | null;
    facilities: unknown | null;
    ownerId: string;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
  };
  trainer: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
  /** Plans whose members can book this class (returned on detail). */
  plans?: ClassPlan[];
  schedules?: ClassSchedule[];
  recurrence?: ClassRecurrence | null;
};

export type ClassPlan = {
  id: string;
  name: string;
  price: number;
  duration: string;
  isActive: boolean;
  isAvailable: boolean;
  locationId: string | null;
  restrictions: unknown | null;
};

export type ClassTemplate = {
  id: string;
  name: string;
  description?: string;
  capacity: number;
  schedules?: ClassSchedule[];
  /** The API keeps these under `metadata`. */
  metadata?: {
    category?: string;
    difficulty?: string;
    duration?: number;
    equipment?: string[];
  } | null;
  createdAt: string;
  updatedAt: string;
};

export type CreateClassPayload = {
  name: string;
  description?: string;
  capacity: number;
  locationId?: string;
  trainerId?: string;
  /** One-off sessions. Give this, `recurrence`, or both. */
  schedules?: ClassScheduleInput[];
  recurrence?: ClassRecurrence;
  membershipPlanIds?: string[];
  category: string;
  difficulty: string;
  duration: number;
  equipment: string[];
};

export type UpdateClassPayload = {
  name?: string;
  description?: string;
  capacity?: number;
  /** `null` removes the trainer. */
  trainerId?: string | null;
  /** Replaces every session; only for one-off classes without bookings. */
  schedules?: ClassScheduleInput[];
  category?: string;
  difficulty?: string;
  duration?: number;
  equipment?: string[];
  isActive?: boolean;
};

export type CreateTemplatePayload = {
  name: string;
  description?: string;
  capacity: number;
  schedules: ClassScheduleInput[];
  category: string;
  difficulty: string;
  duration: number;
  equipment: string[];
};

export type UseTemplatePayload = {
  templateClassId: string;
  locationId: string;
  trainerId?: string;
  /** Left out, the API uses the template's sessions that are still to come. */
  schedules?: ClassScheduleInput[];
};

export type AssignTrainerPayload = {
  trainerId: string;
};

export type ReuseClassPayload = {
  locationIds: string[];
};

export type ClassReport = {
  totalSessions: number;
  upcomingSessions: number;
  pastSessions: number;
  averageCapacity: number;
};

/** POST `/api/gym-owner/class-attendance/{classScheduleId}/attendance` */
export type AddClassAttendancePayload = {
  memberIds: string[];
  notes?: string;
  /** Optional photo or scan of the sign-in sheet. */
  attendanceProof?: File;
  /** After the session has ended, mark every booked member not listed as no-show. */
  markRemainingAsNoShow?: boolean;
};

/** PATCH `/api/gym-owner/class-attendance/{scheduleId}/attendance/{bookingId}` */
export type CorrectAttendancePayload = {
  status: "completed" | "no_show" | "booked";
  note?: string;
};

/** POST `/api/class-booking/owner/book` */
export type OwnerBookMemberPayload = {
  classScheduleId: string;
  memberId: string;
  notes?: string;
};

/** GET `/api/class-booking/owner/schedule/{classScheduleId}` */
export type SessionRosterMember = {
  id?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phoneNumber?: string | null;
};

export type SessionRosterBooking = {
  id: string;
  memberId: string;
  status: string;
  member?: SessionRosterMember | null;
  bookedAt?: string;
  cancelledAt?: string | null;
};

export type SessionWaitlistEntry = {
  id: string;
  member?: SessionRosterMember | null;
  position: number;
  status: string;
  joinedAt?: string;
  notifiedAt?: string | null;
};

export type SessionRoster = {
  bookings: SessionRosterBooking[];
  waitlist?: SessionWaitlistEntry[];
  statistics?: {
    totalSeats: number;
    bookedSeats: number;
    availableSeats: number;
    waitlistCount: number;
  };
};

/** GET `/api/gym-owner/class-attendance` query */
export type ClassAttendanceListQuery = {
  page?: number;
  limit?: number;
  locationId?: string;
  classId?: string;
  memberId?: string;
  dateFrom?: string;
  dateTo?: string;
  status?: string;
};

/** GET `/api/gym-owner/class-attendance/{classScheduleId}/attendance` query */
export type ScheduleAttendanceQuery = {
  page?: number;
  limit?: number;
  status?: string;
  hasCheckedIn?: boolean;
  memberSearch?: string;
};

/** Normalized row for the attendance table (both list + schedule endpoints). */
export type ClassAttendanceTableRow = {
  id: string;
  className: string;
  member: string;
  date: string;
  /** Clock string from API, e.g. `"05:50:00"` — displayed beside the date. */
  time?: string;
  status: string;
  location: string;
  checkedIn?: string;
};

export type ClassAttendancePaginated = {
  rows: ClassAttendanceTableRow[];
  total: number;
  totalPages: number;
};

/** POST /api/class-booking/owner/restart: one more session of an existing class. */
export type RestartClassPayload = {
  classId: string;
  date: string;
  /** HH:mm, 24-hour. */
  startTime: string;
  endTime: string;
  capacity?: number;
  notes?: string;
};

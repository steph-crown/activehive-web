import { gymNow } from "@/lib/gym-time";
import type { ClassRecurrence, ClassSchedule } from "../types";

export const isCancelledSession = (session: ClassSchedule) =>
  !session.isActive || Boolean(session.cancelledAt);

const dateOf = (session: ClassSchedule) => session.date.slice(0, 10);

const sortKey = (session: ClassSchedule) =>
  `${dateOf(session)} ${session.startTime.slice(0, 5)}`;

export const sortSessions = (sessions: ClassSchedule[]) =>
  [...sessions].sort((a, b) => sortKey(a).localeCompare(sortKey(b)));

export function hasStarted(session: ClassSchedule, now = gymNow()) {
  return sortKey(session) <= `${now.date} ${now.time}`;
}

/** Upcoming sessions soonest first; started ones latest first. */
export function splitSessions(sessions: ClassSchedule[]) {
  const sorted = sortSessions(sessions);
  const now = gymNow();
  return {
    upcoming: sorted.filter((s) => !hasStarted(s, now)),
    past: sorted.filter((s) => hasStarted(s, now)).reverse(),
  };
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const WEEKDAY_OPTIONS = WEEKDAYS.map((label, value) => ({
  label,
  value,
}));

export function describeRecurrence(rule: ClassRecurrence): string {
  const every = rule.interval ?? 1;
  const base =
    rule.frequency === "daily"
      ? every === 1
        ? "Every day"
        : `Every ${every} days`
      : `${every === 1 ? "Weekly" : `Every ${every} weeks`} on ${(rule.daysOfWeek ?? [])
          .map((day) => WEEKDAYS[day])
          .join(", ")}`;
  const time = `${rule.startTime.slice(0, 5)}–${rule.endTime.slice(0, 5)}`;
  const until = rule.endDate ? ` until ${rule.endDate.slice(0, 10)}` : "";
  return `${base}, ${time}${until}`;
}

/** `HH:mm` plus minutes, or `null` if that would run past midnight. */
export function addMinutes(time: string, minutes: number): string | null {
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m + minutes;
  if (!Number.isFinite(total) || total >= 24 * 60) return null;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** The API stores `HH:mm:ss`. */
export const toApiTime = (time: string) => `${time.slice(0, 5)}:00`;

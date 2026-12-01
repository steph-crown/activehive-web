import type { CheckInsStatsResponse } from "../types";

const hourLabel = (hour: number) =>
  `${hour % 12 || 12}${hour < 12 ? "am" : "pm"}`;

/**
 * The API reports the hour in UTC (its stored time). WAT is one hour ahead.
 */
export function formatPeakHour(
  peak: CheckInsStatsResponse["peakHour"] | undefined,
): string {
  if (!peak) return "—";
  const start = (peak.hour + 1) % 24;
  return `${hourLabel(start)}–${hourLabel((start + 1) % 24)}`;
}

export const busiestDay = (
  days: CheckInsStatsResponse["weeklyAttendance"] | undefined,
) =>
  days?.reduce<CheckInsStatsResponse["weeklyAttendance"][number] | undefined>(
    (best, day) => (!best || day.count > best.count ? day : best),
    undefined,
  );

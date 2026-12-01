import { parseDateKey, toDateKey } from "@/lib/display-datetime";
import { monthsInDuration } from "../constants/durations";

/** End date (`YYYY-MM-DD`) for a plan starting on `startKey`, or "" if none. */
export function planEndDateKey(startKey: string, duration: string): string {
  const start = parseDateKey(startKey);
  const months = monthsInDuration(duration);
  if (!start || months === null) return "";
  start.setMonth(start.getMonth() + months);
  return toDateKey(start);
}

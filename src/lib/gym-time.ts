/** Class and check-in times are the gym's local time (West Africa Time). */
const GYM_TIME_ZONE = "Africa/Lagos";

const formatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: GYM_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** The current gym date (`YYYY-MM-DD`) and time (`HH:mm`). */
export function gymNow(now: Date = new Date()) {
  const parts = Object.fromEntries(
    formatter.formatToParts(now).map((part) => [part.type, part.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

/** UTC instants covering one whole gym day. WAT is UTC+1 all year. */
export const gymDayRange = (dateKey: string) => ({
  from: new Date(`${dateKey}T00:00:00.000+01:00`).toISOString(),
  to: new Date(`${dateKey}T23:59:59.999+01:00`).toISOString(),
});

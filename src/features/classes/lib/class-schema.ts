import * as yup from "yup";
import { gymNow } from "@/lib/gym-time";
import { addMinutes } from "./sessions";

export const wholeNumber = (label: string, max: number) =>
  yup
    .number()
    .transform((value, original) => (original === "" ? undefined : value))
    .typeError(`${label} must be a number`)
    .required(`${label} is required`)
    .integer(`${label} must be a whole number`)
    .min(1, `${label} must be at least 1`)
    .max(max, `${label} can't be more than ${max}`);

export const MAX_CAPACITY = 10_000;
export const MAX_DURATION_MINUTES = 12 * 60;

const endsSameDay = (start: string, duration: number | undefined) =>
  !start || !duration || addMinutes(start, duration) !== null;

export const classDetailsShape = {
  name: yup.string().trim().required("Name is required"),
  description: yup.string().defined(),
  capacity: wholeNumber("Capacity", MAX_CAPACITY),
  duration: wholeNumber("Duration", MAX_DURATION_MINUTES),
  category: yup.string().required("Category is required"),
  difficulty: yup.string().required("Difficulty is required"),
  /** "none" means no trainer. */
  trainerId: yup.string().required(),
};

const oneOffSessionSchema = yup.object({
  date: yup
    .string()
    .required("Date is required")
    .test(
      "not-past",
      "Date cannot be in the past",
      (value) => !value || value >= gymNow().date,
    ),
  startTime: yup
    .string()
    .required("Start time is required")
    .test("future", "Start time must be in the future", function (value) {
      const { date } = this.parent as { date?: string };
      const now = gymNow();
      return !value || date !== now.date || value > now.time;
    })
    .test(
      "same-day",
      "The class would run past midnight. Start earlier or shorten it.",
      function (value) {
        const root = this.from?.[this.from.length - 1]?.value as
          | { duration?: number }
          | undefined;
        return endsSameDay(value ?? "", root?.duration);
      },
    ),
});

export const createClassSchema = yup.object({
  ...classDetailsShape,
  locationId: yup.string().required(),
  membershipPlanIds: yup.array().of(yup.string().required()).required(),
  mode: yup.mixed<"once" | "repeat">().oneOf(["once", "repeat"]).required(),
  schedules: yup
    .array()
    .of(oneOffSessionSchema)
    .required()
    .when("mode", {
      is: "once",
      then: (s) =>
        s
          .min(1, "At least one date is required")
          .test("unique", "Two sessions start at the same date and time", (rows) => {
            const keys = (rows ?? []).map((r) => `${r?.date} ${r?.startTime}`);
            return new Set(keys).size === keys.length;
          }),
      // Hidden fields must not block submission.
      otherwise: () => yup.array().of(yup.mixed<never>()).strip(),
    }),
  repeat: yup.mixed<RepeatValues>().required(),
});

export type RepeatValues = {
  frequency: "daily" | "weekly";
  interval: number;
  daysOfWeek: number[];
  startDate: string;
  endDate: string;
  startTime: string;
};

/** Returns the first problem with a repeat rule, or `null`. */
export function validateRepeat(
  repeat: RepeatValues,
  endTime: string | null,
): { field: keyof RepeatValues; message: string } | null {
  if (!Number.isInteger(repeat.interval) || repeat.interval < 1) {
    return { field: "interval", message: "Enter a whole number of 1 or more" };
  }
  if (repeat.frequency === "weekly" && repeat.daysOfWeek.length === 0) {
    return { field: "daysOfWeek", message: "Choose at least one day" };
  }
  if (!repeat.startDate) {
    return { field: "startDate", message: "Start date is required" };
  }
  if (!repeat.startTime) {
    return { field: "startTime", message: "Start time is required" };
  }
  if (!endTime || endTime <= repeat.startTime) {
    return { field: "startTime", message: "The class must end later the same day" };
  }
  if (repeat.endDate && repeat.endDate < repeat.startDate) {
    return { field: "endDate", message: "End date can't be before the start date" };
  }
  if (repeat.endDate && repeat.endDate < gymNow().date) {
    return { field: "endDate", message: "End date can't be in the past" };
  }
  return null;
}

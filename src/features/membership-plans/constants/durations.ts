/** Mirrors the API's `PlanDuration` enum. */
export const PLAN_DURATIONS = [
  "monthly",
  "quarterly",
  "semi_annual",
  "yearly",
  "lifetime",
] as const;

export type PlanDuration = (typeof PLAN_DURATIONS)[number];

export const PLAN_DURATION_LABELS: Record<PlanDuration, string> = {
  monthly: "Monthly",
  quarterly: "Quarterly",
  semi_annual: "Every 6 months",
  yearly: "Yearly",
  lifetime: "Lifetime",
};

const MONTHS_IN_DURATION: Record<PlanDuration, number | null> = {
  monthly: 1,
  quarterly: 3,
  semi_annual: 6,
  yearly: 12,
  lifetime: null,
};

export const formatPlanDuration = (duration: string | null | undefined) =>
  PLAN_DURATION_LABELS[duration as PlanDuration] ?? duration ?? "—";

/** Months covered by a duration, or `null` when it never ends or is unknown. */
export const monthsInDuration = (duration: string) =>
  MONTHS_IN_DURATION[duration as PlanDuration] ?? null;

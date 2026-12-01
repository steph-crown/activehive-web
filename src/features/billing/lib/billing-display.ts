import {
  formatDisplayDate,
  formatDisplayDateTime,
} from "@/lib/display-datetime";
import { formatNgn } from "@/lib/format-ngn";
import type { MySubscriptionResponse } from "../types";

export function formatBillingDate(dateString: string | null): string {
  if (!dateString) return "—";
  return formatDisplayDate(dateString);
}

export function formatBillingDateTime(dateString: string | null): string {
  if (!dateString) return "—";
  return formatDisplayDateTime(dateString);
}

export function formatMonthlyPriceNgn(amount: string | number | null): string {
  if (amount == null) return "—";
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  if (!Number.isFinite(num)) return "—";
  return formatNgn(num, { decimals: true });
}

export function getSubscriptionStatusBadgeVariant(
  status: string,
): "default" | "secondary" | "destructive" | "outline" {
  switch (status.toLowerCase()) {
    case "active":
      return "default";
    case "trial":
      return "secondary";
    case "cancelled":
      return "destructive";
    default:
      return "secondary";
  }
}

export const formatBillingPeriodLabel = (period: string) =>
  period.replace(/_/g, " ");

/** The stored price is per billing period, whatever the field is called. */
export function formatPlanPrice(
  amount: string | number | null,
  billingPeriod: string | null | undefined,
): string {
  const price = formatMonthlyPriceNgn(amount);
  if (price === "—" || !billingPeriod) return price;
  return `${price} / ${formatBillingPeriodLabel(billingPeriod)}`;
}

/** A cancelled plan that is still running until the paid period ends. */
export const isPendingCancellation = (
  data: MySubscriptionResponse | null | undefined,
) =>
  Boolean(
    data?.subscription?.cancellationDate && !data.subscription.autoRenew,
  );

/** "Active" while the paid period still runs, but it won't renew. */
export function getSubscriptionStatusLabel(
  data: MySubscriptionResponse | null | undefined,
): string {
  const status = data?.subscription?.status ?? "";
  if (isPendingCancellation(data) && status.toLowerCase() !== "cancelled") {
    return `${status} · cancels at period end`;
  }
  return status;
}

/**
 * Nothing is due after a cancellation. During a trial the first payment falls
 * due when the trial ends, not a period later as the stored date suggests.
 */
export function getNextPaymentLabel(data: MySubscriptionResponse): string {
  if (isPendingCancellation(data)) return "—";
  const sub = data.subscription;
  if (!sub) return "—";
  return formatBillingDate(
    data.isTrial ? sub.trialEndDate : sub.nextPaymentDate,
  );
}

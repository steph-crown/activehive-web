import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import type { PaymentOutcome } from "../services/verify";

const COPY: Record<PaymentOutcome, { title: string; body: string }> = {
  checking: {
    title: "Confirming your payment",
    body: "This takes a few seconds. Please don't pay again.",
  },
  success: {
    title: "Payment confirmed",
    body: "Thank you. Your payment was received.",
  },
  pending: {
    title: "Payment still processing",
    body: "We haven't received confirmation yet. Please don't pay again; check back shortly.",
  },
  failed: {
    title: "Payment not completed",
    body: "No payment was confirmed. You can try again.",
  },
  error: {
    title: "We couldn't confirm your payment",
    body: "If you were charged, don't pay again. Retry the check or contact support.",
  },
};

export function PaymentStatusBanner({
  outcome,
  error,
  onRetry,
}: {
  outcome: PaymentOutcome;
  error?: unknown;
  onRetry: () => void;
}) {
  const { title, body } = COPY[outcome];
  return (
    <div role="status" className="space-y-1 rounded-lg border p-4">
      <p className="font-semibold">{title}</p>
      <p className="text-muted-foreground text-sm">{body}</p>
      {outcome === "error" && error ? (
        <p className="text-destructive text-sm">
          {getApiErrorMessage(error, "Verification failed.")}
        </p>
      ) : null}
      {outcome === "error" || outcome === "pending" ? (
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          Check again
        </Button>
      ) : null}
    </div>
  );
}

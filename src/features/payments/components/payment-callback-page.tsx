import { Link, useSearchParams } from "react-router-dom";
import { StatusScreen } from "@/components/molecules/status-screen";
import { Button } from "@/components/ui/button";
import { usePaymentVerification } from "../services/verify";
import { PaymentStatusBanner } from "./payment-status-banner";

/** Landing page for the Paystack redirect links the API generates. */
export function PaymentCallbackPage() {
  const [searchParams] = useSearchParams();
  const reference = searchParams.get("reference") ?? searchParams.get("trxref");
  const { outcome, error, refetch } = usePaymentVerification(reference);

  if (!reference) {
    return (
      <StatusScreen
        title="No payment reference"
        description="Open this page from the payment link you were sent."
      />
    );
  }

  return (
    <StatusScreen title="Payment">
      <div className="w-full max-w-md space-y-4">
        <PaymentStatusBanner
          outcome={outcome}
          error={error}
          onRetry={() => void refetch()}
        />
        <Button asChild variant="outline">
          <Link to="/">Go to ActiveHive</Link>
        </Button>
      </div>
    </StatusScreen>
  );
}

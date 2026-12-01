import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export type VerifiedPayment = {
  verified: boolean;
  payment?: { status?: string };
};

export type PaymentOutcome = "checking" | "success" | "pending" | "failed" | "error";

const verifyPayment = (reference: string) =>
  apiClient.post<VerifiedPayment>("/api/payments/verify", {
    reference,
    paymentProvider: "paystack",
  });

const POLL_MS = 4000;
const MAX_POLLS = 10;


/** Confirms a Paystack redirect, polling while the payment is still pending. */
export function usePaymentVerification(reference: string | null) {
  const query = useQuery({
    queryKey: ["payments", "verify", reference],
    queryFn: () => verifyPayment(reference as string),
    enabled: Boolean(reference),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchInterval: (current) =>
      current.state.data?.payment?.status === "pending" &&
      current.state.dataUpdateCount < MAX_POLLS
        ? POLL_MS
        : false,
  });

  let outcome: PaymentOutcome = "checking";
  if (query.isError) outcome = "error";
  else if (query.data?.verified) outcome = "success";
  else if (query.data?.payment?.status === "pending") outcome = "pending";
  else if (query.data) outcome = "failed";

  return { outcome, error: query.error, refetch: query.refetch };
}

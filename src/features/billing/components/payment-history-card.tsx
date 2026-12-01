import { QueryError } from "@/components/molecules/query-error";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBillingDateTime, formatMonthlyPriceNgn } from "../lib/billing-display";
import { useSubscriptionPaymentsQuery } from "../services";

/** Payments made for the owner's own platform subscription. */
export function PaymentHistoryCard({ subscriptionId }: { subscriptionId: string }) {
  const payments = useSubscriptionPaymentsQuery(subscriptionId);

  return (
    <Card className="rounded-md border-[#F4F4F4] bg-white p-6 shadow-none">
      <h2 className="text-lg font-semibold">Payment history</h2>
      <div className="mt-4">
        {payments.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        ) : payments.isError ? (
          <QueryError
            title="Could not load payment history"
            error={payments.error}
            onRetry={() => void payments.refetch()}
          />
        ) : !payments.data || payments.data.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No payments recorded for this subscription yet.
          </p>
        ) : (
          <ul className="divide-y">
            {payments.data.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium">{formatMonthlyPriceNgn(p.amount)}</p>
                  <p className="text-muted-foreground text-xs">
                    {formatBillingDateTime(p.createdAt)} ·{" "}
                    <span className="capitalize">{p.paymentMethod.replace(/_/g, " ")}</span>
                    {p.reference ? ` · ${p.reference}` : ""}
                  </p>
                </div>
                <Badge
                  variant={
                    p.status === "completed"
                      ? "default"
                      : p.status === "failed" || p.status === "cancelled"
                        ? "destructive"
                        : "secondary"
                  }
                  className="capitalize"
                >
                  {p.status}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

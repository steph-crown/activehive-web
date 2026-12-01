import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DashboardLayout } from "@/features/dashboard/components/dashboard-layout";
import { useToast } from "@/hooks/use-toast";
import {
  formatBillingDate,
  formatPlanPrice,
  getNextPaymentLabel,
  isPendingCancellation,
} from "../lib/billing-display";
import {
  billingQueryKeys,
  useMySubscriptionQuery,
  useToggleAutoRenewMutation,
} from "../services";
import { PaymentHistoryCard } from "./payment-history-card";
import { PaymentStatusBanner } from "@/features/payments/components/payment-status-banner";
import { usePaymentVerification } from "@/features/payments/services/verify";
import { CancelSubscriptionDialog } from "./cancel-subscription-dialog";
import { BillingTabPanels } from "./billing-tab-panels";
import { SubscriptionPlanModal } from "./subscription-plan-modal";

const TAB_ITEMS = [
  { value: "overview", label: "Overview" },
  { value: "plan-dates", label: "Plan & dates" },
] as const;

export function BillingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { showError, showSuccess } = useToast();
  const toggleAutoRenew = useToggleAutoRenewMutation();
  const { data, isLoading, error, refetch } = useMySubscriptionQuery();
  const errorMessage = error
    ? getApiErrorMessage(error, "Failed to load subscription.")
    : null;

  // Paystack sends the owner back here with ?trxref=&reference=.
  const reference = searchParams.get("reference") ?? searchParams.get("trxref");
  const [paymentReference] = useState(reference);
  const verification = usePaymentVerification(paymentReference);
  const isConfirmingPayment =
    Boolean(paymentReference) &&
    (verification.outcome === "checking" ||
      verification.outcome === "pending" ||
      verification.outcome === "error");

  const hasActiveSub = Boolean(data?.isActive && data.subscription);
  const subscriptionData = hasActiveSub ? data : null;
  const pendingCancellation = isPendingCancellation(subscriptionData);

  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);

  // Once the check has run, refresh the subscription and drop the parameters so
  // a reload doesn't repeat it. The banner keeps its own copy of the reference.
  useEffect(() => {
    if (!paymentReference || verification.outcome === "checking") return;
    void queryClient.invalidateQueries({
      queryKey: billingQueryKeys.mySubscription(),
    });
    if (verification.outcome === "success" && reference) {
      setSearchParams({}, { replace: true });
    }
  }, [
    paymentReference,
    reference,
    verification.outcome,
    queryClient,
    setSearchParams,
  ]);

  const redirectedHere = Boolean(
    (location.state as { subscriptionRequired?: boolean } | null)
      ?.subscriptionRequired,
  );
  useEffect(() => {
    if (!redirectedHere) return;
    showError(
      "Subscription required",
      "You need an active subscription to access that page.",
    );
    navigate(location.pathname, { replace: true, state: null });
  }, [redirectedHere, showError, navigate, location.pathname]);

  // Don't offer plans while a payment is still being confirmed, or the owner may
  // pay twice.
  const shouldOfferPlans =
    !isLoading && !errorMessage && !hasActiveSub && !paymentReference;
  useEffect(() => {
    if (shouldOfferPlans) setIsPlanModalOpen(true);
  }, [shouldOfferPlans]);

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="flex items-center justify-between gap-4 px-4 lg:px-6">
          <div>
            <h1 className="text-3xl font-medium">Billing</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              {isLoading
                ? "Loading subscription…"
                : "Subscription, renewal dates, and account details"}
            </p>
          </div>
          {hasActiveSub && (
            <div className="flex items-center gap-2">
              {!pendingCancellation && (
                <Button
                  variant="outline"
                  className="text-destructive hover:text-destructive border-destructive/30 hover:bg-destructive/5"
                  onClick={() => setIsCancelConfirmOpen(true)}
                >
                  Cancel subscription
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => setIsPlanModalOpen(true)}
              >
                Change plan
              </Button>
            </div>
          )}
        </div>

        {paymentReference && (
          <div className="px-4 lg:px-6">
            <PaymentStatusBanner
              outcome={verification.outcome}
              error={verification.error}
              onRetry={() => void verification.refetch()}
            />
          </div>
        )}

        {pendingCancellation && (
          <div className="px-4 lg:px-6">
            <p role="status" className="rounded-lg border p-4 text-sm">
              Your subscription is cancelled. Access ends on{" "}
              <span className="font-semibold">
                {formatBillingDate(
                  subscriptionData?.isTrial
                    ? (subscriptionData.subscription?.trialEndDate ?? null)
                    : (subscriptionData?.subscription?.subscriptionEndDate ??
                        null),
                )}
              </span>
              .
            </p>
          </div>
        )}

        {isLoading && (
          <div className="grid gap-4 px-4 lg:px-6 lg:grid-cols-2">
            <Card className="rounded-md border-[#F4F4F4] p-6 shadow-none">
              <Skeleton className="mb-4 h-6 w-40" />
              <div className="space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            </Card>
            <Card className="rounded-md border-[#F4F4F4] p-6 shadow-none">
              <Skeleton className="mb-4 h-6 w-32" />
              <Skeleton className="h-20 w-full" />
            </Card>
          </div>
        )}

        {errorMessage && (
          <div className="px-4 lg:px-6">
            <Card className="rounded-md border-destructive/30 bg-destructive/5 p-6 shadow-none">
              <p className="text-destructive text-sm font-medium">
                {errorMessage}
              </p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => void refetch()}
              >
                Try again
              </Button>
            </Card>
          </div>
        )}

        {!isLoading &&
          !errorMessage &&
          !hasActiveSub &&
          !isConfirmingPayment && (
            <div className="px-4 lg:px-6">
              <Card className="rounded-md border-[#F4F4F4] bg-white p-6 shadow-none">
                <h2 className="text-lg font-semibold">
                  No active subscription
                </h2>
                <p className="text-muted-foreground mt-2 text-sm">
                  Choose a plan to unlock full access to your gym dashboard.
                </p>
                <Button
                  className="mt-4"
                  onClick={() => setIsPlanModalOpen(true)}
                >
                  Choose a plan
                </Button>
              </Card>
            </div>
          )}

        {subscriptionData && !isLoading && !errorMessage && (
          <>
            <div className="grid gap-4 px-4 lg:px-6 lg:grid-cols-2">
              <Card className="rounded-md border-[#F4F4F4] bg-white p-6 shadow-none">
                <h2 className="text-lg font-semibold">Current subscription</h2>
                <div className="mt-4 space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-muted-foreground">Plan</span>
                    <span className="text-right font-medium">
                      {subscriptionData.subscription?.platformPlan?.name ??
                        subscriptionData.subscription?.plan ??
                        "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-muted-foreground">Price</span>
                    <span className="text-right font-medium">
                      {formatPlanPrice(
                        subscriptionData.subscription?.monthlyPrice ?? null,
                        subscriptionData.subscription?.platformPlan
                          ?.billingPeriod,
                      )}
                    </span>
                  </div>
                </div>
              </Card>

              <Card className="rounded-md border-[#F4F4F4] bg-white p-6 shadow-none">
                <h2 className="text-lg font-semibold">Renewal & payments</h2>
                <div className="mt-4 space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-muted-foreground">Next payment</span>
                    <span className="text-right font-medium">
                      {getNextPaymentLabel(subscriptionData)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-muted-foreground">Last payment</span>
                    <span className="text-right font-medium">
                      {formatBillingDate(
                        subscriptionData.subscription?.lastPaymentDate ?? null,
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-muted-foreground">Auto renew</span>
                    <div className="flex items-center gap-3">
                      <span className="text-right font-medium">
                        {subscriptionData.subscription?.autoRenew
                          ? "Yes"
                          : "No"}
                      </span>
                      {subscriptionData.subscription ? (
                        <Switch
                          aria-label="Auto renew"
                          checked={Boolean(
                            subscriptionData.subscription.autoRenew,
                          )}
                          disabled={toggleAutoRenew.isPending}
                          onCheckedChange={(enable) =>
                            toggleAutoRenew.mutate(
                              {
                                subscriptionId:
                                  subscriptionData.subscription!.id,
                                enable,
                              },
                              {
                                onSuccess: (res) =>
                                  showSuccess("Auto renew", res.message),
                                onError: (err) =>
                                  showError(
                                    "Could not update auto renew",
                                    getApiErrorMessage(
                                      err,
                                      "Please try again.",
                                    ),
                                  ),
                              },
                            )
                          }
                        />
                      ) : null}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-muted-foreground">
                      Days remaining
                    </span>
                    <span
                      className={`text-right font-medium ${
                        (subscriptionData.daysRemaining ?? 0) <= 7
                          ? "text-orange-600"
                          : ""
                      }`}
                    >
                      {subscriptionData.daysRemaining ?? "—"}
                    </span>
                  </div>
                </div>
              </Card>
            </div>

            {subscriptionData.subscription ? (
              <div className="px-4 lg:px-6">
                <PaymentHistoryCard
                  subscriptionId={subscriptionData.subscription.id}
                />
              </div>
            ) : null}

            <div className="px-4 lg:px-6">
              <Tabs defaultValue="overview" className="w-full">
                <TabsList className="bg-muted text-muted-foreground flex h-auto min-h-9 w-full flex-wrap justify-start gap-1 rounded-lg p-[3px]">
                  {TAB_ITEMS.map((tab) => (
                    <TabsTrigger
                      key={tab.value}
                      value={tab.value}
                      className="text-xs sm:text-sm"
                    >
                      {tab.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
                <BillingTabPanels
                  data={
                    subscriptionData as Parameters<
                      typeof BillingTabPanels
                    >[0]["data"]
                  }
                />
              </Tabs>
            </div>
          </>
        )}
      </div>

      <SubscriptionPlanModal
        open={isPlanModalOpen}
        onOpenChange={setIsPlanModalOpen}
        subscription={subscriptionData ?? undefined}
      />

      <CancelSubscriptionDialog
        open={isCancelConfirmOpen}
        onOpenChange={setIsCancelConfirmOpen}
      />
    </DashboardLayout>
  );
}

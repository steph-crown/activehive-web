import { useEffect, useMemo, useState, type FC } from "react";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { Check, ChevronDown } from "lucide-react";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { QueryError } from "@/components/molecules/query-error";
import { formatMonthlyPriceNgn, formatPlanPrice } from "../lib/billing-display";
import { cn } from "@/lib/utils";
import type {
  GymOwnerSubscriptionPlan,
  GymOwnerSubscriptionPlansResponse,
  MySubscriptionResponse,
  ValidatePromoResponse,
} from "../types";
import { billingApi } from "../services/api";
import {
  useGymOwnerPlansQuery,
  useSubscribeMutation,
  useChangePlanMutation,
  useMySubscriptionQuery,
} from "../services";
import { useToast } from "@/hooks/use-toast";

type SubscriptionPlanModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subscription: MySubscriptionResponse | undefined;
};

const FREE_TRIAL_ROW_ID = "__free_trial__";

const getCurrentPlanId = (subscription?: MySubscriptionResponse | undefined) =>
  subscription?.subscription?.platformPlanId ?? null;

const isTrialWithoutPlan = (
  subscription?: MySubscriptionResponse | undefined,
) =>
  !!subscription &&
  !subscription.subscription?.platformPlanId &&
  subscription.isTrial;

const getPlansFromResponse = (
  data: GymOwnerSubscriptionPlansResponse | undefined,
) => data?.plans ?? [];

type FreeTrialPlanRowProps = {
  readonly daysRemaining: number;
  readonly expanded: boolean;
  readonly onExpandedChange: (open: boolean) => void;
};

const FreeTrialPlanRow: FC<FreeTrialPlanRowProps> = ({
  daysRemaining,
  expanded,
  onExpandedChange,
}) => {
  const features = [
    "Full access during trial period",
    "Explore all core gym management features",
    "Add locations, staff, and members",
  ];

  return (
    <Card
      className={cn(
        "w-full overflow-hidden border shadow-none !py-0",
        "border-primary ring-2 ring-primary/30",
      )}
    >
      <Collapsible open={expanded} onOpenChange={onExpandedChange}>
        <div className="flex items-start gap-2 p-4">
          <CollapsibleTrigger asChild>
            <button
              type="button"
              className="hover:bg-muted/60 flex min-w-0 flex-1 items-start gap-3 rounded-md py-0.5 pr-2 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronDown
                className={cn(
                  "text-muted-foreground mt-0.5 size-5 shrink-0 transition-transform duration-200",
                  expanded && "rotate-180",
                )}
                aria-hidden
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-semibold">Free trial</span>
                  <Badge variant="outline" className="text-xs">
                    Current plan
                  </Badge>
                </div>
                <p className="text-lg font-semibold">Free</p>
                <p className="text-muted-foreground line-clamp-2 text-sm">
                  Full platform access until your trial ends — then choose a
                  paid plan to continue.
                </p>
                {!expanded && (
                  <p className="text-muted-foreground text-xs">
                    {daysRemaining} day{daysRemaining === 1 ? "" : "s"} left ·{" "}
                    {features.length} benefits — tap to see all
                  </p>
                )}
              </div>
            </button>
          </CollapsibleTrigger>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-0.5 shrink-0"
            disabled
          >
            Current plan
          </Button>
        </div>

        <CollapsibleContent className="overflow-hidden">
          <div className="border-t border-[#F4F4F4] px-4 pt-3 pb-4 pl-[3.25rem]">
            <ul className="space-y-2">
              {features.map((feature) => (
                <li
                  key={feature}
                  className="flex items-start gap-2 text-sm text-foreground"
                >
                  <Check className="text-primary mt-0.5 size-4 shrink-0" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <Badge variant="secondary" className="mt-3 text-xs">
              {daysRemaining} day{daysRemaining === 1 ? "" : "s"} remaining in
              trial
            </Badge>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
};

type PaidPlanRowProps = {
  readonly plan: GymOwnerSubscriptionPlan;
  readonly isCurrent: boolean;
  readonly isSelectingThisPlan: boolean;
  readonly isSwitchInFlight: boolean;
  readonly expanded: boolean;
  /** Free trials are only granted to owners who have never subscribed. */
  readonly offersTrial: boolean;
  readonly onExpandedChange: (open: boolean) => void;
  readonly onSelect: () => void;
};

const PaidPlanRow: FC<PaidPlanRowProps> = ({
  plan,
  isCurrent,
  isSelectingThisPlan,
  isSwitchInFlight,
  expanded,
  offersTrial,
  onExpandedChange,
  onSelect,
}) => {
  const trialDays = offersTrial ? (plan.trialDays ?? 0) : 0;
  const priceLine =
    Number(plan.price) === 0
      ? "Free"
      : formatPlanPrice(plan.price, plan.billingPeriod);

  const teaser =
    plan.description?.trim() ||
    (() => {
      const count = plan.features?.length ?? 0;
      if (count <= 0) return "Paid plan for your gym";
      return `${count} feature${count === 1 ? "" : "s"} included`;
    })();

  return (
    <Card
      className={cn(
        "w-full overflow-hidden border shadow-none !py-0",
        isCurrent && "border-primary ring-2 ring-primary/30",
      )}
    >
      <Collapsible open={expanded} onOpenChange={onExpandedChange}>
        <div className="flex items-start gap-2 p-4">
          <CollapsibleTrigger asChild>
            <button
              type="button"
              className="hover:bg-muted/60 flex min-w-0 flex-1 items-start gap-3 rounded-md py-0.5 pr-2 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronDown
                className={cn(
                  "text-muted-foreground mt-0.5 size-5 shrink-0 transition-transform duration-200",
                  expanded && "rotate-180",
                )}
                aria-hidden
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-semibold">{plan.name}</span>
                  {isCurrent && (
                    <Badge variant="outline" className="text-xs">
                      Current plan
                    </Badge>
                  )}
                </div>
                <p className="text-lg font-semibold">{priceLine}</p>
                <p className="text-muted-foreground line-clamp-2 text-sm">
                  {teaser}
                </p>
                {!expanded && trialDays > 0 && (
                  <p className="text-muted-foreground text-xs">
                    {trialDays}-day free trial for first-time subscribers ·
                    expand for full details
                  </p>
                )}
              </div>
            </button>
          </CollapsibleTrigger>
          <Button
            type="button"
            size="sm"
            className="mt-0.5 shrink-0"
            variant={isCurrent ? "outline" : "default"}
            disabled={isCurrent || isSwitchInFlight}
            loading={isSelectingThisPlan}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void onSelect();
            }}
          >
            {isCurrent ? "Current plan" : "Select"}
          </Button>
        </div>

        <CollapsibleContent className="overflow-hidden">
          <div className="border-t border-[#F4F4F4] px-4 pt-3 pb-4 pl-[3.25rem]">
            {plan.description?.trim() && (
              <p className="text-muted-foreground mb-3 text-sm">
                {plan.description.trim()}
              </p>
            )}
            {(plan.features?.length ?? 0) > 0 ? (
              <ul className="space-y-2">
                {(plan.features ?? []).map((feature) => (
                  <li
                    key={feature}
                    className="flex items-start gap-2 text-sm text-foreground"
                  >
                    <Check className="text-primary mt-0.5 size-4 shrink-0" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground text-sm">
                No feature list provided for this plan.
              </p>
            )}
            {trialDays > 0 && (
              <Badge variant="secondary" className="mt-3 text-xs">
                {trialDays}-day free trial for first-time subscribers
              </Badge>
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
};

export const SubscriptionPlanModal: FC<
  Readonly<SubscriptionPlanModalProps>
> = ({ open, onOpenChange, subscription }) => {
  const { data, isLoading, error, refetch } = useGymOwnerPlansQuery();
  const { data: current } = useMySubscriptionQuery();
  const { mutateAsync: subscribe, isPending: isSubscribePending } =
    useSubscribeMutation();
  const { mutateAsync: changePlan, isPending: isChangePending } =
    useChangePlanMutation();
  const { showError, showSuccess } = useToast();

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selectingPlanId, setSelectingPlanId] = useState<string | null>(null);
  const [planToConfirm, setPlanToConfirm] =
    useState<GymOwnerSubscriptionPlan | null>(null);
  const [promoCode, setPromoCode] = useState("");
  const [promoPreview, setPromoPreview] = useState<ValidatePromoResponse | null>(
    null,
  );
  const [isCheckingPromo, setIsCheckingPromo] = useState(false);
  const offersTrial = current?.hasSubscription === false;

  useEffect(() => {
    if (!open) {
      setExpandedId(null);
      setSelectingPlanId(null);
      setPlanToConfirm(null);
      setPromoCode("");
      setPromoPreview(null);
    }
  }, [open]);

  const checkPromoCode = async (planId: string) => {
    const code = promoCode.trim();
    if (!code) return;
    setIsCheckingPromo(true);
    try {
      setPromoPreview(await billingApi.validatePromoCode(planId, code));
    } catch (err) {
      setPromoPreview(null);
      showError("Error", getApiErrorMessage(err, "Could not check the promo code."));
    } finally {
      setIsCheckingPromo(false);
    }
  };

  const plans = useMemo(() => getPlansFromResponse(data), [data]);

  const currentPlanId = getCurrentPlanId(subscription);
  const showFreeTrialCard = isTrialWithoutPlan(subscription);

  const setPlanExpanded = (id: string, next: boolean) => {
    setExpandedId(next ? id : null);
  };

  const handleChoosePlan = async (plan: GymOwnerSubscriptionPlan) => {
    setSelectingPlanId(plan.id);
    try {
      let paymentUrl: string | null = null;

      let startedTrial = false;
      const code = promoCode.trim() || undefined;

      if (subscription?.subscription?.id) {
        // A plan change is not prorated: it starts a fresh cycle from the payment.
        const result = await changePlan({
          newPlanId: plan.id,
          promoCode: code,
          prorate: false,
          extendEndDate: false,
        });
        paymentUrl = result.paymentUrl;
      } else {
        const result = await subscribe({ planId: plan.id, promoCode: code });
        paymentUrl = result.paymentUrl;
        startedTrial = result.subscription.isTrial;
      }

      if (paymentUrl) {
        // Requires payment — redirect to Paystack checkout.
        // The subscription is PENDING until the payment verifies.
        onOpenChange(false);
        window.location.href = paymentUrl;
        return;
      }

      // No payment needed (trial start or a trial plan swap) — show success.
      onOpenChange(false);
      if (!subscription?.subscription?.id) {
        showSuccess(
          "Subscribed",
          startedTrial
            ? `Your ${plan.trialDays}-day free trial has started.`
            : "You are now subscribed.",
        );
      } else {
        showSuccess("Plan updated", "Your subscription plan has been updated.");
      }
    } catch (err) {
      showError("Error", getApiErrorMessage(err, "Failed to update subscription plan."));
      // 400s explain why (same plan, or a downgrade before the period ends).
    } finally {
      setSelectingPlanId(null);
    }
  };

  const isSwitchInFlight =
    isSubscribePending || isChangePending || selectingPlanId !== null;

  const currentPlanLabel =
    subscription?.subscription?.platformPlan?.name ??
    subscription?.subscription?.plan ??
    (subscription?.isTrial ? "Free trial" : "None");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90vh,720px)] !max-w-lg flex-col gap-0 p-0 sm:!max-w-xl">
        <DialogHeader className="shrink-0 space-y-1 border-b border-[#F4F4F4] px-6 py-4 text-left">
          <DialogTitle className="font-heading text-2xl font-semibold tracking-wide uppercase">
            Adjust your plan
          </DialogTitle>
          <DialogDescription className="text-left">
            Current plan:{" "}
            <span className="font-medium text-foreground">
              {currentPlanLabel}
            </span>
          </DialogDescription>
          <p className="text-muted-foreground pt-1 text-xs">
            Tap a row to expand features. Use{" "}
            <span className="font-medium">Select</span> to choose a plan.
          </p>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {isLoading && (
            <div className="flex flex-col gap-4">
              {Array.from({ length: 3 }).map((_, idx) => (
                <Card
                  key={`plans-skeleton-${idx}`}
                  className="shadow-none border-[#F4F4F4]"
                >
                  <div className="flex items-start gap-3 p-4">
                    <Skeleton className="mt-1 size-5 shrink-0 rounded" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <Skeleton className="h-5 w-48" />
                      <Skeleton className="h-6 w-32" />
                      <Skeleton className="h-4 w-full" />
                    </div>
                    <Skeleton className="h-9 w-20 shrink-0" />
                  </div>
                </Card>
              ))}
            </div>
          )}
          {!isLoading && error && (
            <QueryError
              title="Failed to load plans"
              error={error}
              onRetry={() => void refetch()}
            />
          )}
          {!isLoading && !error && plans.length === 0 && (
            <p className="text-muted-foreground text-sm">
              No subscription plans are currently available.
            </p>
          )}
          {!isLoading && !error && plans.length > 0 && !planToConfirm && (
            <div className="flex flex-col gap-4">
              {showFreeTrialCard && (
                <FreeTrialPlanRow
                  daysRemaining={subscription?.daysRemaining ?? 0}
                  expanded={expandedId === FREE_TRIAL_ROW_ID}
                  onExpandedChange={(next) =>
                    setPlanExpanded(FREE_TRIAL_ROW_ID, next)
                  }
                />
              )}
              {plans.map((plan) => {
                const isCurrent = Boolean(
                  currentPlanId && plan.id === currentPlanId,
                );

                return (
                  <PaidPlanRow
                    key={plan.id}
                    plan={plan}
                    isCurrent={isCurrent}
                    isSelectingThisPlan={selectingPlanId === plan.id}
                    isSwitchInFlight={isSwitchInFlight}
                    expanded={expandedId === plan.id}
                    offersTrial={offersTrial}
                    onExpandedChange={(next) => setPlanExpanded(plan.id, next)}
                    onSelect={() => setPlanToConfirm(plan)}
                  />
                );
              })}
            </div>
          )}
          {planToConfirm && (
            <div className="space-y-4">
              <h3 className="font-semibold">Confirm your choice</h3>
              <dl className="space-y-2 text-sm">
                {subscription?.subscription?.id ? (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Current</dt>
                    <dd className="text-right">
                      {currentPlanLabel}
                      {subscription.subscription.platformPlan
                        ? ` · ${formatPlanPrice(
                            subscription.subscription.platformPlan.price,
                            subscription.subscription.platformPlan.billingPeriod,
                          )}`
                        : ""}
                    </dd>
                  </div>
                ) : null}
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">New</dt>
                  <dd className="text-right font-medium">
                    {planToConfirm.name} ·{" "}
                    {formatPlanPrice(
                      planToConfirm.price,
                      planToConfirm.billingPeriod,
                    )}
                  </dd>
                </div>
              </dl>
              <p className="text-muted-foreground text-sm">
                {subscription?.subscription?.id
                  ? "Upgrades are paid at Paystack first, and the new plan applies once the payment succeeds. The new plan starts a fresh billing cycle from the payment, with no credit for unused time. Moving to a cheaper plan is only possible after your current period ends."
                  : "If a payment is needed you'll go to Paystack to complete it."}
              </p>
              <div className="space-y-1.5">
                <Label htmlFor="plan-promo-code">Promo code (optional)</Label>
                <div className="flex gap-2">
                  <Input
                    id="plan-promo-code"
                    value={promoCode}
                    onChange={(event) => {
                      setPromoCode(event.target.value);
                      setPromoPreview(null);
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!promoCode.trim() || isSwitchInFlight}
                    loading={isCheckingPromo}
                    onClick={() => void checkPromoCode(planToConfirm.id)}
                  >
                    Check
                  </Button>
                </div>
                {promoPreview && (
                  <p
                    role="status"
                    className={cn(
                      "text-sm",
                      promoPreview.valid ? "text-foreground" : "text-destructive",
                    )}
                  >
                    {promoPreview.valid
                      ? `Code applies: ${
                          promoPreview.discountType === "percentage"
                            ? `${promoPreview.discount}% off`
                            : `${formatMonthlyPriceNgn(promoPreview.discount)} off`
                        }.`
                      : (promoPreview.message ?? "This code cannot be used.")}
                  </p>
                )}
              </div>
              <div className="flex justify-end gap-3">
                <Button
                  variant="outline"
                  disabled={isSwitchInFlight}
                  onClick={() => setPlanToConfirm(null)}
                >
                  Back
                </Button>
                <Button
                  loading={isSwitchInFlight}
                  onClick={() => void handleChoosePlan(planToConfirm)}
                >
                  Confirm
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

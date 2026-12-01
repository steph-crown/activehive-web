import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { QueryError } from "@/components/molecules/query-error";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DataTable } from "@/components/molecules/data-table";
import { DashboardLayout } from "@/features/dashboard/components/dashboard-layout";
import { IconDotsVertical } from "@tabler/icons-react";
import { useNavigate, useParams } from "react-router-dom";
import * as React from "react";
import {
  useRenewalHistoryQuery,
  useSubscriptionQuery,
  useSubscriptionsQuery,
} from "../services";
import { SUBSCRIPTION_STATUS } from "../types";
import type { Subscription } from "../types";
import { type ColumnDef } from "@tanstack/react-table";
import {
  UpdateSubscriptionStatusModal,
  CancelSubscriptionModal,
  ChangeSubscriptionPlanModal,
} from "./subscription-action-modals";
import { formatDisplayDate, formatDisplayDateTime } from "@/lib/display-datetime";
import { formatNgn } from "@/lib/format-ngn";
import {
  subscriptionGymName,
  subscriptionLocationName,
  subscriptionMemberEmail,
  subscriptionMemberFullName,
  subscriptionPlanName,
} from "@/features/members/lib/subscription-display";

export function SubscriptionDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    data: subscription,
    isLoading,
    isError,
    error,
    refetch,
  } = useSubscriptionQuery(id || "");
  const [selectedSubscription, setSelectedSubscription] =
    React.useState<Subscription | null>(null);
  const history = useRenewalHistoryQuery(id || "");
  const [isUpdateStatusOpen, setIsUpdateStatusOpen] = React.useState(false);
  const [isCancelOpen, setIsCancelOpen] = React.useState(false);
  const [isChangePlanOpen, setIsChangePlanOpen] = React.useState(false);

  // Fetch all subscriptions for the table
  // Wait for the record: without a memberId the API returns everyone's subscriptions.
  const memberId = subscription?.memberId;
  const { data: subscriptionsResponse } = useSubscriptionsQuery(
    { memberId, limit: 50, page: 1 },
    { enabled: Boolean(memberId) },
  );
  const subscriptionsData = memberId ? subscriptionsResponse?.data : undefined;

  const handleUpdateStatus = (sub: Subscription) => {
    setSelectedSubscription(sub);
    setIsUpdateStatusOpen(true);
  };

  const handleCancel = (sub: Subscription) => {
    setSelectedSubscription(sub);
    setIsCancelOpen(true);
  };

  const handleChangePlan = (sub: Subscription) => {
    setSelectedSubscription(sub);
    setIsChangePlanOpen(true);
  };

  const handleActionSuccess = () => {
    setIsUpdateStatusOpen(false);
    setIsCancelOpen(false);
    setIsChangePlanOpen(false);
    setSelectedSubscription(null);
  };

  const getStatusVariant = React.useCallback((status: string) => {
    switch (status) {
      case SUBSCRIPTION_STATUS.ACTIVE:
        return "default";
      case SUBSCRIPTION_STATUS.CANCELLED:
        return "destructive";
      case SUBSCRIPTION_STATUS.EXPIRED:
        return "secondary";
      default:
        return "secondary";
    }
  }, []);

  const subscriptionColumns: ColumnDef<Subscription>[] = React.useMemo(
    () => [
      {
        accessorKey: "member.firstName",
        header: "Member",
        cell: ({ row }) => (
          <div className="font-medium">
            {subscriptionMemberFullName(row.original.member)}
          </div>
        ),
      },
      {
        accessorKey: "membershipPlan.name",
        header: "Plan",
        cell: ({ row }) => (
          <div className="text-sm">
            {subscriptionPlanName(row.original.membershipPlan)}
          </div>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
          const status = row.getValue("status") as string;
          const variant =
            status === SUBSCRIPTION_STATUS.ACTIVE
              ? "default"
              : status === SUBSCRIPTION_STATUS.CANCELLED
                ? "destructive"
                : "secondary";
          return (
            <Badge variant={variant} className="capitalize">
              {status}
            </Badge>
          );
        },
      },
      {
        accessorKey: "price",
        header: () => <div className="text-right">Amount</div>,
        cell: ({ row }) => {
          const amount = row.getValue("price") as number;
          return (
            <div className="text-right font-medium">
              {formatNgn(amount, { decimals: true })}
            </div>
          );
        },
      },
      {
        accessorKey: "startDate",
        header: "Start Date",
        cell: ({ row }) => (
          <div>{formatDisplayDate(row.getValue("startDate"))}</div>
        ),
      },
      {
        accessorKey: "endDate",
        header: "End Date",
        cell: ({ row }) => (
          <div>{formatDisplayDate(row.getValue("endDate"))}</div>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => {
          const sub = row.original;
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0">
                  <IconDotsVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem
                  onClick={() => navigate(`/dashboard/subscriptions/${sub.id}`)}
                >
                  View
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleUpdateStatus(sub)}>
                  Update Status
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => handleChangePlan(sub)}>
                  Change Plan
                </DropdownMenuItem>
                {sub.status !== SUBSCRIPTION_STATUS.CANCELLED ? (
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => handleCancel(sub)}
                  >
                    Cancel
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
    ],
    [navigate, handleUpdateStatus, handleCancel, handleChangePlan],
  );

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex flex-col gap-4 px-4 py-4 md:gap-6 md:px-6 md:py-6">
          <Skeleton className="h-10 w-72" />
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <Skeleton className="h-5 w-44" />
                <Skeleton className="h-4 w-64 mt-2" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4 mt-3" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <Skeleton className="h-5 w-56" />
                <Skeleton className="h-4 w-40 mt-2" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3 mt-3" />
              </CardContent>
            </Card>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (isError) {
    return (
      <DashboardLayout>
        <div className="px-4 py-6 lg:px-6">
          <QueryError
            error={error}
            title="Could not load this subscription"
            onRetry={() => void refetch()}
          />
        </div>
      </DashboardLayout>
    );
  }

  if (!subscription) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-10">
          <p className="text-muted-foreground">Subscription not found</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="px-4 lg:px-6">
          <Button
            variant="ghost"
            onClick={() => navigate("/dashboard/subscriptions")}
            className="mb-4"
          >
            ← Back to Subscriptions
          </Button>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-3xl font-medium">Subscription Details</h1>
              <p className="text-muted-foreground mt-1 text-sm">
                View detailed information about this subscription
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => handleUpdateStatus(subscription)}
              >
                Update Status
              </Button>
              <Button
                variant="outline"
                onClick={() => handleChangePlan(subscription)}
              >
                Change Plan
              </Button>
              {subscription.status !== SUBSCRIPTION_STATUS.CANCELLED ? (
                <Button
                  variant="destructive"
                  onClick={() => handleCancel(subscription)}
                >
                  Cancel Subscription
                </Button>
              ) : null}
            </div>
          </div>
        </div>

        <div className="px-4 lg:px-6 space-y-6">
          {/* Subscription Overview */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Subscription Overview</CardTitle>
                  <CardDescription>
                    Subscription ID: {subscription.id}
                  </CardDescription>
                </div>
                <Badge variant={getStatusVariant(subscription.status)}>
                  {subscription.status.toUpperCase()}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Type</p>
                  <p className="font-medium capitalize">{subscription.type}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Price</p>
                  <p className="font-medium">
                    {formatNgn(subscription.price, { decimals: true })}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Start Date</p>
                  <p className="font-medium">
                    {formatDisplayDate(subscription.startDate)}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">End Date</p>
                  <p className="font-medium">
                    {formatDisplayDate(subscription.endDate)}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">
                    Days Remaining
                  </p>
                  <p
                    className={`font-medium ${
                      subscription.isExpiringSoon &&
                      subscription.status === SUBSCRIPTION_STATUS.ACTIVE
                        ? "text-orange-600"
                        : ""
                    }`}
                  >
                    {subscription.daysRemaining}
                  </p>
                </div>
                {subscription.autoRenew !== undefined && (
                  <div>
                    <p className="text-sm text-muted-foreground">Auto Renew</p>
                    <p className="font-medium">
                      {subscription.autoRenew ? "Yes" : "No"}
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Member Information */}
          <Card>
            <CardHeader>
              <CardTitle>Member Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Name</p>
                  <p className="font-medium">
                    {subscriptionMemberFullName(subscription.member)}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Email</p>
                  <p className="font-medium">
                    {subscriptionMemberEmail(subscription.member)}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Phone</p>
                  <p className="font-medium">
                    {subscription.member?.phoneNumber || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Member ID</p>
                  <p className="font-medium">{subscription.member?.id || "—"}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Membership Plan Information */}
          <Card>
            <CardHeader>
              <CardTitle>Membership Plan</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Plan Name</p>
                  <p className="font-medium">
                    {subscriptionPlanName(subscription.membershipPlan)}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Duration</p>
                  <p className="font-medium capitalize">
                    {subscription.membershipPlan?.duration || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Plan Price</p>
                  <p className="font-medium">
                    {subscription.membershipPlan?.price != null
                      ? formatNgn(subscription.membershipPlan.price, {
                          decimals: true,
                        })
                      : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Plan ID</p>
                  <p className="font-medium">
                    {subscription.membershipPlan?.id || "—"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Location Information */}
          <Card>
            <CardHeader>
              <CardTitle>Location</CardTitle>
            </CardHeader>
            <CardContent>
              <div>
                <p className="text-sm text-muted-foreground">Location Name</p>
                <p className="font-medium">
                  {subscriptionLocationName(subscription.location)}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Gym Information */}
          <Card>
            <CardHeader>
              <CardTitle>Gym</CardTitle>
            </CardHeader>
            <CardContent>
              <div>
                <p className="text-sm text-muted-foreground">Gym Name</p>
                <p className="font-medium">
                  {subscriptionGymName(subscription.gym)}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Timestamps */}
          <Card>
            <CardHeader>
              <CardTitle>Timestamps</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div>
                <p className="text-sm text-muted-foreground">Created At</p>
                <p className="font-medium">
                  {formatDisplayDateTime(subscription.createdAt)}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Updated At</p>
                <p className="font-medium">
                  {formatDisplayDateTime(subscription.updatedAt)}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Renewal history</CardTitle>
              <CardDescription>
                Purchases, renewals and plan changes paid for this subscription.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {history.isError ? (
                <QueryError
                  title="We couldn't load the history"
                  error={history.error}
                  onRetry={() => void history.refetch()}
                />
              ) : history.isLoading ? (
                <Skeleton className="h-16 w-full" />
              ) : (history.data ?? []).length === 0 ? (
                <p className="text-muted-foreground text-sm">No payments yet.</p>
              ) : (
                <div className="space-y-2">
                  {(history.data ?? []).map((entry) => (
                    <div
                      key={entry.paymentId}
                      className="flex items-start justify-between gap-3 border-b pb-2 text-sm"
                    >
                      <div>
                        <p className="font-medium capitalize">
                          {entry.kind.replace("_", " ")}
                        </p>
                        <p className="text-muted-foreground text-xs">
                          {entry.paidAt ? formatDisplayDateTime(entry.paidAt) : "-"}
                          {entry.promoCode ? ` - code ${entry.promoCode}` : ""}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">
                          {formatNgn(entry.amount, { decimals: true })}
                        </p>
                        <p className="text-muted-foreground text-xs capitalize">
                          {entry.status}
                          {entry.paymentMethod ? ` - ${entry.paymentMethod}` : ""}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Related Subscriptions Table */}
          <Card>
            <CardHeader>
              <CardTitle>Related Subscriptions</CardTitle>
              <CardDescription>
                All subscriptions for{" "}
                {subscriptionMemberFullName(subscription.member)}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DataTable
                data={subscriptionsData || []}
                columns={subscriptionColumns}
                getRowId={(row) => row.id}
                emptyMessage="No related subscriptions found."
              />
            </CardContent>
          </Card>
        </div>
      </div>

      <UpdateSubscriptionStatusModal
        open={isUpdateStatusOpen}
        onOpenChange={setIsUpdateStatusOpen}
        subscription={selectedSubscription}
        onSuccess={handleActionSuccess}
      />

      <CancelSubscriptionModal
        open={isCancelOpen}
        onOpenChange={setIsCancelOpen}
        subscription={selectedSubscription}
        onSuccess={handleActionSuccess}
      />

      <ChangeSubscriptionPlanModal
        open={isChangePlanOpen}
        onOpenChange={setIsChangePlanOpen}
        subscription={selectedSubscription}
        onSuccess={handleActionSuccess}
      />
    </DashboardLayout>
  );
}

import { apiClient } from "@/lib/api-client";
import type {
  GymOwnerSubscriptionPlansResponse,
  MySubscriptionResponse,
  ChangePlanPayload,
  CancelSubscriptionPayload,
  CancelSubscriptionResponse,
  SubscribeResponse,
  ChangePlanResponse,
  SubscriptionPayment,
  ToggleAutoRenewResponse,
} from "../types";

const subscriptionsBasePath = "/api/subscriptions";
const gymOwnerRegistrationBasePath = "/api/gym-owner-registration";
const adminSubscriptionPlansPath = "/api/admin/subscription-plans";

export const billingApi = {
  getMySubscription: (): Promise<MySubscriptionResponse> =>
    apiClient.get<MySubscriptionResponse>(
      `${subscriptionsBasePath}/my-subscription`,
    ),

  getAvailablePlans: (): Promise<GymOwnerSubscriptionPlansResponse> =>
    apiClient.get<GymOwnerSubscriptionPlansResponse>(
      `${gymOwnerRegistrationBasePath}/subscription-plans`,
    ),

  subscribe: (planId: string, promoCode?: string): Promise<SubscribeResponse> =>
    apiClient.post<SubscribeResponse>(`${adminSubscriptionPlansPath}/subscribe`, {
      planId,
      ...(promoCode ? { promoCode } : {}),
    }),

  changePlan: (payload: ChangePlanPayload): Promise<ChangePlanResponse> =>
    apiClient.post<ChangePlanResponse>(
      `${adminSubscriptionPlansPath}/change-plan`,
      payload,
    ),

  cancelSubscription: (
    payload?: CancelSubscriptionPayload,
  ): Promise<CancelSubscriptionResponse> =>
    apiClient.patch<CancelSubscriptionResponse>(`${adminSubscriptionPlansPath}/cancel`, payload ?? {}),

  /** Payments recorded against the owner's platform subscription. */
  getSubscriptionPayments: (
    subscriptionId: string,
  ): Promise<SubscriptionPayment[]> =>
    apiClient.get<SubscriptionPayment[]>(
      `/api/payments/subscriptions/${subscriptionId}`,
    ),

  toggleAutoRenew: (
    subscriptionId: string,
    enable: boolean,
  ): Promise<ToggleAutoRenewResponse> =>
    apiClient.put<ToggleAutoRenewResponse>(
      `/api/auto-renewal/subscription/${subscriptionId}/toggle`,
      { enable },
    ),
};

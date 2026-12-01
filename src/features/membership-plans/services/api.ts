import { apiClient } from "@/lib/api-client";
import type {
  MembershipPlan,
  MembershipPlanWithPromoCodes,
  CreateMembershipPlanPayload,
  UpdateMembershipPlanPayload,
  DuplicateMembershipPlanPayload,
  AddPromoCodePayload,
  TogglePromoCodePayload,
  UpdatePromoCodePayload,
  PromoRedemptionsPage,
  PromoValidationResult,
} from "../types";

const membershipPlansPath = "/api/membership-plans";

/** Path segment for promo code (may contain special characters). */
const promoCodePath = (code: string) => encodeURIComponent(code);

export const membershipPlansApi = {
  getMembershipPlans: (locationId?: string): Promise<MembershipPlan[]> => {
    const params = locationId ? { locationId } : {};
    return apiClient.get<MembershipPlan[]>(membershipPlansPath, { params });
  },
  getMembershipPlanById: (id: string): Promise<MembershipPlanWithPromoCodes> =>
    apiClient.get<MembershipPlanWithPromoCodes>(`${membershipPlansPath}/${id}`),
  createMembershipPlan: (
    payload: CreateMembershipPlanPayload
  ): Promise<MembershipPlan> =>
    apiClient.post<MembershipPlan>(membershipPlansPath, payload),
  updateMembershipPlan: (
    id: string,
    payload: UpdateMembershipPlanPayload
  ): Promise<MembershipPlan> =>
    apiClient.put<MembershipPlan>(`${membershipPlansPath}/${id}`, payload),
  deleteMembershipPlan: (id: string): Promise<{ message: string }> =>
    apiClient.delete<{ message: string }>(`${membershipPlansPath}/${id}`),
  duplicateMembershipPlan: (
    id: string,
    payload: DuplicateMembershipPlanPayload
  ): Promise<MembershipPlan> =>
    apiClient.post<MembershipPlan>(
      `${membershipPlansPath}/${id}/duplicate`,
      payload
    ),
  addPromoCode: (
    id: string,
    payload: AddPromoCodePayload
  ): Promise<MembershipPlanWithPromoCodes> =>
    apiClient.post<MembershipPlanWithPromoCodes>(
      `${membershipPlansPath}/${id}/promo-codes`,
      payload
    ),
  updatePromoCode: (
    id: string,
    code: string,
    payload: UpdatePromoCodePayload
  ): Promise<MembershipPlanWithPromoCodes> =>
    apiClient.patch<MembershipPlanWithPromoCodes>(
      `${membershipPlansPath}/${id}/promo-codes/${promoCodePath(code)}`,
      payload
    ),
  getPromoRedemptions: (
    id: string,
    params: { code?: string; page: number; limit: number }
  ): Promise<PromoRedemptionsPage> =>
    apiClient.get<PromoRedemptionsPage>(
      `${membershipPlansPath}/${id}/promo-codes/redemptions`,
      { params }
    ),
  removePromoCode: (
    id: string,
    code: string
  ): Promise<MembershipPlanWithPromoCodes> =>
    apiClient.delete<MembershipPlanWithPromoCodes>(
      `${membershipPlansPath}/${id}/promo-codes/${promoCodePath(code)}`
    ),
  togglePromoCode: (
    id: string,
    code: string,
    payload: TogglePromoCodePayload
  ): Promise<MembershipPlanWithPromoCodes> =>
    apiClient.patch<MembershipPlanWithPromoCodes>(
      `${membershipPlansPath}/${id}/promo-codes/${promoCodePath(code)}/toggle`,
      payload
    ),
  validatePromoCode: (
    planId: string,
    promoCode: string
  ): Promise<PromoValidationResult> =>
    apiClient.post<PromoValidationResult>(
      `${membershipPlansPath}/${planId}/promo-codes/validate`,
      { promoCode }
    ),
};

import {
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import * as React from "react";
import { formatDisplayDate } from "@/lib/display-datetime";
import { formatNgn } from "@/lib/format-ngn";
import { membershipPlansApi } from "./api";
import type {
  MembershipPlan,
  MembershipPlanWithPromoCodes,
  CreateMembershipPlanPayload,
  UpdateMembershipPlanPayload,
  DuplicateMembershipPlanPayload,
  AddPromoCodePayload,
  TogglePromoCodePayload,
  UpdatePromoCodePayload,
  PromoCode,
} from "../types";

export const membershipPlansQueryKeys = {
  all: ["membership-plans"] as const,
  list: (locationId?: string) =>
    [...membershipPlansQueryKeys.all, "list", locationId] as const,
  detail: (id: string) => [...membershipPlansQueryKeys.all, "detail", id] as const,
};

export const useMembershipPlansQuery = (locationId?: string) =>
  useQuery<MembershipPlan[]>({
    queryKey: membershipPlansQueryKeys.list(locationId),
    queryFn: () => membershipPlansApi.getMembershipPlans(locationId),
  });

export const useMembershipPlanQuery = (id: string) =>
  useQuery<MembershipPlanWithPromoCodes>({
    queryKey: membershipPlansQueryKeys.detail(id),
    queryFn: () => membershipPlansApi.getMembershipPlanById(id),
    enabled: !!id,
  });

export type PromoCodeStatus =
  | "active"
  | "inactive"
  | "scheduled"
  | "used up"
  | "expired";

/** All promo codes across plans, for the marketing list. */
export type PromoCodeCatalogRow = {
  id: string;
  locationId: string;
  location: string;
  planName: string;
  code: string;
  typeLabel: string;
  valueDisplay: string;
  usesDisplay: string;
  status: PromoCodeStatus;
  expiresDisplay: string;
  plan: MembershipPlanWithPromoCodes;
  promo: PromoCode;
};

function catalogStatus(promo: PromoCode): PromoCodeStatus {
  const now = Date.now();
  const end = new Date(promo.validUntil).getTime();
  if (Number.isNaN(end) || now > end) return "expired";
  if (promo.maxUses && (promo.currentUses ?? 0) >= promo.maxUses) {
    return "used up";
  }
  if (!promo.isActive) return "inactive";
  const start = new Date(promo.validFrom).getTime();
  return Number.isNaN(start) || now >= start ? "active" : "scheduled";
}

const formatPromoValue = (promo: PromoCode): string =>
  promo.discountType === "percentage"
    ? `${promo.discountValue}%`
    : formatNgn(Number(promo.discountValue), { decimals: true });

export function usePromoCodesCatalogQuery() {
  // The plan list already carries each plan's promo codes.
  const { data: plans, isLoading, error, refetch } = useMembershipPlansQuery();

  const rows = React.useMemo(
    (): PromoCodeCatalogRow[] =>
      (plans ?? []).flatMap((plan) =>
        (plan.promoCodes ?? []).map((promo) => {
          const uses = promo.currentUses ?? 0;
          const max = promo.maxUses;
          return {
            id: `${plan.id}::${promo.code}`,
            locationId: plan.locationId,
            location: plan.location?.locationName || "—",
            planName: plan.name,
            code: promo.code,
            typeLabel:
              promo.discountType === "percentage" ? "Percentage" : "Fixed",
            valueDisplay: formatPromoValue(promo),
            usesDisplay: max != null ? `${uses} / ${max}` : String(uses),
            status: catalogStatus(promo),
            expiresDisplay: formatDisplayDate(promo.validUntil),
            plan,
            promo,
          };
        }),
      ),
    [plans],
  );

  return { rows, isLoading, error, refetch };
}

export const useCreateMembershipPlanMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateMembershipPlanPayload) =>
      membershipPlansApi.createMembershipPlan(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: membershipPlansQueryKeys.all,
      });
    },
  });
};

export const useUpdateMembershipPlanMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateMembershipPlanPayload;
    }) => membershipPlansApi.updateMembershipPlan(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: membershipPlansQueryKeys.all,
      });
      queryClient.invalidateQueries({
        queryKey: membershipPlansQueryKeys.detail(variables.id),
      });
    },
  });
};

export const useDeleteMembershipPlanMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => membershipPlansApi.deleteMembershipPlan(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: membershipPlansQueryKeys.all,
      });
    },
  });
};

export const useDuplicateMembershipPlanMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: DuplicateMembershipPlanPayload;
    }) => membershipPlansApi.duplicateMembershipPlan(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: membershipPlansQueryKeys.all,
      });
    },
  });
};

export const useUpdatePromoCodeMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      code,
      payload,
    }: {
      id: string;
      code: string;
      payload: UpdatePromoCodePayload;
    }) => membershipPlansApi.updatePromoCode(id, code, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: membershipPlansQueryKeys.all });
    },
  });
};

export const usePromoRedemptionsQuery = (
  planId: string | null,
  code: string,
  page: number,
) =>
  useQuery({
    queryKey: [
      ...membershipPlansQueryKeys.all,
      "redemptions",
      planId,
      code,
      page,
    ] as const,
    queryFn: () =>
      membershipPlansApi.getPromoRedemptions(planId as string, {
        code,
        page,
        limit: 20,
      }),
    enabled: Boolean(planId),
  });

export const useAddPromoCodeMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: AddPromoCodePayload;
    }) => membershipPlansApi.addPromoCode(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: membershipPlansQueryKeys.detail(variables.id),
      });
      queryClient.invalidateQueries({
        queryKey: membershipPlansQueryKeys.all,
      });
    },
  });
};

export const useRemovePromoCodeMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, code }: { id: string; code: string }) =>
      membershipPlansApi.removePromoCode(id, code),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: membershipPlansQueryKeys.detail(variables.id),
      });
      queryClient.invalidateQueries({
        queryKey: membershipPlansQueryKeys.all,
      });
    },
  });
};

export const useTogglePromoCodeMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      code,
      payload,
    }: {
      id: string;
      code: string;
      payload: TogglePromoCodePayload;
    }) => membershipPlansApi.togglePromoCode(id, code, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: membershipPlansQueryKeys.detail(variables.id),
      });
      queryClient.invalidateQueries({
        queryKey: membershipPlansQueryKeys.all,
      });
    },
  });
};

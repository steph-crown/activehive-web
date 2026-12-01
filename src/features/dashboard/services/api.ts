import { apiClient } from "@/lib/api-client";
import type {
  GymOwnerAnalyticsDashboard,
  MemberGrowthChartResponse,
  RevenueTrendChartResponse,
  WeeklyAttendanceChartResponse,
  MemberMixChartResponse,
} from "../types";

const gymOwnerAnalyticsDashboardPath = "/api/gym-owner/analytics/dashboard";
const memberGrowthChartPath =
  "/api/gym-owner/analytics/charts/member-growth";
const revenueTrendChartPath =
  "/api/gym-owner/analytics/charts/revenue-trend";
const weeklyAttendanceChartPath =
  "/api/gym-owner/analytics/weekly-attendance";
const memberMixChartPath = "/api/gym-owner/analytics/member-mix";
const exportAnalyticsCsvPath =
  "/api/gym-owner/analytics/export/analytics";

export type GymOwnerAnalyticsDashboardParams = {
  /** Only when a branch is selected in the header location filter (omit for "Global"). */
  locationId?: string;
  startDate?: string;
  endDate?: string;
};

function analyticsQueryParams(
  params: GymOwnerAnalyticsDashboardParams,
): Record<string, string> {
  const query: Record<string, string> = {};
  if (params.locationId) query.locationId = params.locationId;
  if (params.startDate) query.startDate = params.startDate;
  if (params.endDate) query.endDate = params.endDate;
  return query;
}

export const dashboardApi = {
  getGymOwnerAnalyticsDashboard: (
    params: GymOwnerAnalyticsDashboardParams = {},
  ): Promise<GymOwnerAnalyticsDashboard> =>
    apiClient.get<GymOwnerAnalyticsDashboard>(
      gymOwnerAnalyticsDashboardPath,
      { params: analyticsQueryParams(params) },
    ),

  getMemberGrowthChart: (
    params: GymOwnerAnalyticsDashboardParams = {},
  ): Promise<MemberGrowthChartResponse> =>
    apiClient.get<MemberGrowthChartResponse>(memberGrowthChartPath, {
      params: analyticsQueryParams(params),
    }),

  getRevenueTrendChart: (
    params: GymOwnerAnalyticsDashboardParams = {},
  ): Promise<RevenueTrendChartResponse> =>
    apiClient.get<RevenueTrendChartResponse>(revenueTrendChartPath, {
      params: analyticsQueryParams(params),
    }),

  getWeeklyAttendanceChart: (
    params: GymOwnerAnalyticsDashboardParams = {},
  ): Promise<WeeklyAttendanceChartResponse> =>
    apiClient.get<WeeklyAttendanceChartResponse>(weeklyAttendanceChartPath, {
      params: analyticsQueryParams(params),
    }),

  getMemberMixChart: (
    params: GymOwnerAnalyticsDashboardParams = {},
  ): Promise<MemberMixChartResponse> =>
    apiClient.get<MemberMixChartResponse>(memberMixChartPath, {
      params: analyticsQueryParams(params),
    }),

  /** GET CSV — dashboard analytics summary. */
  exportAnalyticsCsv: async (
    params: GymOwnerAnalyticsDashboardParams = {},
  ): Promise<Blob> => {
    const blob = await apiClient.getBlob(exportAnalyticsCsvPath, {
      params: analyticsQueryParams(params),
    });
    // The API writes money with a dollar sign; amounts are naira. The BOM
    // keeps Excel from misreading the naira sign.
    const csv = (await blob.text()).replace(/\$(?=\d)/g, "₦");
    return new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  },
};

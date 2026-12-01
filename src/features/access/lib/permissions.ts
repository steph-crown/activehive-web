export type AccessRequirement =
  /** Any signed-in dashboard user. */
  | "any"
  /** Gym owners only: the API for these pages rejects staff. */
  | "owner"
  /** Gym owners, or staff holding one of these permission codes. */
  | readonly string[];

/**
 * Routes check one spelling of a code and the seeds create another
 * (`checkins.*` / `check-in.*`, `subscriptions.update` / `update-status`).
 * The API treats them as the same permission and GET /api/profile/permissions
 * returns every spelling, but listing both here keeps the UI correct either way.
 */
export const PERMISSIONS = {
  membersView: ["members.view"],
  membersEdit: ["members.edit"],
  membersSuspend: ["members.suspend"],
  subscriptionsView: ["subscriptions.view"],
  subscriptionsUpdate: ["subscriptions.update", "subscriptions.update-status"],
  subscriptionsCancel: ["subscriptions.cancel"],
  subscriptionsChangePlan: [
    "subscriptions.change_plan",
    "subscriptions.change-plan",
  ],
  membersExport: ["members.export"],
  membersViewDetails: ["members.view-details", "members.view"],
  membersDocumentsManage: ["members.documents.manage"],
  membersRecordPayment: ["members.record-payment"],
  membersAssignPlan: ["members.assign-plan"],
  trainersEdit: ["trainers.edit"],
  trainersSuspend: ["trainers.suspend"],
  staffUsersEdit: ["staff.users.edit"],
  staffUsersDelete: ["staff.users.delete"],
  staffRolesDelete: ["staff.roles.delete"],
  locationsUpdate: ["locations.update"],
  classesAttendanceManage: ["classes.attendance.manage"],
  classesBookingsManage: ["classes.bookings.manage"],
  checkInsView: ["checkins.view", "check-in.view"],
  checkInsCreate: ["checkins.create", "check-in.create"],
} as const;

export const DASHBOARD_ROLES = ["gym_owner", "staff"] as const;

export const isDashboardRole = (role: string | null | undefined) =>
  (DASHBOARD_ROLES as readonly string[]).includes(role ?? "");

const ROUTE_ACCESS: Array<[RegExp, AccessRequirement]> = [
  [/^\/profile\/?$/, "any"],
  [/^\/dashboard\/announcements\/?$/, "owner"],
  [/^\/dashboard\/terms\/?$/, "owner"],
  [/^\/dashboard\/members\/new\/?$/, "owner"],
  [/^\/dashboard\/members\/[^/]+\/edit\/?$/, PERMISSIONS.membersEdit],
  [/^\/dashboard\/members(\/[^/]+)?\/?$/, PERMISSIONS.membersView],
  [/^\/dashboard\/subscriptions(\/[^/]+)?\/?$/, PERMISSIONS.subscriptionsView],
  [/^\/dashboard\/check-in\/?$/, PERMISSIONS.checkInsView],
];

/** Anything not listed is owner-only. */
export const getRouteAccess = (pathname: string): AccessRequirement =>
  ROUTE_ACCESS.find(([pattern]) => pattern.test(pathname))?.[1] ?? "owner";

export const satisfiesAccess = (
  requirement: AccessRequirement,
  role: string | undefined,
  permissions: readonly string[],
) => {
  if (requirement === "any") return true;
  if (role === "gym_owner") return true;
  if (role !== "staff" || requirement === "owner") return false;
  return requirement.some((code) => permissions.includes(code));
};

const STAFF_LANDING_PAGES = [
  "/dashboard/check-in",
  "/dashboard/members",
  "/dashboard/subscriptions",
];

export const getHomePath = (
  role: string | undefined,
  permissions: readonly string[],
) => {
  if (role === "gym_owner") return "/dashboard";
  return (
    STAFF_LANDING_PAGES.find((path) =>
      satisfiesAccess(getRouteAccess(path), role, permissions),
    ) ?? "/profile"
  );
};

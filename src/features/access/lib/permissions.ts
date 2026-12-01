export type AccessRequirement =
  /** Any signed-in dashboard user. */
  | "any"
  /** Gym owners only: the API for these pages rejects staff. */
  | "owner"
  /** Gym owners, or staff holding one of these permission codes. */
  | readonly string[];

/**
 * The API currently checks `checkins.*` while the seeded permissions are
 * `check-in.*`, so either spelling grants access in the UI.
 */
export const PERMISSIONS = {
  membersView: ["members.view"],
  subscriptionsView: ["subscriptions.view"],
  subscriptionsUpdate: ["subscriptions.update"],
  subscriptionsCancel: ["subscriptions.cancel"],
  subscriptionsChangePlan: ["subscriptions.change_plan"],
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
  [/^\/dashboard\/members\/[^/]+\/edit\/?$/, "owner"],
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

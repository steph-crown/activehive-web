import { useEffect, useState } from "react";
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { BlockLoader } from "@/components/loader/block-loader";
import { StatusScreen } from "@/components/molecules/status-screen";
import { Button } from "@/components/ui/button";
import { useMySubscriptionQuery } from "@/features/billing/services/queries";
import { useProfileQuery } from "@/features/profile/services/queries";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { useAuthStore } from "@/store/auth.store";
import { useAccess } from "../hooks/use-access";
import { getRouteAccess, isDashboardRole } from "../lib/permissions";

/** Signed-in gym owners and staff only. */
export function RequireAuth() {
  const location = useLocation();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  return <AuthenticatedRoutes />;
}

function AuthenticatedRoutes() {
  const logout = useAuthStore((state) => state.logout);
  const storedUser = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const { data: profile, error, isLoading, refetch } = useProfileQuery();

  useEffect(() => {
    if (!profile) return;
    const unchanged =
      storedUser?.id === profile.id &&
      storedUser.role === profile.role &&
      storedUser.status === profile.status;
    // A rejected owner is reported as 'pending' by the profile endpoint.
    if (unchanged || storedUser?.status === "rejected") return;
    setUser({
      id: profile.id,
      email: profile.email,
      firstName: profile.firstName,
      lastName: profile.lastName,
      role: profile.role,
      status: profile.status,
    });
  }, [profile, storedUser, setUser]);

  const role = profile?.role ?? storedUser?.role;
  const status = profile?.status ?? storedUser?.status;

  if (!role) {
    if (isLoading) return <BlockLoader />;
    return (
      <StatusScreen
        title="We couldn't load your account"
        description={getApiErrorMessage(error, "Please try again.")}
      >
        <Button onClick={() => void refetch()}>Try again</Button>
        <Button variant="outline" onClick={logout}>
          Log out
        </Button>
      </StatusScreen>
    );
  }

  if (!isDashboardRole(role)) {
    return (
      <StatusScreen
        title="This app is for gym owners and staff"
        description="Members and trainers sign in with the ActiveHive mobile app."
      >
        <Button onClick={logout}>Log out</Button>
      </StatusScreen>
    );
  }

  if (role === "gym_owner" && (status === "pending" || status === "rejected")) {
    return <Navigate to="/pending-approval" replace />;
  }

  return <Outlet />;
}

/** Blocks pages the signed-in role or permissions cannot use. */
export function RequireAccess() {
  const { pathname } = useLocation();
  const { can, isLoading, isError, refetch, homePath } = useAccess();

  if (isLoading) return <BlockLoader />;

  if (isError) {
    return (
      <StatusScreen
        title="We couldn't load your permissions"
        description="Check your connection and try again."
      >
        <Button onClick={() => void refetch()}>Try again</Button>
      </StatusScreen>
    );
  }

  if (!can(getRouteAccess(pathname))) {
    // The dashboard is the default landing page, so send staff somewhere useful.
    if (pathname === "/dashboard" && homePath !== pathname) {
      return <Navigate to={homePath} replace />;
    }
    return (
      <StatusScreen
        title="You don't have access to this page"
        description="Ask your gym owner if you need this permission."
      >
        <Button asChild>
          <Link to={homePath}>Go back</Link>
        </Button>
      </StatusScreen>
    );
  }

  return <Outlet />;
}

/**
 * Sends a gym owner without an active subscription to billing. Staff have no
 * subscription of their own, and a failed lookup is not proof of a lapsed one.
 */
export function RequireSubscription() {
  const { isOwner } = useAccess();
  const { data, isLoading } = useMySubscriptionQuery({ enabled: isOwner });

  if (!isOwner) return <Outlet />;
  if (isLoading) return <BlockLoader />;
  if (data && !data.isActive) {
    return <Navigate to="/billing" replace state={{ subscriptionRequired: true }} />;
  }

  return <Outlet />;
}

/** Login and signup pages: a signed-in user is sent to the app instead. */
export function GuestOnly() {
  // Decided on arrival only, so the login form can navigate after signing in.
  const [wasAuthenticated] = useState(
    () => useAuthStore.getState().isAuthenticated,
  );
  if (wasAuthenticated) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

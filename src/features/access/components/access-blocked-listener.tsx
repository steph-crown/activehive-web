import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { ACCESS_BLOCKED_EVENT, type AccessBlockedKind } from "@/lib/api-client";
import { billingQueryKeys } from "@/features/billing/services/queries";

const ALWAYS_OPEN_PATHS = ["/billing", "/pending-approval", "/profile"];

/**
 * Sends a gym owner who the API refuses (application not approved, or no
 * running subscription) to the screen that fixes it, instead of leaving a
 * page full of failed requests.
 */
export function AccessBlockedListener() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const { showError } = useToast();
  const lastHandledAt = useRef(0);

  useEffect(() => {
    const onBlocked = (event: Event) => {
      const kind = (event as CustomEvent<AccessBlockedKind>).detail;
      // A blocked page fires several failing requests at once; react once.
      if (Date.now() - lastHandledAt.current < 3000) return;
      lastHandledAt.current = Date.now();
      if (kind === "unapproved") {
        if (pathname !== "/pending-approval") {
          navigate("/pending-approval", { replace: true });
        }
        return;
      }
      void queryClient.invalidateQueries({
        queryKey: billingQueryKeys.mySubscription(),
      });
      if (!ALWAYS_OPEN_PATHS.includes(pathname)) {
        showError(
          "Subscription required",
          "Choose or renew a plan to keep using the dashboard.",
        );
        navigate("/billing", { replace: true, state: { subscriptionRequired: true } });
      }
    };
    window.addEventListener(ACCESS_BLOCKED_EVENT, onBlocked);
    return () => window.removeEventListener(ACCESS_BLOCKED_EVENT, onBlocked);
  }, [navigate, pathname, queryClient, showError]);

  return null;
}

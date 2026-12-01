import type { ReactNode } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { HelpCircle, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BlockLoader } from "@/components/loader/block-loader";
import { QueryError } from "@/components/molecules/query-error";
import { useProfileQuery } from "@/features/profile/services/queries";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { SUPPORT_EMAIL } from "@/lib/urls";
import { useAuthStore } from "@/store/auth.store";
import { useGymOwnerRegistrationStore } from "@/store/gym-owner-registration.store";
import {
  useCompleteRegistrationMutation,
  useResubmitApplicationMutation,
} from "../services/mutations";
import { useMyRegistrationQuery } from "../services/queries";

function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 text-center">
      <div className="space-y-4">
        <div className="bg-muted mx-auto flex size-16 items-center justify-center rounded-full">
          <Mail className="text-muted-foreground size-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="text-muted-foreground text-sm text-balance">{description}</p>
        </div>
      </div>
      <div className="flex flex-col gap-3">
        {children}
        <Button asChild variant="outline" size="lg" className="w-full">
          <a href={`mailto:${SUPPORT_EMAIL}`}>
            <HelpCircle className="mr-2 size-4" />
            Contact Support
          </a>
        </Button>
      </div>
    </div>
  );
}

const REVIEW_COPY =
  "Our team is reviewing your application. We'll email you once it's approved, and you can then log in to manage your gym.";

export function PendingApprovalPage() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  if (!isAuthenticated) {
    return (
      <Panel
        title="Application submitted"
        description={REVIEW_COPY}
      >
        <Button asChild size="lg" className="w-full">
          <Link to="/login">Log in</Link>
        </Button>
      </Panel>
    );
  }

  return <SignedInApplication />;
}

function SignedInApplication() {
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const logout = useAuthStore((state) => state.logout);
  const setRegistrationSession = useGymOwnerRegistrationStore(
    (state) => state.setSession,
  );
  const profile = useProfileQuery();
  const registration = useMyRegistrationQuery(true);
  const complete = useCompleteRegistrationMutation();
  const resubmit = useResubmitApplicationMutation();

  const logoutButton = (
    <Button
      variant="ghost"
      onClick={() => {
        logout();
        navigate("/login", { replace: true });
      }}
    >
      Log out
    </Button>
  );

  if (profile.data?.status === "active") {
    return <Navigate to="/dashboard" replace />;
  }

  if (registration.isLoading || profile.isLoading) return <BlockLoader />;

  const session = registration.data;

  const openStep = (path: string) => {
    if (!session) return;
    setRegistrationSession({ sessionId: session.sessionId, email: session.email });
    navigate(path);
  };

  const checkStatus = () => {
    void profile.refetch();
    void registration.refetch();
  };

  if (user?.status === "rejected") {
    const handleResubmit = async () => {
      if (!session) return;
      try {
        await resubmit.mutateAsync(session.sessionId);
        setUser({ ...user, status: "pending", rejectionReason: undefined });
        showSuccess("Application resubmitted", "It's back under review.");
        void registration.refetch();
      } catch (error) {
        showError("Couldn't resubmit", getApiErrorMessage(error, "Please try again."));
      }
    };

    return (
      <Panel
        title="Application not approved"
        description={
          user.rejectionReason
            ? `Reason: ${user.rejectionReason}`
            : "Update your details, then send the application again."
        }
      >
        {registration.isError ? (
          <QueryError error={registration.error} onRetry={checkStatus} />
        ) : (
          <>
            <Button variant="outline" onClick={() => openStep("/compliance-documents")}>
              Replace documents
            </Button>
            <Button variant="outline" onClick={() => openStep("/gym-branding")}>
              Update logo
            </Button>
            <Button
              size="lg"
              loading={resubmit.isPending}
              onClick={() => void handleResubmit()}
            >
              Resubmit application
            </Button>
          </>
        )}
        {logoutButton}
      </Panel>
    );
  }

  if (session && !session.completed) {
    const { step2, step3, step4 } = session.stepsCompleted;
    const nextStep = !step2
      ? "/gym-branding"
      : !step3
        ? "/compliance-documents"
        : "/gym-locations";

    const handleSubmit = async () => {
      try {
        await complete.mutateAsync({ sessionId: session.sessionId });
        showSuccess("Application submitted", "It's now under review.");
        void registration.refetch();
      } catch (error) {
        showError("Couldn't submit", getApiErrorMessage(error, "Please try again."));
      }
    };

    return (
      <Panel
        title="Your registration isn't finished"
        description="Your application hasn't been sent for review yet."
      >
        {step4 ? (
          <Button
            size="lg"
            loading={complete.isPending}
            onClick={() => void handleSubmit()}
          >
            Submit application
          </Button>
        ) : (
          <Button size="lg" onClick={() => openStep(nextStep)}>
            Continue setup
          </Button>
        )}
        {logoutButton}
      </Panel>
    );
  }

  return (
    <Panel title="Pending approval" description={REVIEW_COPY}>
      <Button size="lg" onClick={checkStatus} loading={profile.isFetching}>
        Check status
      </Button>
      {logoutButton}
    </Panel>
  );
}

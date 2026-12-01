import type { ReactNode } from "react";
import { useProfileQuery } from "@/features/profile/services/queries";
import { WelcomeMessageSkeleton } from "./dashboard-skeleton";

type WelcomeMessageProps = {
  endAdornment?: ReactNode;
};

export function WelcomeMessage({ endAdornment }: Readonly<WelcomeMessageProps>) {
  const { data: profile, isLoading } = useProfileQuery();
  const greeting = getGreeting();

  return (
    <div className="flex w-full flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0 flex-1">
        {isLoading ? (
          <WelcomeMessageSkeleton />
        ) : (
          <>
            <h2 className="text-2xl font-semibold">
              {greeting}
              {profile?.firstName ? `, ${profile.firstName}` : ""}! 👋
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Here's what's happening with your gym today.
            </p>
          </>
        )}
      </div>
      {endAdornment}
    </div>
  );
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

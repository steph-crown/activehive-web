import { useQuery } from "@tanstack/react-query";
import { gymOwnerRegistrationApi } from "./api";

export const gymOwnerRegistrationQueryKeys = {
  all: ["gym-owner-registration"] as const,
  sessionStatus: (sessionId: string | null) =>
    [...gymOwnerRegistrationQueryKeys.all, "session-status", sessionId] as const,
  mySession: () => [...gymOwnerRegistrationQueryKeys.all, "my-session"] as const,
};

export const useSessionStatusQuery = (sessionId: string | null) =>
  useQuery({
    queryKey: gymOwnerRegistrationQueryKeys.sessionStatus(sessionId),
    queryFn: () => gymOwnerRegistrationApi.getSessionStatus(sessionId as string),
    enabled: Boolean(sessionId),
  });

/** The signed-in owner's application and how far it has got. */
export const useMyRegistrationQuery = (enabled: boolean) =>
  useQuery({
    queryKey: gymOwnerRegistrationQueryKeys.mySession(),
    queryFn: async () => {
      const [session, status] = await Promise.all([
        gymOwnerRegistrationApi.getMySession(),
        gymOwnerRegistrationApi.getMySessionStatus(),
      ]);
      return { ...session, ...status };
    },
    enabled,
  });

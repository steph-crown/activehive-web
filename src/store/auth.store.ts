import { create } from "zustand";
import { persist } from "zustand/middleware";
import { queryClient } from "@/lib/query-client";
import { tokenStorage } from "@/lib/token-storage";
import { useGymOwnerRegistrationStore } from "./gym-owner-registration.store";
import { useLocationStore } from "./location.store";

export type AuthUser = {
  id: string;
  email: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  role?: string;
  status?: string;
  applicationStatus?: string;
  rejectionReason?: string;
};

type AuthStore = {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  setSession: (payload: {
    user: AuthUser;
    token: string;
    refreshToken?: string | null;
  }) => void;
  setTokens: (token: string, refreshToken: string) => void;
  setUser: (user: AuthUser) => void;
  /** Ends the session only if it still uses the token that was rejected. */
  expireSession: (rejectedToken: string) => void;
  logout: () => void;
};

/** Everything that belongs to the signed-in account must not outlive it. */
const clearAccountData = () => {
  queryClient.clear();
  useGymOwnerRegistrationStore.getState().reset();
  useLocationStore.getState().clearSelectedLocation();
};

const signedOut = { user: null, token: null, isAuthenticated: false };

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      user: null,
      token: tokenStorage.getAccessToken(),
      isAuthenticated: Boolean(tokenStorage.getAccessToken()),
      setSession: ({ user, token, refreshToken }) => {
        clearAccountData();
        tokenStorage.setTokens(token, refreshToken ?? null);
        set({ user, token, isAuthenticated: true });
      },
      setTokens: (token, refreshToken) => {
        tokenStorage.setTokens(token, refreshToken);
        set({ token, isAuthenticated: true });
      },
      setUser: (user) => set({ user }),
      expireSession: (rejectedToken) => {
        if (tokenStorage.getAccessToken() !== rejectedToken) return;
        clearAccountData();
        tokenStorage.clear();
        set(signedOut);
      },
      logout: () => {
        if (!get().isAuthenticated && !tokenStorage.getAccessToken()) return;
        clearAccountData();
        tokenStorage.clear();
        set(signedOut);
      },
    }),
    {
      name: "activehive_auth",
      // Tokens live in tokenStorage; only the profile summary is persisted here.
      partialize: (state) => ({ user: state.user }),
      merge: (persisted, current) => ({
        ...current,
        user: current.token
          ? ((persisted as Partial<AuthStore> | undefined)?.user ?? null)
          : null,
      }),
    },
  ),
);

// Keep other tabs in step when one signs in or out.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== "activehive_token") return;
    const token = event.newValue;
    if (!token) {
      queryClient.clear();
      useAuthStore.setState(signedOut);
      return;
    }
    useAuthStore.setState({ token, isAuthenticated: true });
  });
  window.addEventListener("storage", (event) => {
    if (event.key === "activehive_auth") void useAuthStore.persist.rehydrate();
  });
}

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** localStorage key for the persisted registration draft (sessionId and email). */
export const GYM_OWNER_REGISTRATION_STORAGE_KEY =
  "activehive:gym-owner-registration";

type GymOwnerRegistrationStore = {
  sessionId: string | null;
  email: string | null;
  setSession: (payload: { sessionId: string; email: string }) => void;
  reset: () => void;
};

export const useGymOwnerRegistrationStore =
  create<GymOwnerRegistrationStore>()(
    persist(
      (set) => ({
        sessionId: null,
        email: null,
        setSession: ({ sessionId, email }) => set({ sessionId, email }),
        reset: () => set({ sessionId: null, email: null }),
      }),
      {
        name: GYM_OWNER_REGISTRATION_STORAGE_KEY,
        storage: createJSONStorage(() => localStorage),
        version: 1,
        // Version 0 stored the signup password in plain text. Drop it.
        migrate: (persisted) => {
          const state = (persisted ?? {}) as Partial<GymOwnerRegistrationStore>;
          return {
            sessionId: state.sessionId ?? null,
            email: state.email ?? null,
          } as GymOwnerRegistrationStore;
        },
        partialize: (state) =>
          ({ sessionId: state.sessionId, email: state.email }) as GymOwnerRegistrationStore,
      },
    ),
  );

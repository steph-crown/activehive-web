import { useAuthStore } from "@/store/auth.store";

/** A rejected owner is editing their application before sending it again. */
export const useResubmitMode = () =>
  useAuthStore((state) => state.user?.status === "rejected");

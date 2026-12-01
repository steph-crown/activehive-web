import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { useResendInvitationMutation } from "../services";
import type { ResendInvitationResponse } from "../types";
import { ResendInvitationDialog } from "./resend-invitation-dialog";

/**
 * Resends a member's invitation and shows the fresh code so the gym can hand
 * it over directly when the email does not arrive.
 */
export function useResendInvitation() {
  const { showError } = useToast();
  const mutation = useResendInvitationMutation();
  const [result, setResult] = useState<ResendInvitationResponse | null>(null);

  const resend = async (memberId: string) => {
    try {
      setResult(await mutation.mutateAsync(memberId));
    } catch (error) {
      showError("Couldn't resend invite", getApiErrorMessage(error, "Please try again."));
    }
  };

  return {
    resend,
    isPending: mutation.isPending,
    dialog: <ResendInvitationDialog result={result} onClose={() => setResult(null)} />,
  };
}


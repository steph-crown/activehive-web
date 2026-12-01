import { useState } from "react";
import { ReasonDialog } from "@/components/molecules/reason-dialog";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import {
  useReactivateMemberMutation,
  useSuspendMemberMutation,
} from "../services";

type SuspendTarget = { memberId: string; name: string };

/**
 * Suspend (with an optional reason) and reactivate a member at this gym.
 * Suspension blocks check-in and booking; membership end dates don't change.
 */
export function useMemberSuspension() {
  const { showSuccess, showError } = useToast();
  const suspendMutation = useSuspendMemberMutation();
  const reactivateMutation = useReactivateMemberMutation();
  const [target, setTarget] = useState<SuspendTarget | null>(null);

  const reactivate = async (memberId: string, name: string) => {
    try {
      await reactivateMutation.mutateAsync(memberId);
      showSuccess("Member reactivated", `${name} can check in and book again.`);
    } catch (error) {
      showError(
        "Couldn't reactivate member",
        getApiErrorMessage(error, "Please try again."),
      );
    }
  };

  const confirmSuspend = async (reason: string | undefined) => {
    if (!target) return;
    try {
      await suspendMutation.mutateAsync({ memberId: target.memberId, reason });
      showSuccess(
        "Member suspended",
        `${target.name} can't check in or book until reactivated.`,
      );
      setTarget(null);
    } catch (error) {
      showError(
        "Couldn't suspend member",
        getApiErrorMessage(error, "Please try again."),
      );
    }
  };

  return {
    suspend: (memberId: string, name: string) => setTarget({ memberId, name }),
    reactivate,
    isPending: suspendMutation.isPending || reactivateMutation.isPending,
    dialog: (
      <ReasonDialog
        open={target !== null}
        title="Suspend member?"
        description={
          target
            ? `${target.name} won't be able to check in or book classes at your gym until you reactivate them. Their membership end date doesn't change.`
            : ""
        }
        confirmLabel="Confirm suspend"
        destructive
        loading={suspendMutation.isPending}
        onConfirm={(reason) => void confirmSuspend(reason)}
        onClose={() => setTarget(null)}
      />
    ),
  };
}

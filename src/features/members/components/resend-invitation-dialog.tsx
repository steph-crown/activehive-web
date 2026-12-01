import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { formatDisplayDateTime } from "@/lib/display-datetime";
import type { ResendInvitationResponse } from "../types";

export function ResendInvitationDialog({
  result,
  onClose,
}: {
  result: ResendInvitationResponse | null;
  onClose: () => void;
}) {
  const { showSuccess, showError } = useToast();
  const code = result?.data.invitationCode ?? "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      showSuccess("Copied", "Invitation code copied.");
    } catch {
      showError("Couldn't copy", "Select the code and copy it manually.");
    }
  };

  return (
    <Dialog open={result !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invitation resent</DialogTitle>
          <DialogDescription>
            {result?.message}
            {result?.data.expiresAt
              ? ` The code expires ${formatDisplayDateTime(result.data.expiresAt)} and replaces any earlier code.`
              : ""}
          </DialogDescription>
        </DialogHeader>
        {code ? (
          <Input
            readOnly
            aria-label="Invitation code"
            value={code}
            className="text-center font-mono tracking-wider"
            onFocus={(event) => event.target.select()}
          />
        ) : null}
        <DialogFooter>
          {code ? (
            <Button variant="outline" onClick={() => void copy()}>
              Copy code
            </Button>
          ) : null}
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

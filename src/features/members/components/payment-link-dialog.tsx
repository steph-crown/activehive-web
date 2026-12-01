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

/** Lets staff share the checkout link when a new member is paying online. */
export function PaymentLinkDialog({
  url,
  onClose,
}: {
  url: string | null;
  onClose: () => void;
}) {
  const { showSuccess, showError } = useToast();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url ?? "");
      showSuccess("Copied", "Payment link copied.");
    } catch {
      showError("Couldn't copy", "Select the link and copy it manually.");
    }
  };

  return (
    <Dialog open={Boolean(url)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Member created: payment pending</DialogTitle>
          <DialogDescription>
            The member was emailed this payment link. You can also share it
            yourself.
          </DialogDescription>
        </DialogHeader>
        <Input
          readOnly
          aria-label="Payment link"
          value={url ?? ""}
          onFocus={(event) => event.target.select()}
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => void copy()}>
            Copy link
          </Button>
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

import { useState } from "react";
import { QueryError } from "@/components/molecules/query-error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDisplayDate } from "@/lib/display-datetime";
import {
  useCampaignPreviewQuery,
  useCampaignRecipientsQuery,
} from "../services/campaigns";

type Props = { campaignId: string | null; campaignName: string; onClose: () => void };

/** The email as a sample member would see it. */
export function CampaignPreviewDialog({ campaignId, campaignName, onClose }: Props) {
  const query = useCampaignPreviewQuery(campaignId);
  return (
    <Dialog open={Boolean(campaignId)} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Preview: {campaignName}</DialogTitle>
          <DialogDescription>
            {query.data
              ? `Goes to about ${query.data.recipientCount} member${query.data.recipientCount === 1 ? "" : "s"}.`
              : "Loading preview..."}
          </DialogDescription>
        </DialogHeader>
        {query.isLoading && <Skeleton className="h-64 w-full" />}
        {query.isError && (
          <QueryError
            title="We couldn't load the preview"
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        )}
        {query.data && (
          <div className="grid gap-2">
            <p className="text-sm">
              <span className="text-muted-foreground">Subject: </span>
              {query.data.subject}
            </p>
            {/* Sandboxed with no permissions so campaign HTML can't run scripts. */}
            <iframe
              title="Email preview"
              sandbox=""
              srcDoc={query.data.html}
              className="bg-white h-96 w-full rounded-md border"
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Per-recipient delivery results. */
export function CampaignRecipientsDialog({ campaignId, campaignName, onClose }: Props) {
  const [page, setPage] = useState(1);
  const query = useCampaignRecipientsQuery(campaignId, page);
  const pagination = query.data?.pagination;
  return (
    <Dialog
      open={Boolean(campaignId)}
      onOpenChange={(next) => {
        if (!next) {
          setPage(1);
          onClose();
        }
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Recipients: {campaignName}</DialogTitle>
          <DialogDescription>Delivery result for each email address.</DialogDescription>
        </DialogHeader>
        {query.isLoading && <Skeleton className="h-48 w-full" />}
        {query.isError && (
          <QueryError
            title="We couldn't load recipients"
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        )}
        {query.data && query.data.data.length === 0 && (
          <p className="text-muted-foreground text-sm">Nothing has been delivered yet.</p>
        )}
        {query.data && query.data.data.length > 0 && (
          <div className="grid gap-2">
            {query.data.data.map((recipient) => (
              <div
                key={recipient.id}
                className="flex items-start justify-between gap-3 border-b pb-2 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate">{recipient.email}</p>
                  {recipient.error && (
                    <p className="text-destructive text-xs">{recipient.error}</p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Badge variant={recipient.status === "sent" ? "default" : "destructive"}>
                    {recipient.status}
                  </Badge>
                  {recipient.sentAt && (
                    <span className="text-muted-foreground text-xs">
                      {formatDisplayDate(recipient.sentAt)}
                    </span>
                  )}
                </div>
              </div>
            ))}
            <div className="flex items-center justify-between pt-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <span className="text-muted-foreground text-xs">
                Page {page} of {Math.max(1, pagination?.totalPages ?? 1)}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= (pagination?.totalPages ?? 1)}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

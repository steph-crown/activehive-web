import { QueryError } from "@/components/molecules/query-error";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { termsTypeLabel } from "../lib/terms-schema";
import { useTermsDetailQuery } from "../services";

export function TermsViewDialog({
  id,
  onClose,
}: {
  id: string | null;
  onClose: () => void;
}) {
  const { data, isLoading, error, refetch } = useTermsDetailQuery(id);

  return (
    <Dialog open={id !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{data?.title ?? "Document"}</DialogTitle>
          <DialogDescription>
            {data ? `${termsTypeLabel(data.type)} · version ${data.version}` : "Loading document"}
          </DialogDescription>
        </DialogHeader>
        {isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : error ? (
          <QueryError
            title="We couldn't load this document"
            error={error}
            onRetry={() => void refetch()}
          />
        ) : data ? (
          <div className="space-y-3">
            {data.summary ? (
              <p className="text-muted-foreground text-sm">{data.summary}</p>
            ) : null}
            {/* Rendered as text: the content may be HTML, which is never injected. */}
            <p className="text-sm whitespace-pre-wrap">
              {data.content || "This document has no text content."}
            </p>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { cn } from "@/lib/utils";

/** Inline error for a failed query, so a failure never looks like "no data". */
export function QueryError({
  error,
  title = "Something went wrong",
  onRetry,
  className,
}: {
  error: unknown;
  title?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "border-destructive/40 flex flex-col items-center gap-2 rounded-lg border border-dashed p-6 text-center",
        className,
      )}
    >
      <p className="font-semibold">{title}</p>
      <p className="text-muted-foreground text-sm">
        {getApiErrorMessage(error, "Please try again.")}
      </p>
      {onRetry ? (
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

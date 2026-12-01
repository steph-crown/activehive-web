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
import { useToast } from "@/hooks/use-toast";
import { downloadBlobFile, getBlobErrorMessage } from "@/lib/download-blob-file";
import { formatDisplayDate } from "@/lib/display-datetime";
import { formatNgn } from "@/lib/format-ngn";
import {
  ownerPaymentsApi,
  useTransactionDetailQuery,
} from "../services/transactions";
import { RefundDialog } from "./refund-dialog";

const money = (value: number | null | undefined) =>
  value == null ? "-" : formatNgn(value, { decimals: true });

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{children}</span>
    </div>
  );
}

type Props = { paymentId: string | null; onClose: () => void };

/** One payment with its refunds, invoice and receipt downloads. */
export function TransactionDetailDialog({ paymentId, onClose }: Props) {
  const query = useTransactionDetailQuery(paymentId);
  const { showError } = useToast();
  const [refundOpen, setRefundOpen] = useState(false);
  const [downloading, setDownloading] = useState<"invoice" | "receipt" | null>(null);
  const detail = query.data;

  const download = async (kind: "invoice" | "receipt") => {
    if (!detail) return;
    setDownloading(kind);
    try {
      const blob =
        kind === "receipt"
          ? await ownerPaymentsApi.receipt(detail.id)
          : await ownerPaymentsApi.invoiceFile(detail.invoice?.id ?? "");
      const name = kind === "receipt" ? detail.reference : detail.invoice?.invoiceNumber;
      downloadBlobFile(blob, `${kind}-${name ?? detail.id}.html`);
    } catch (error) {
      showError(
        `Couldn't download the ${kind}`,
        await getBlobErrorMessage(error, "Please try again."),
      );
    } finally {
      setDownloading(null);
    }
  };

  const refundable = detail?.refundableAmount ?? 0;
  const canRefund = detail?.status === "completed" && refundable > 0;

  return (
    <>
      <Dialog open={Boolean(paymentId)} onOpenChange={(next) => !next && onClose()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Transaction</DialogTitle>
            <DialogDescription>{detail?.reference ?? "Payment details"}</DialogDescription>
          </DialogHeader>
          {query.isLoading && <Skeleton className="h-48 w-full" />}
          {query.isError && (
            <QueryError
              title="We couldn't load this transaction"
              error={query.error}
              onRetry={() => void query.refetch()}
            />
          )}
          {detail && (
            <div className="grid gap-3">
              <Row label="Status">
                <Badge variant={detail.status === "completed" ? "default" : "secondary"}>
                  {detail.status}
                </Badge>
              </Row>
              <Row label="Amount">{money(detail.amount)}</Row>
              <Row label="Member">{detail.member?.name ?? "-"}</Row>
              <Row label="Plan">{detail.membership?.planName ?? "-"}</Row>
              <Row label="Location">{detail.location?.name ?? "-"}</Row>
              <Row label="Method">
                {[detail.paymentMethod, detail.cardBrand, detail.cardLast4]
                  .filter(Boolean)
                  .join(" ") || "-"}
              </Row>
              <Row label="Paid">{formatDisplayDate(detail.paidAt ?? detail.createdAt)}</Row>
              {detail.promo && (
                <Row label="Promo">
                  {detail.promo.code} ({money(detail.promo.discountApplied)} off)
                </Row>
              )}
              {detail.netAmount != null && <Row label="Net amount">{money(detail.netAmount)}</Row>}
              <Row label="Refunded">{money(detail.refundedAmount)}</Row>
              {Boolean(detail.needsReview) && (
                <p className="text-sm text-amber-600">This payment is flagged for review.</p>
              )}
              {Boolean(detail.dispute) && (
                <p className="text-destructive text-sm">This payment is under dispute.</p>
              )}
              {detail.refunds.length > 0 && (
                <div className="grid gap-2 border-t pt-3">
                  <p className="text-sm font-medium">Refunds</p>
                  {detail.refunds.map((refund) => (
                    <Row key={refund.id} label={`${formatDisplayDate(refund.createdAt)} - ${refund.status}`}>
                      {money(refund.amount)}
                    </Row>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap justify-end gap-2 border-t pt-3">
                {detail.invoice && (
                  <Button
                    variant="outline"
                    loading={downloading === "invoice"}
                    onClick={() => void download("invoice")}
                  >
                    Download invoice
                  </Button>
                )}
                <Button
                  variant="outline"
                  loading={downloading === "receipt"}
                  onClick={() => void download("receipt")}
                >
                  Download receipt
                </Button>
                {canRefund && (
                  <Button variant="destructive" onClick={() => setRefundOpen(true)}>
                    Refund
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      {detail && (
        <RefundDialog
          open={refundOpen}
          paymentId={detail.id}
          refundable={refundable}
          onClose={() => setRefundOpen(false)}
        />
      )}
    </>
  );
}

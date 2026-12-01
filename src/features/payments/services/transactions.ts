import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export type TransactionStatus =
  | "pending"
  | "completed"
  | "failed"
  | "refunded"
  | "cancelled";

export type TransactionRow = {
  id: string;
  member: string;
  plan: string;
  /** A decimal column, so the API may send a string. */
  amount: number | string;
  status: TransactionStatus;
  date: string;
  location: string;
};

export type TransactionsParams = {
  page: number;
  limit: number;
  locationId?: string;
  status?: TransactionStatus;
  dateFrom?: string;
  dateTo?: string;
};

type TransactionsResponse = {
  data: TransactionRow[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

export const transactionsQueryKeys = {
  all: ["transactions"] as const,
  list: (params: TransactionsParams) =>
    [...transactionsQueryKeys.all, "list", params] as const,
};

export const useTransactionsQuery = (params: TransactionsParams) =>
  useQuery({
    queryKey: transactionsQueryKeys.list(params),
    queryFn: () =>
      apiClient.get<TransactionsResponse>("/api/gym-owner/payments/transactions", {
        params: Object.fromEntries(
          Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
        ),
      }),
    placeholderData: keepPreviousData,
  });

export type RefundStatus = "pending" | "processing" | "completed" | "failed";
export type InvoiceStatus = "paid" | "partially_refunded" | "refunded" | "void";

type Pagination = { page: number; limit: number; total: number; totalPages: number };
type Paged<T> = { data: T[]; pagination: Pagination };

export type RefundRow = {
  id: string;
  paymentId: string;
  amount: number | string;
  status: RefundStatus;
  reason: string | null;
  failureReason: string | null;
  cancelMembership: boolean;
  processedAt: string | null;
  createdAt: string;
};

export type InvoiceRow = {
  id: string;
  invoiceNumber: string;
  paymentId: string;
  status: InvoiceStatus;
  currency: string;
  total: number | string;
  refundedAmount: number | string;
  issuedAt: string;
  snapshot: {
    memberName?: string;
    planName?: string;
    locationName?: string;
    paymentReference?: string;
  };
};

export type TransactionDetail = {
  id: string;
  reference: string;
  status: TransactionStatus;
  amount: number;
  currency: string;
  paymentMethod: string | null;
  channel: string | null;
  cardBrand: string | null;
  cardLast4: string | null;
  paidAt: string | null;
  createdAt: string;
  notes: string | null;
  member: { id: string; name: string; email: string } | null;
  membership: {
    id: string;
    status: string;
    planName: string | null;
    startDate: string;
    endDate: string;
  } | null;
  location: { id: string; name: string } | null;
  promo: {
    code: string;
    originalPrice: number | null;
    discountApplied: number | null;
  } | null;
  platformFee: number | null;
  netAmount: number | null;
  needsReview: unknown;
  dispute: unknown;
  refundedAmount: number;
  refundableAmount: number;
  refunds: Array<{
    id: string;
    amount: number;
    status: RefundStatus;
    reason: string | null;
    failureReason: string | null;
    createdAt: string;
    processedAt: string | null;
  }>;
  invoice: { id: string; invoiceNumber: string; status: InvoiceStatus } | null;
};

export type CreateRefundPayload = {
  reason: string;
  amount?: number;
  idempotencyKey?: string;
  cancelMembership?: boolean;
};

const ownerPayments = "/api/gym-owner/payments";

export const ownerPaymentsApi = {
  detail: (paymentId: string) =>
    apiClient.get<TransactionDetail>(`${ownerPayments}/${paymentId}`),
  receipt: (paymentId: string) =>
    apiClient.getBlob(`${ownerPayments}/${paymentId}/receipt`),
  invoiceFile: (invoiceId: string) =>
    apiClient.getBlob(`${ownerPayments}/invoices/${invoiceId}/download`),
  requestRefund: (paymentId: string, payload: CreateRefundPayload) =>
    apiClient.post<RefundRow>(`${ownerPayments}/${paymentId}/refunds`, payload),
};

const clean = (params: object) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
  );

export const ownerPaymentsQueryKeys = {
  detail: (paymentId: string) =>
    [...transactionsQueryKeys.all, "detail", paymentId] as const,
  refunds: ["refunds"] as const,
  invoices: ["invoices"] as const,
};

export const useTransactionDetailQuery = (paymentId: string | null) =>
  useQuery({
    queryKey: ownerPaymentsQueryKeys.detail(paymentId ?? ""),
    queryFn: () => ownerPaymentsApi.detail(paymentId as string),
    enabled: Boolean(paymentId),
  });

export type RefundsParams = {
  page: number;
  limit: number;
  status?: RefundStatus;
};

export const useRefundsQuery = (params: RefundsParams) =>
  useQuery({
    queryKey: [...ownerPaymentsQueryKeys.refunds, params] as const,
    queryFn: () =>
      apiClient.get<Paged<RefundRow>>(`${ownerPayments}/refunds`, {
        params: clean(params),
      }),
    placeholderData: keepPreviousData,
  });

export type InvoicesParams = {
  page: number;
  limit: number;
  locationId?: string;
  status?: InvoiceStatus;
  dateFrom?: string;
  dateTo?: string;
};

export const useInvoicesQuery = (params: InvoicesParams) =>
  useQuery({
    queryKey: [...ownerPaymentsQueryKeys.invoices, params] as const,
    queryFn: () =>
      apiClient.get<Paged<InvoiceRow>>(`${ownerPayments}/invoices`, {
        params: clean(params),
      }),
    placeholderData: keepPreviousData,
  });

export const useRequestRefundMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      paymentId,
      payload,
    }: {
      paymentId: string;
      payload: CreateRefundPayload;
    }) => ownerPaymentsApi.requestRefund(paymentId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: transactionsQueryKeys.all });
      void qc.invalidateQueries({ queryKey: ownerPaymentsQueryKeys.refunds });
      void qc.invalidateQueries({ queryKey: ownerPaymentsQueryKeys.invoices });
    },
  });
};

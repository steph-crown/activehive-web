import { keepPreviousData, useQuery } from "@tanstack/react-query";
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

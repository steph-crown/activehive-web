export type TermsType =
  | "general"
  | "membership"
  | "privacy"
  | "waiver"
  | "cancellation"
  | "refund"
  | "code_of_conduct"
  | "health_and_safety"
  | "facility_rules"
  | "payment_terms"
  | "media_consent";

export type TermsStatus = "draft" | "active" | "archived" | "superseded";
export type TermsAcceptanceType = "required" | "optional" | "informational";

/** Row of GET /api/gym-owner/terms (`data`). */
export type TermsListItem = {
  id: string;
  title: string;
  type: TermsType;
  status: TermsStatus;
  acceptanceType: TermsAcceptanceType;
  version: string;
  effectiveDate?: string | null;
  expiryDate?: string | null;
  location?: { id: string; name: string } | null;
  acceptanceTracking: {
    totalViews: number;
    totalDownloads: number;
    totalAcceptances: number;
    totalRejections: number;
    acceptanceRate?: number;
  };
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
  isExpired: boolean;
};

export type TermsListResponse = {
  data: TermsListItem[];
  summary: {
    totalTerms: number;
    activeTerms: number;
    draftTerms: number;
    archivedTerms: number;
  };
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

/** GET /api/gym-owner/terms/{id}. */
export type TermsDetail = {
  id: string;
  title: string;
  content: string;
  summary?: string | null;
  type: TermsType;
  status: TermsStatus;
  acceptanceType: TermsAcceptanceType;
  version: string;
  effectiveDate?: string | null;
  expiryDate?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CreateTermsPayload = {
  title: string;
  content: string;
  summary?: string;
  type: TermsType;
  status: TermsStatus;
  acceptanceType: TermsAcceptanceType;
  version?: string;
  effectiveDate?: string;
  expiryDate?: string;
};

export type CreateTermsResponse = { terms: TermsDetail; message: string };

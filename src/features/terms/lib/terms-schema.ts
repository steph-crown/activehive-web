import * as yup from "yup";
import type { TermsAcceptanceType, TermsStatus, TermsType } from "../types";

export const TERMS_TYPE_OPTIONS: Array<{ value: TermsType; label: string }> = [
  { value: "general", label: "General terms" },
  { value: "membership", label: "Membership terms" },
  { value: "privacy", label: "Privacy policy" },
  { value: "waiver", label: "Waiver" },
  { value: "cancellation", label: "Cancellation policy" },
  { value: "refund", label: "Refund policy" },
  { value: "code_of_conduct", label: "Code of conduct" },
  { value: "health_and_safety", label: "Health and safety" },
  { value: "facility_rules", label: "Facility rules" },
  { value: "payment_terms", label: "Payment terms" },
  { value: "media_consent", label: "Media consent" },
];

export const TERMS_STATUS_OPTIONS: Array<{ value: TermsStatus; label: string }> = [
  { value: "active", label: "Active (visible to members)" },
  { value: "draft", label: "Draft" },
  { value: "archived", label: "Archived" },
];

export const ACCEPTANCE_OPTIONS: Array<{ value: TermsAcceptanceType; label: string }> = [
  { value: "required", label: "Required to accept" },
  { value: "optional", label: "Optional" },
  { value: "informational", label: "Informational only" },
];

export const termsTypeLabel = (type: string): string =>
  TERMS_TYPE_OPTIONS.find((o) => o.value === type)?.label ?? type;

const typeValues = TERMS_TYPE_OPTIONS.map((o) => o.value);
const statusValues = TERMS_STATUS_OPTIONS.map((o) => o.value);
const acceptanceValues = ACCEPTANCE_OPTIONS.map((o) => o.value);

export const termsSchema = yup.object({
  title: yup.string().trim().required("Title is required"),
  type: yup.string().oneOf(typeValues).required("Choose a type"),
  status: yup.string().oneOf(statusValues).required(),
  acceptanceType: yup.string().oneOf(acceptanceValues).required(),
  summary: yup.string().trim().default(""),
  content: yup.string().trim().required("Content is required"),
  effectiveDate: yup.string().default(""),
  expiryDate: yup
    .string()
    .default("")
    .test("after-effective", "Expiry must be after the effective date", function (value) {
      const { effectiveDate } = this.parent as { effectiveDate?: string };
      if (!value || !effectiveDate) return true;
      return new Date(value).getTime() > new Date(effectiveDate).getTime();
    }),
});

export type TermsFormValues = yup.InferType<typeof termsSchema>;

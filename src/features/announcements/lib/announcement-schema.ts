import * as yup from "yup";
import type { Announcement, AnnouncementStatus } from "../types";

export const announcementSchema = yup.object({
  type: yup
    .string()
    .oneOf(["announcement", "offer"] as const)
    .required("Choose a type"),
  title: yup.string().trim().required("Title is required").max(120, "Max 120 characters"),
  body: yup.string().trim().required("Message is required").max(2000, "Max 2000 characters"),
  promoCode: yup.string().trim().max(40, "Max 40 characters").default(""),
  startsAt: yup.string().default(""),
  expiresAt: yup
    .string()
    .default("")
    .test("after-start", "Expiry must be after the start time", function (value) {
      const { startsAt } = this.parent as { startsAt?: string };
      if (!value || !startsAt) return true;
      return new Date(value).getTime() > new Date(startsAt).getTime();
    }),
  notify: yup.boolean().default(true),
});

export type AnnouncementFormValues = yup.InferType<typeof announcementSchema>;

const pad = (n: number) => String(n).padStart(2, "0");

/** ISO timestamp to the `YYYY-MM-DDTHH:mm` value a datetime-local input expects. */
export const toLocalInputValue = (iso: string | null | undefined): string => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const localInputToIso = (value: string | undefined): string | undefined =>
  value ? new Date(value).toISOString() : undefined;

export const getAnnouncementStatus = (a: Announcement, now = Date.now()): AnnouncementStatus => {
  if (!a.isActive) return "inactive";
  if (a.expiresAt && new Date(a.expiresAt).getTime() <= now) return "expired";
  if (new Date(a.startsAt).getTime() > now) return "scheduled";
  return "live";
};

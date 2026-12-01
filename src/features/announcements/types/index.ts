export type AnnouncementType = "announcement" | "offer";

/** Row returned by GET /api/gym-owner/announcements. */
export type Announcement = {
  id: string;
  gymId: string;
  type: AnnouncementType;
  title: string;
  body: string;
  promoCode: string | null;
  startsAt: string;
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CreateAnnouncementPayload = {
  type: AnnouncementType;
  title: string;
  body: string;
  promoCode?: string;
  startsAt?: string;
  expiresAt?: string;
  /** Also push + in-app notify members when it goes live (API default true). */
  notify?: boolean;
};

export type UpdateAnnouncementPayload = Partial<
  Omit<CreateAnnouncementPayload, "notify">
> & { isActive?: boolean };

export type AnnouncementStatus = "live" | "scheduled" | "expired" | "inactive";

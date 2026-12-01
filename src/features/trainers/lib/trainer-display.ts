import type { TrainerListItem } from "../types";

export function trainerDisplayName(t: TrainerListItem): string {
  const name = `${t.firstName} ${t.lastName}`.trim();
  return name || t.email;
}

export const trainerInitials = (t: TrainerListItem) =>
  trainerDisplayName(t)
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

/** `specialization` is a legacy comma-joined copy of `specialties`. */
export function trainerSpecialtyTags(t: TrainerListItem): string[] {
  if (t.specialties?.length) return [...new Set(t.specialties)];
  return (t.specialization ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function trainerStatusVariant(
  status: string,
): "default" | "secondary" | "outline" | "destructive" {
  const s = status.toLowerCase();
  if (s === "active") return "default";
  if (s === "pending") return "secondary";
  if (s === "cancelled" || s === "suspended") return "destructive";
  return "outline";
}

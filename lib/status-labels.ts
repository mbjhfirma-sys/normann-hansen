import type { DailyLogStatus } from "@/lib/data/time-entries";

export const TEAM_MEMBER_STATUS_LABELS: Record<DailyLogStatus, string> = {
  logged: "Registreret",
  not_started: "Ikke registreret",
  absent: "Fraværende",
};

export const TEAM_MEMBER_STATUS_DOT_CLASSES: Record<DailyLogStatus, string> = {
  logged: "bg-primary",
  not_started: "bg-outline-variant",
  absent: "bg-error",
};

/** Background + text pair for a filled status pill (badge-style, not just a dot). */
export const TEAM_MEMBER_STATUS_BADGE_CLASSES: Record<DailyLogStatus, string> = {
  logged: "bg-primary-fixed text-primary",
  not_started: "bg-surface-container text-on-surface-variant",
  absent: "bg-error-container text-error",
};

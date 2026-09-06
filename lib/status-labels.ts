import type { TeamMemberStatus } from "@/lib/data/time-entries";

export const TEAM_MEMBER_STATUS_LABELS: Record<TeamMemberStatus, string> = {
  working: "Arbejder",
  on_break: "Pause",
  not_started: "Ikke startet",
  finished: "Færdig",
  absent: "Fraværende",
};

export const TEAM_MEMBER_STATUS_DOT_CLASSES: Record<TeamMemberStatus, string> = {
  working: "bg-primary",
  on_break: "bg-primary/50",
  not_started: "bg-outline-variant",
  finished: "bg-outline",
  absent: "bg-error",
};

/** Background + text pair for a filled status pill (badge-style, not just a dot). */
export const TEAM_MEMBER_STATUS_BADGE_CLASSES: Record<TeamMemberStatus, string> = {
  working: "bg-primary-fixed text-primary",
  on_break: "bg-[#FCEBC9] text-[#B67300]",
  not_started: "bg-surface-container text-on-surface-variant",
  finished: "bg-[#D8EEED] text-[#0E7C7B]",
  absent: "bg-error-container text-error",
};

"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/toast";
import { clockInAction, startBreakAction, endBreakAction, clockOutAction } from "@/app/(carpenter)/hjem/actions";
import { formatCopenhagenTime } from "@/lib/time";
import type { TeamMemberStatus } from "@/lib/data/time-entries";

interface OpenEntry {
  id: number;
  type: "work" | "break";
  projectId: number;
  projectName: string;
  startedAt: Date;
  extraWorkCaseId: number | null;
  extraWorkCaseTitle: string | null;
}

interface ProjectOption {
  id: number;
  name: string;
}

interface ProjectWithAddress {
  id: number;
  name: string;
  address: string;
}

interface ExtraWorkCaseOption {
  id: number;
  title: string;
  projectName: string;
}

interface StatusCardProps {
  status: TeamMemberStatus;
  openEntry: OpenEntry | null;
  scheduledProjects: ProjectOption[];
  myProjects: ProjectWithAddress[];
  totalWorkMinutesToday: number;
  /** Today's scheduled shift for the open entry's project, when one exists. */
  activeSchedule: { startTime: string; endTime: string } | null;
  /** Open extra-work cases the carpenter may clock in against instead of a normal project. */
  openExtraWorkCases: ExtraWorkCaseOption[];
}

function formatHours(minutes: number): string {
  return (minutes / 60).toFixed(1).replace(".", ",");
}

/** "4:12" - hours:minutes, no seconds. The ring reads as a calm glance, not a stopwatch. */
function formatElapsedShort(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}:${minutes.toString().padStart(2, "0")}`;
}

const RING_RADIUS = 46;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

// Buttons in this card are hand-styled to the mockup's own button language
// (h-14, font-label-md, solid bg-error for the destructive CTA) rather than
// the shared components/ui/button.tsx Button: Button's base classes
// (font-title-lg, px-4 py-2, no fixed height) and its "danger" variant
// (text-error, no background) don't match the mockup's bold h-14 buttons,
// and this file's className merging is plain string concatenation (no
// tailwind-merge), so overriding Button's baked-in classes risks losing the
// cascade — same reasoning components/dashboard/summary-cards.tsx already
// documents for Card.
const PRIMARY_BUTTON = "bg-primary text-on-primary hover:opacity-90 rounded-lg h-14 font-label-md text-label-md flex items-center justify-center gap-2 transition-opacity shadow-sm disabled:opacity-50";
const SECONDARY_BUTTON = "bg-surface border border-outline-variant text-on-surface hover:bg-surface-container rounded-lg h-14 font-label-md text-label-md flex items-center justify-center gap-2 transition-colors disabled:opacity-50";
const ERROR_BUTTON = "bg-error text-on-error hover:opacity-90 rounded-lg h-14 font-label-md text-label-md flex items-center justify-center gap-2 transition-opacity shadow-sm disabled:opacity-50";

function scheduleMinutes(schedule: { startTime: string; endTime: string }): number {
  const [sh, sm] = schedule.startTime.split(":").map(Number);
  const [eh, em] = schedule.endTime.split(":").map(Number);
  return eh * 60 + em - (sh * 60 + sm);
}

export function StatusCard({
  status,
  openEntry,
  scheduledProjects,
  myProjects,
  totalWorkMinutesToday,
  activeSchedule,
  openExtraWorkCases,
}: StatusCardProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const projectChoices = scheduledProjects.length > 0 ? scheduledProjects : myProjects;
  const [selectedProjectId, setSelectedProjectId] = useState(projectChoices[0]?.id ?? 0);
  // "Normal work" is the default so the common path never grows an extra tap
  // - switching to "extra" is an opt-in for the less common case.
  const [mode, setMode] = useState<"normal" | "extra">("normal");
  const [selectedCaseId, setSelectedCaseId] = useState(openExtraWorkCases[0]?.id ?? 0);
  // Starts null (not `new Date()`) so the server render and the first client
  // render before hydration produce the same "00:00:00" - seeding this from
  // the current time here diverges from the server's render instant by
  // however long hydration takes, which is a real, reproducible React
  // hydration-mismatch (confirmed live: SSR showed one elapsed second,
  // the client another). The real current time is set in the effect below,
  // strictly after mount, which is where a live clock is supposed to start.
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    if (status !== "working") return;
    setNow(new Date());
    const interval = setInterval(() => setNow(new Date()), 1000);
    // Mobile browsers throttle or fully suspend setInterval while the screen
    // is locked or the tab/app is backgrounded - the elapsed time is always
    // computed fresh from openEntry.startedAt (no drift), but the display
    // would otherwise sit frozen at its last tick until the next one happens
    // to fire. Resync immediately the moment the page is looked at again,
    // rather than waiting up to a second for the interval to catch up.
    const resync = () => {
      if (document.visibilityState === "visible") setNow(new Date());
    };
    document.addEventListener("visibilitychange", resync);
    window.addEventListener("focus", resync);
    window.addEventListener("pageshow", resync);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", resync);
      window.removeEventListener("focus", resync);
      window.removeEventListener("pageshow", resync);
    };
  }, [status]);

  function run(action: () => Promise<void>) {
    startTransition(async () => {
      try {
        await action();
        router.refresh();
      } catch {
        showToast("Handlingen mislykkedes", "error");
      }
    });
  }

  const openEntryProject = openEntry ? myProjects.find((p) => p.id === openEntry.projectId) : undefined;
  const locationLabel = openEntry?.extraWorkCaseTitle
    ? `Ekstraopgave: ${openEntry.extraWorkCaseTitle}`
    : (openEntryProject?.address ?? openEntry?.projectName ?? "");

  if (status === "working" && openEntry) {
    const elapsedMs = now ? now.getTime() - new Date(openEntry.startedAt).getTime() : 0;
    const scheduledMin = activeSchedule ? scheduleMinutes(activeSchedule) : null;
    const shiftPct = scheduledMin && scheduledMin > 0 ? Math.min(100, Math.round(elapsedMs / 60000 / scheduledMin * 100)) : null;
    const ringOffset = RING_CIRCUMFERENCE * (1 - (shiftPct ?? 0) / 100);

    return (
      <section className="bg-[#191c1d] rounded-[20px] p-6 relative overflow-hidden shadow-[0_12px_24px_-8px_rgba(0,53,148,0.35)]">
        <div
          className="absolute -top-10 -right-10 w-[180px] h-[180px] rounded-full pointer-events-none"
          style={{ background: "radial-gradient(circle, rgba(0,74,198,0.5), transparent 70%)" }}
        />
        <div className="relative flex items-center gap-2 mb-5">
          <span className="w-2 h-2 rounded-full bg-[#4ea1ff] animate-pulse" />
          <h2 className="text-[12px] font-bold tracking-[0.1em] text-[#b8c8ff]">ARBEJDSDAG I GANG</h2>
        </div>

        <div className="relative flex items-center gap-5 mb-5">
          <div className="relative w-[104px] h-[104px] shrink-0">
            <svg width="104" height="104" viewBox="0 0 104 104">
              <circle cx="52" cy="52" r={RING_RADIUS} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="7" />
              {shiftPct != null && (
                <circle
                  cx="52"
                  cy="52"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="#4ea1ff"
                  strokeWidth="7"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={ringOffset}
                  strokeLinecap="round"
                  transform="rotate(-90 52 52)"
                />
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[11px] text-[#8b93a8] font-semibold">TIMER</span>
              <span className="text-[20px] font-extrabold text-white tabular-nums">{formatElapsedShort(elapsedMs)}</span>
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 text-white mb-1.5">
              <span className="material-symbols-outlined text-[16px] text-[#8b93a8]">location_on</span>
              <span className="text-[14px] font-semibold truncate">{locationLabel}</span>
            </div>
            <p className="text-[12px] text-[#8b93a8] mb-3 pl-[22px]">
              Startet {formatCopenhagenTime(new Date(openEntry.startedAt))}
            </p>
            {shiftPct != null && (
              <div className="pl-[22px]">
                <span className="text-[11px] font-bold text-[#4ea1ff] bg-[#4ea1ff26] px-2 py-0.5 rounded-full whitespace-nowrap">
                  {shiftPct}% af planlagt vagt
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="relative flex gap-2.5">
          <button
            type="button"
            disabled={isPending}
            onClick={() => run(startBreakAction)}
            className="flex-1 h-[52px] rounded-xl bg-white/10 border border-white/[0.16] text-white text-[14px] font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <span className="material-symbols-outlined">pause</span>
            PAUSE
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() => run(clockOutAction)}
            className="flex-[2] h-[52px] rounded-xl bg-error text-white text-[14px] font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <span className="material-symbols-outlined">stop</span>
            STOP ARBEJDE
          </button>
        </div>
      </section>
    );
  }

  if (status === "on_break" && openEntry) {
    return (
      <section className="bg-surface-container-lowest rounded-xl shadow-md p-6 border-l-4 border-tertiary">
        <div className="flex items-center gap-2 mb-4">
          <span className="w-2 h-2 rounded-full bg-tertiary" />
          <h2 className="font-label-md text-label-md text-tertiary font-bold tracking-wider">PÅ PAUSE</h2>
        </div>
        <div className="bg-surface-container-low rounded-lg p-3 mb-6 flex flex-col gap-1">
          <div className="flex items-center gap-2 text-on-surface">
            <span className="material-symbols-outlined text-[16px] text-on-surface-variant">location_on</span>
            <span className="font-body-md text-body-md font-medium">{locationLabel}</span>
          </div>
          <div className="flex items-center gap-2 text-on-surface-variant ml-6">
            <span className="font-label-md text-label-md">
              Pause startet {formatCopenhagenTime(new Date(openEntry.startedAt))}
            </span>
          </div>
        </div>
        <div className="flex gap-3">
          <button type="button" disabled={isPending} onClick={() => run(endBreakAction)} className={`flex-1 ${PRIMARY_BUTTON}`}>
            Genoptag arbejde
          </button>
          <button type="button" disabled={isPending} onClick={() => run(clockOutAction)} className={`flex-[2] ${ERROR_BUTTON}`}>
            Afslut arbejdsdag
          </button>
        </div>
      </section>
    );
  }

  if (status === "finished") {
    return (
      <section className="bg-surface-container-lowest rounded-xl shadow-sm p-6 border border-surface-variant">
        <h2 className="font-label-md text-label-md text-on-surface-variant font-bold tracking-wider mb-4">
          ARBEJDSDAG AFSLUTTET
        </h2>
        <p className="font-label-md text-label-md text-on-surface-variant uppercase mb-1">Timer i dag</p>
        <p className="font-headline-md text-headline-md text-on-surface">{formatHours(totalWorkMinutesToday)} timer</p>
      </section>
    );
  }

  // not_started / absent share the same neutral shell. Same shadow-md weight
  // as the working/on_break shell (only "finished" is explicitly the
  // lighter one per the brief) — just the accent border and label change.
  return (
    <section className="bg-surface-container-lowest rounded-xl shadow-md p-6 border-l-4 border-outline-variant">
      <h2 className="font-label-md text-label-md text-on-surface-variant font-bold tracking-wider mb-4">
        KLAR TIL AT STARTE
      </h2>
      {projectChoices.length === 0 && mode === "normal" ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Du er ikke tilknyttet noget projekt endnu.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {mode === "normal" ? (
            <div>
              <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Projekt</label>
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(Number(e.target.value))}
                className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md"
              >
                {projectChoices.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Ekstraopgave</label>
              <select
                value={selectedCaseId}
                onChange={(e) => setSelectedCaseId(Number(e.target.value))}
                className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md"
              >
                {openExtraWorkCases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.projectName})
                  </option>
                ))}
              </select>
            </div>
          )}

          {openExtraWorkCases.length > 0 && (
            <button
              type="button"
              onClick={() => setMode(mode === "normal" ? "extra" : "normal")}
              className="font-label-md text-label-md text-primary text-left hover:underline"
            >
              {mode === "normal" ? "Har du en ekstraopgave i stedet?" : "Nej, det er almindeligt arbejde"}
            </button>
          )}

          <button
            type="button"
            disabled={isPending || (mode === "normal" ? projectChoices.length === 0 : openExtraWorkCases.length === 0)}
            onClick={() =>
              // projectId is ignored server-side when an extraWorkCaseId is
              // given (clockIn always derives it from the case itself) - 0 is
              // just a clear placeholder, never actually used.
              run(() => (mode === "normal" ? clockInAction(selectedProjectId) : clockInAction(0, selectedCaseId)))
            }
            className={`w-full ${PRIMARY_BUTTON}`}
          >
            Start arbejde
          </button>
        </div>
      )}
    </section>
  );
}

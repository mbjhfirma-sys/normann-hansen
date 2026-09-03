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

interface StatusCardProps {
  status: TeamMemberStatus;
  openEntry: OpenEntry | null;
  scheduledProjects: ProjectOption[];
  myProjects: ProjectWithAddress[];
  totalWorkMinutesToday: number;
}

function formatHours(minutes: number): string {
  return (minutes / 60).toFixed(1).replace(".", ",");
}

function formatElapsed(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

// Buttons in this card are hand-styled to the mockup's own button language
// (h-14, font-label-md, solid bg-error for the destructive CTA) rather than
// the shared components/ui/button.tsx Button: Button's base classes
// (font-title-lg, px-4 py-2, no fixed height) and its "danger" variant
// (text-error, no background) don't match the mockup's bold h-14 buttons,
// and this file's className merging is plain string concatenation (no
// tailwind-merge), so overriding Button's baked-in classes risks losing the
// cascade — same reasoning components/dashboard/needs-attention.tsx and
// summary-cards.tsx already document for Card.
const PRIMARY_BUTTON = "bg-primary text-on-primary hover:opacity-90 rounded-lg h-14 font-label-md text-label-md flex items-center justify-center gap-2 transition-opacity shadow-sm disabled:opacity-50";
const SECONDARY_BUTTON = "bg-surface border border-outline-variant text-on-surface hover:bg-surface-container rounded-lg h-14 font-label-md text-label-md flex items-center justify-center gap-2 transition-colors disabled:opacity-50";
const ERROR_BUTTON = "bg-error text-on-error hover:opacity-90 rounded-lg h-14 font-label-md text-label-md flex items-center justify-center gap-2 transition-opacity shadow-sm disabled:opacity-50";

export function StatusCard({ status, openEntry, scheduledProjects, myProjects, totalWorkMinutesToday }: StatusCardProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const projectChoices = scheduledProjects.length > 0 ? scheduledProjects : myProjects;
  const [selectedProjectId, setSelectedProjectId] = useState(projectChoices[0]?.id ?? 0);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (status !== "working") return;
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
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
  const locationLabel = openEntryProject?.address ?? openEntry?.projectName ?? "";

  if (status === "working" && openEntry) {
    const elapsedMs = now.getTime() - new Date(openEntry.startedAt).getTime();
    return (
      <section className="bg-surface-container-lowest rounded-xl shadow-md p-6 border-l-4 border-primary relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-32 h-32 bg-primary/5 rounded-full animate-pulse blur-2xl" />
        <div className="flex items-center gap-2 mb-4">
          <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          <h2 className="font-label-md text-label-md text-primary font-bold tracking-wider">ARBEJDSDAG I GANG</h2>
        </div>
        <div className="mb-4">
          <div className="font-display text-display text-on-surface tabular-nums tracking-tighter animate-pulse">
            {formatElapsed(elapsedMs)}
          </div>
        </div>
        <div className="bg-surface-container-low rounded-lg p-3 mb-6 flex flex-col gap-1">
          <div className="flex items-center gap-2 text-on-surface">
            <span className="material-symbols-outlined text-[16px] text-on-surface-variant">location_on</span>
            <span className="font-body-md text-body-md font-medium">{locationLabel}</span>
          </div>
          <div className="flex items-center gap-2 text-on-surface-variant ml-6">
            <span className="font-label-md text-label-md">Startet {formatCopenhagenTime(new Date(openEntry.startedAt))}</span>
          </div>
        </div>
        <div className="flex gap-3">
          <button type="button" disabled={isPending} onClick={() => run(startBreakAction)} className={`flex-1 ${SECONDARY_BUTTON}`}>
            <span className="material-symbols-outlined">pause</span>
            PAUSE
          </button>
          <button type="button" disabled={isPending} onClick={() => run(clockOutAction)} className={`flex-[2] ${ERROR_BUTTON}`}>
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
      {projectChoices.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Du er ikke tilknyttet noget projekt endnu.</p>
      ) : (
        <div className="flex flex-col gap-4">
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
          <button
            type="button"
            disabled={isPending}
            onClick={() => run(() => clockInAction(selectedProjectId))}
            className={`w-full ${PRIMARY_BUTTON}`}
          >
            Start arbejde
          </button>
        </div>
      )}
    </section>
  );
}

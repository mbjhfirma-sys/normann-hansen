"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createTimeEntryAction, updateTimeEntryAction } from "@/app/(owner)/timer/actions";

interface Carpenter {
  id: number;
  name: string;
}
interface Project {
  id: number;
  name: string;
}
interface ExtraWorkCaseOption {
  id: number;
  projectId: number;
  projectName: string;
  title: string;
}
interface TimeEntryRow {
  id: number;
  userName: string;
  projectName: string;
  date: string;
  startTime: string;
  endTime: string;
  activity: string | null;
  extraWorkCaseId: number | null;
}

export type TimeEntryDialogState = { mode: "edit"; entry: TimeEntryRow } | { mode: "create"; defaultDate: string };

export function TimeEntryDialog({
  state,
  carpenters,
  projects,
  extraWorkCases = [],
  onClose,
  onSaved,
}: {
  state: TimeEntryDialogState;
  carpenters: Carpenter[];
  projects: Project[];
  extraWorkCases?: ExtraWorkCaseOption[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = state.mode === "edit";
  const [userId, setUserId] = useState(carpenters[0]?.id ?? 0);
  const [projectId, setProjectId] = useState(projects[0]?.id ?? 0);
  const [date, setDate] = useState(isEdit ? state.entry.date : state.defaultDate);
  const [startTime, setStartTime] = useState(isEdit ? state.entry.startTime : "07:00");
  const [endTime, setEndTime] = useState(isEdit ? state.entry.endTime : "15:00");
  const [activity, setActivity] = useState(isEdit ? (state.entry.activity ?? "") : "");
  // Extra-work hours must never count as production time toward the bonus
  // calculation (see lib/time-balance.ts) - this dialog previously had no
  // way to mark a manually-added/edited entry as extra work at all, so any
  // catch-up entry the owner typed in by hand always counted as normal
  // production, regardless of what it actually was.
  const [workType, setWorkType] = useState<"normal" | "extra">(
    isEdit && state.entry.extraWorkCaseId != null ? "extra" : "normal"
  );
  const [extraWorkCaseId, setExtraWorkCaseId] = useState<number | null>(isEdit ? state.entry.extraWorkCaseId : null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    if (endTime <= startTime) {
      setError("Sluttidspunkt skal være efter starttidspunkt");
      return;
    }
    if (workType === "extra" && extraWorkCaseId == null) {
      setError("Vælg en ekstraopgave");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (isEdit) {
        await updateTimeEntryAction(state.entry.id, {
          date,
          startTime,
          endTime,
          activity: activity || undefined,
          extraWorkCaseId: workType === "extra" ? extraWorkCaseId : null,
        });
      } else {
        await createTimeEntryAction({
          userId,
          projectId,
          date,
          startTime,
          endTime,
          activity: activity || undefined,
          extraWorkCaseId: workType === "extra" ? extraWorkCaseId! : undefined,
        });
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Kunne ikke gemme registreringen");
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-surface-container-lowest rounded-xl p-container-padding w-full max-w-md space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-headline-md text-headline-md text-on-surface">
          {isEdit ? "Rediger registrering" : "Ny registrering"}
        </h3>

        {isEdit ? (
          <div className="flex gap-4">
            <div>
              <p className="font-label-md text-label-md text-on-surface-variant">Medarbejder</p>
              <p className="font-body-md text-body-md text-on-surface">{state.entry.userName}</p>
            </div>
            <div>
              <p className="font-label-md text-label-md text-on-surface-variant">Projekt</p>
              <p className="font-body-md text-body-md text-on-surface">{state.entry.projectName}</p>
            </div>
          </div>
        ) : (
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Medarbejder</label>
            <select
              value={userId}
              onChange={(e) => setUserId(Number(e.target.value))}
              className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md"
            >
              {carpenters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {extraWorkCases.length > 0 && (
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Type</label>
            <select
              value={workType}
              onChange={(e) => setWorkType(e.target.value as "normal" | "extra")}
              className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md"
            >
              <option value="normal">Normalt arbejde</option>
              <option value="extra">Ekstraopgave</option>
            </select>
          </div>
        )}

        {!isEdit && workType === "normal" && (
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Projekt</label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(Number(e.target.value))}
              className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {workType === "extra" && (
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Ekstraopgave</label>
            <select
              value={extraWorkCaseId ?? ""}
              onChange={(e) => setExtraWorkCaseId(e.target.value ? Number(e.target.value) : null)}
              className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md"
            >
              <option value="">Vælg ekstraopgave...</option>
              {extraWorkCases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.projectName})
                </option>
              ))}
            </select>
            <p className="font-label-md text-label-md text-on-surface-variant mt-1">
              Projektet sættes automatisk til ekstraopgavens eget projekt.
            </p>
          </div>
        )}

        <div>
          <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Aktivitet</label>
          <Input
            value={activity}
            onChange={(e) => setActivity(e.target.value)}
            placeholder="F.eks. Tømrerarbejde - Tag"
          />
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Dato</label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Start</label>
            <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </div>
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Slut</label>
            <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </div>
        </div>

        {error && <p className="font-body-md text-body-md text-error">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Annuller
          </Button>
          <Button type="button" onClick={handleSave} disabled={saving}>
            Gem
          </Button>
        </div>
      </div>
    </div>
  );
}

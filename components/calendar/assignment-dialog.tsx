"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createScheduleEntryAction, moveScheduleEntryAction, deleteScheduleEntryAction } from "@/app/(owner)/kalender/actions";

interface Carpenter {
  id: number;
  name: string;
}
interface Project {
  id: number;
  name: string;
}
interface ScheduleEntry {
  id: number;
  projectId: number;
  projectName: string;
  userId: number;
  userName: string;
  date: string;
  startTime: string;
  endTime: string;
}

type DialogState = { mode: "edit"; entry: ScheduleEntry } | { mode: "create"; userId: number; date: string };

// The work week here is Mon-Thu 07:00-15:00, Fri 07:00-12:00 - default a new
// shift's end time to match rather than a generic 08-hour guess.
function defaultEndTimeFor(dateStr: string): string {
  const isFriday = new Date(dateStr + "T00:00:00Z").getUTCDay() === 5;
  return isFriday ? "12:00" : "15:00";
}

export function AssignmentDialog({
  state,
  carpenters,
  projects,
  removedAssignments = [],
  onClose,
  onSaved,
  onDeleted,
}: {
  state: DialogState;
  carpenters: Carpenter[];
  projects: Project[];
  removedAssignments?: { projectId: number; userId: number }[];
  onClose: () => void;
  onSaved: (entry: ScheduleEntry) => void;
  onDeleted: (entryId: number) => void;
}) {
  const isEdit = state.mode === "edit";
  const [projectId, setProjectId] = useState(isEdit ? state.entry.projectId : (projects[0]?.id ?? 0));
  const [userId, setUserId] = useState(isEdit ? state.entry.userId : state.userId);
  const [date, setDate] = useState(isEdit ? state.entry.date : state.date);
  const [startTime, setStartTime] = useState(isEdit ? state.entry.startTime.slice(0, 5) : "07:00");
  const [endTime, setEndTime] = useState(isEdit ? state.entry.endTime.slice(0, 5) : defaultEndTimeFor(state.date));
  const [error, setError] = useState<string | null>(null);

  // The carpenter was explicitly removed from this project's team - a shift
  // can still be scheduled, but it won't by itself restore their access to
  // log time against it (ensureProjectAssignment never resurrects a
  // soft-removed row). Use Projekter's team panel to re-add them first.
  const isRemovedPair = removedAssignments.some((r) => r.projectId === projectId && r.userId === userId);

  async function handleSave() {
    try {
      if (isEdit) {
        const updated = await moveScheduleEntryAction(state.entry.id, { projectId, userId, date, startTime, endTime });
        onSaved(updated);
      } else {
        const created = await createScheduleEntryAction({ projectId, userId, date, startTime, endTime });
        onSaved(created);
      }
    } catch {
      setError("Kunne ikke gemme");
    }
  }

  async function handleDelete() {
    if (!isEdit) return;
    try {
      await deleteScheduleEntryAction(state.entry.id);
      onDeleted(state.entry.id);
    } catch {
      setError("Kunne ikke slette");
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-surface-container-lowest rounded-xl p-container-padding w-full max-w-md space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-headline-md text-headline-md text-on-surface">{isEdit ? "Rediger vagt" : "Ny vagt"}</h3>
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
        {isRemovedPair && (
          <p className="font-body-md text-body-md text-error">
            Denne medarbejder er fjernet fra projektets team. Vagten kan oprettes, men medarbejderen får ikke adgang til at
            registrere timer på projektet igen, før de tilføjes på ny under projektets Overblik-fane.
          </p>
        )}
        {error && <p className="font-body-md text-body-md text-error">{error}</p>}
        <div className="flex justify-between pt-2">
          {isEdit ? (
            <Button type="button" variant="danger" onClick={handleDelete}>
              Fjern
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Annuller
            </Button>
            <Button type="button" onClick={handleSave}>
              Gem
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

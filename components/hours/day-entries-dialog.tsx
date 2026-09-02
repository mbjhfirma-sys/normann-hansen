"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { getDayEntriesAction, updateTimeEntryAction, createTimeEntryAction } from "@/app/(owner)/timer/actions";

interface Project {
  id: number;
  name: string;
}

interface DayEntry {
  id: number;
  type: "work" | "break";
  projectId: number;
  projectName: string;
  startTime: string;
  endTime: string | null;
}

const TYPE_LABELS: Record<DayEntry["type"], string> = { work: "Arbejde", break: "Pause" };

export function DayEntriesDialog({
  userId,
  userName,
  date,
  projects,
  onClose,
}: {
  userId: number;
  userName: string;
  date: string;
  projects: Project[];
  onClose: () => void;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [entries, setEntries] = useState<DayEntry[] | null>(null);
  const [drafts, setDrafts] = useState<Record<number, { startTime: string; endTime: string }>>({});
  const [newProjectId, setNewProjectId] = useState(projects[0]?.id ?? 0);
  const [newStart, setNewStart] = useState("07:00");
  const [newEnd, setNewEnd] = useState("15:00");

  useEffect(() => {
    getDayEntriesAction(userId, date).then((result) => {
      setEntries(result);
      const nextDrafts: Record<number, { startTime: string; endTime: string }> = {};
      for (const entry of result) {
        nextDrafts[entry.id] = { startTime: entry.startTime, endTime: entry.endTime ?? entry.startTime };
      }
      setDrafts(nextDrafts);
    });
  }, [userId, date]);

  async function handleSave(entryId: number) {
    const draft = drafts[entryId];
    if (!draft) return;
    try {
      await updateTimeEntryAction(entryId, { date, startTime: draft.startTime, endTime: draft.endTime });
      router.refresh();
      showToast("Registrering opdateret");
    } catch {
      showToast("Kunne ikke gemme registreringen", "error");
    }
  }

  async function handleCreate() {
    if (!newProjectId) return;
    try {
      await createTimeEntryAction({ userId, projectId: newProjectId, date, startTime: newStart, endTime: newEnd });
      const result = await getDayEntriesAction(userId, date);
      setEntries(result);
      router.refresh();
      showToast("Registrering tilføjet");
    } catch {
      showToast("Kunne ikke tilføje registreringen", "error");
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-surface-container-lowest rounded-xl p-container-padding w-full max-w-lg space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-headline-md text-headline-md text-on-surface">
          {userName} · {date}
        </h3>

        {entries === null ? (
          <p className="font-body-md text-body-md text-on-surface-variant">Indlæser...</p>
        ) : entries.length === 0 ? (
          <p className="font-body-md text-body-md text-on-surface-variant">Ingen registreringer denne dag.</p>
        ) : (
          <div className="space-y-3">
            {entries.map((entry) => (
              <div key={entry.id} className="border border-outline-variant rounded-lg p-3 space-y-2">
                <p className="font-label-md text-label-md text-on-surface-variant">
                  {TYPE_LABELS[entry.type]} · {entry.projectName}
                </p>
                {entry.type === "work" ? (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Start</label>
                      <Input
                        type="time"
                        value={drafts[entry.id]?.startTime ?? ""}
                        onChange={(e) =>
                          setDrafts((prev) => ({ ...prev, [entry.id]: { ...prev[entry.id], startTime: e.target.value } }))
                        }
                      />
                    </div>
                    <div>
                      <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Slut</label>
                      <Input
                        type="time"
                        value={drafts[entry.id]?.endTime ?? ""}
                        onChange={(e) =>
                          setDrafts((prev) => ({ ...prev, [entry.id]: { ...prev[entry.id], endTime: e.target.value } }))
                        }
                      />
                    </div>
                  </div>
                ) : (
                  <p className="font-body-md text-body-md text-on-surface">
                    {entry.startTime}–{entry.endTime ?? "—"}
                  </p>
                )}
                {entry.type === "work" && (
                  <div className="flex justify-end">
                    <Button type="button" onClick={() => handleSave(entry.id)}>
                      Gem
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="border-t border-surface-variant pt-4 space-y-2">
          <h4 className="font-label-md text-label-md text-on-surface-variant uppercase">Tilføj registrering</h4>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Projekt</label>
              <select
                value={newProjectId}
                onChange={(e) => setNewProjectId(Number(e.target.value))}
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
              <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Start</label>
              <Input type="time" value={newStart} onChange={(e) => setNewStart(e.target.value)} />
            </div>
            <div>
              <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Slut</label>
              <Input type="time" value={newEnd} onChange={(e) => setNewEnd(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end">
            <Button type="button" onClick={handleCreate}>
              Tilføj
            </Button>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Luk
          </Button>
        </div>
      </div>
    </div>
  );
}

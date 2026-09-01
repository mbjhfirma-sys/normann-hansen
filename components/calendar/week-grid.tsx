"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { AssignmentBlock } from "./assignment-block";
import { AssignmentDialog } from "./assignment-dialog";
import { applyMove } from "@/lib/calendar-dnd";
import { moveScheduleEntryAction } from "@/app/(owner)/kalender/actions";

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

type DialogState = { mode: "edit"; entry: ScheduleEntry } | { mode: "create"; userId: number; date: string } | null;

const WEEKDAY_LABELS = ["MAN", "TIR", "ONS", "TOR", "FRE"];

function weekdayDates(weekStart: string): string[] {
  const dates: string[] = [];
  const d = new Date(weekStart + "T00:00:00Z");
  for (let i = 0; i < 5; i++) {
    dates.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return dates;
}

export function WeekGrid({
  carpenters,
  projects,
  weekStart,
  entries: initialEntries,
}: {
  carpenters: Carpenter[];
  projects: Project[];
  weekStart: string;
  entries: ScheduleEntry[];
}) {
  const [entries, setEntries] = useState(initialEntries);
  const [dialogState, setDialogState] = useState<DialogState>(null);
  const { showToast } = useToast();
  const dates = weekdayDates(weekStart);

  function handleDrop(entryId: number, userId: number, date: string) {
    const previous = entries;
    setEntries((prev) => applyMove(prev, entryId, { userId, date }));
    moveScheduleEntryAction(entryId, { userId, date }).catch(() => {
      setEntries(previous);
      showToast("Kunne ikke flytte vagten", "error");
    });
  }

  return (
    <>
      <div className="flex justify-end mb-2">
        <Button
          type="button"
          onClick={() => setDialogState({ mode: "create", userId: carpenters[0]?.id ?? 0, date: dates[0] })}
        >
          Planlæg arbejde
        </Button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="text-left p-2 font-label-md text-label-md text-on-surface-variant w-40"></th>
              {dates.map((date, i) => (
                <th key={date} className="text-left p-2 font-label-md text-label-md text-on-surface-variant">
                  {WEEKDAY_LABELS[i]} <span className="text-on-surface">{date.slice(8, 10)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {carpenters.map((carpenter) => (
              <tr key={carpenter.id} className="border-t border-surface-variant">
                <td className="p-2 font-body-md text-body-md text-on-surface font-medium">{carpenter.name}</td>
                {dates.map((date) => {
                  const dayEntries = entries.filter((e) => e.userId === carpenter.id && e.date === date);
                  return (
                    <td
                      key={date}
                      className="p-2 align-top min-h-[64px] hover:bg-surface-container-low transition-colors"
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const entryId = Number(e.dataTransfer.getData("text/plain"));
                        if (entryId) handleDrop(entryId, carpenter.id, date);
                      }}
                      onClick={(e) => {
                        if (e.target === e.currentTarget) {
                          setDialogState({ mode: "create", userId: carpenter.id, date });
                        }
                      }}
                    >
                      {dayEntries.map((entry) => (
                        <div
                          key={entry.id}
                          draggable
                          onDragStart={(e) => e.dataTransfer.setData("text/plain", String(entry.id))}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDialogState({ mode: "edit", entry });
                          }}
                        >
                          <AssignmentBlock entry={entry} />
                        </div>
                      ))}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {dialogState && (
        <AssignmentDialog
          state={dialogState}
          carpenters={carpenters}
          projects={projects}
          onClose={() => setDialogState(null)}
          onSaved={(updated) => {
            setEntries((prev) => (prev.some((e) => e.id === updated.id) ? prev.map((e) => (e.id === updated.id ? updated : e)) : [...prev, updated]));
            setDialogState(null);
          }}
          onDeleted={(entryId) => {
            setEntries((prev) => prev.filter((e) => e.id !== entryId));
            setDialogState(null);
          }}
        />
      )}
    </>
  );
}

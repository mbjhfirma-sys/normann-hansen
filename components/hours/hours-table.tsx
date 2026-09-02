"use client";

import { useState } from "react";
import { DayEntriesDialog } from "./day-entries-dialog";

interface Project {
  id: number;
  name: string;
}

interface EmployeeWeek {
  user: { id: number; name: string };
  days: { label: string; totalMinutes: number }[];
  totalMinutes: number;
}

const WEEKDAY_SHORT = ["MAN", "TIR", "ONS", "TOR", "FRE"];

function weekdayDates(weekStart: string): string[] {
  const dates: string[] = [];
  const d = new Date(weekStart + "T00:00:00Z");
  for (let i = 0; i < 5; i++) {
    dates.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return dates;
}

function formatHours(minutes: number): string {
  if (minutes === 0) return "–";
  return (minutes / 60).toFixed(1).replace(".", ",");
}

export function HoursTable({
  rows,
  projects,
  weekStart,
}: {
  rows: EmployeeWeek[];
  projects: Project[];
  weekStart: string;
}) {
  const [dialogState, setDialogState] = useState<{ userId: number; userName: string; date: string } | null>(null);
  const dates = weekdayDates(weekStart);

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse bg-surface-container-lowest rounded-xl border border-surface-variant">
          <thead>
            <tr className="border-b border-surface-variant">
              <th className="text-left p-3 font-label-md text-label-md text-on-surface-variant">MEDARBEJDER</th>
              {WEEKDAY_SHORT.map((label) => (
                <th key={label} className="text-center p-3 font-label-md text-label-md text-on-surface-variant">
                  {label}
                </th>
              ))}
              <th className="text-center p-3 font-label-md text-label-md text-on-surface-variant">TOTAL</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.user.id} className="border-b border-surface-variant last:border-0">
                <td className="p-3 font-body-md text-body-md text-on-surface">{row.user.name}</td>
                {row.days.map((day, i) => (
                  <td key={day.label} className="text-center p-3">
                    <button
                      type="button"
                      onClick={() => setDialogState({ userId: row.user.id, userName: row.user.name, date: dates[i] })}
                      className="font-body-md text-body-md text-on-surface hover:underline"
                    >
                      {formatHours(day.totalMinutes)}
                    </button>
                  </td>
                ))}
                <td className="text-center p-3 font-title-lg text-title-lg text-on-surface">
                  {formatHours(row.totalMinutes)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {dialogState && (
        <DayEntriesDialog
          userId={dialogState.userId}
          userName={dialogState.userName}
          date={dialogState.date}
          projects={projects}
          onClose={() => setDialogState(null)}
        />
      )}
    </>
  );
}

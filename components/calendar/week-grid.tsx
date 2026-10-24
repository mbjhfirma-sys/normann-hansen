"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { WeatherIcon } from "@/components/weather-icon";
import { AssignmentBlock } from "./assignment-block";
import { AssignmentDialog } from "./assignment-dialog";
import { CapacityPanel } from "./capacity-panel";
import { ActivityLog, type ScheduleActivityItem } from "./activity-log";
import { applyMove } from "@/lib/calendar-dnd";
import { weekdayDates, weekdayName } from "@/lib/calendar-week";
import { buildCapacityRows, findConflictingEntryIds } from "@/lib/calendar-capacity";
import { compareDayPlannedVsActual } from "@/lib/calendar-actual-diff";
import type { ActualDayEntry } from "@/lib/data/time-entries";
import type { DayForecast } from "@/lib/weather";
import { moveScheduleEntryAction, copyPreviousWeekAction } from "@/app/(owner)/kalender/actions";
import { MissingRegistrationsBanner, type MissingRegistration } from "./missing-registrations-banner";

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
type Filter = "all" | "conflicts" | number;

const WEEKDAY_LABELS = ["MAN", "TIR", "ONS", "TOR", "FRE"];
const PROJECT_PALETTE = ["#003594", "#F6A309", "#0E7C7B", "#4b41e1", "#943700"];

export function WeekGrid({
  carpenters,
  projects,
  weekStart,
  entries: initialEntries,
  forecast,
  activity,
  weeklyHoursTarget,
  removedAssignments = [],
  actualEntries = [],
  missingRegistrations = [],
}: {
  carpenters: Carpenter[];
  projects: Project[];
  weekStart: string;
  entries: ScheduleEntry[];
  forecast: DayForecast[];
  activity: ScheduleActivityItem[];
  weeklyHoursTarget: number;
  removedAssignments?: { projectId: number; userId: number }[];
  actualEntries?: ActualDayEntry[];
  missingRegistrations?: MissingRegistration[];
}) {
  const [entries, setEntries] = useState(initialEntries);
  const [dialogState, setDialogState] = useState<DialogState>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [copying, setCopying] = useState(false);
  const [showActual, setShowActual] = useState(false);
  const { showToast } = useToast();
  const router = useRouter();
  const dates = weekdayDates(weekStart);

  const forecastByDate = new Map(forecast.map((f) => [f.date, f]));
  const projectColors = new Map(projects.map((p, i) => [p.id, PROJECT_PALETTE[i % PROJECT_PALETTE.length]]));
  const conflictIds = findConflictingEntryIds(entries);
  const comparisons = compareDayPlannedVsActual(entries, actualEntries);
  const comparisonByKey = new Map(comparisons.map((c) => [`${c.userId}|${c.date}`, c]));
  const projectNameById = new Map(projects.map((p) => [p.id, p.name]));
  const capacityRows = buildCapacityRows(
    entries,
    carpenters.map((c) => c.id),
    weeklyHoursTarget * 60
  );
  const namesById = new Map(carpenters.map((c) => [c.id, c.name]));

  const totalPlannedMinutes = capacityRows.reduce((sum, r) => sum + r.totalMinutes, 0);
  const freeMinutes = capacityRows.reduce((sum, r) => sum + Math.max(0, r.targetMinutes - r.totalMinutes), 0);

  const underBooked = [...capacityRows]
    .filter((r) => r.totalMinutes < r.targetMinutes * 0.85)
    .sort((a, b) => a.totalMinutes - b.totalMinutes)[0];
  const suggestion = underBooked
    ? {
        name: namesById.get(underBooked.userId) ?? "",
        hours: Math.round(underBooked.totalMinutes / 60),
        freeDay: dates.find((d) => !entries.some((e) => e.userId === underBooked.userId && e.date === d)),
      }
    : null;

  const searchLower = search.trim().toLowerCase();
  const visibleCarpenters = carpenters.filter((c) => {
    if (searchLower && !c.name.toLowerCase().includes(searchLower)) return false;
    if (filter === "conflicts") {
      return entries.some((e) => e.userId === c.id && conflictIds.has(e.id));
    }
    if (typeof filter === "number") {
      return entries.some((e) => e.userId === c.id && e.projectId === filter);
    }
    return true;
  });

  function handleDrop(entryId: number, userId: number, date: string) {
    const previous = entries;
    setEntries((prev) => applyMove(prev, entryId, { userId, date }));
    moveScheduleEntryAction(entryId, { userId, date })
      .then(() => router.refresh())
      .catch(() => {
        setEntries(previous);
        showToast("Kunne ikke flytte vagten", "error");
      });
  }

  async function handleCopyPreviousWeek() {
    setCopying(true);
    try {
      const { created } = await copyPreviousWeekAction(weekStart);
      if (created.length > 0) {
        setEntries((prev) => [...prev, ...created]);
        showToast(`${created.length} vagt${created.length === 1 ? "" : "er"} kopieret fra sidste uge`);
        router.refresh();
      } else {
        showToast("Ingen nye vagter at kopiere");
      }
    } catch {
      showToast("Kunne ikke kopiere sidste uge", "error");
    } finally {
      setCopying(false);
    }
  }

  return (
    <>
      <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap flex-1">
          <div className="flex items-center gap-2 px-3 py-2 rounded-[10px] bg-surface-container-lowest border border-outline-variant w-full sm:w-56 min-w-0">
            <span className="material-symbols-outlined text-[16px] text-on-surface-variant">search</span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Søg håndværker"
              className="flex-1 min-w-0 bg-transparent outline-none font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant"
            />
          </div>
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`px-3 py-1.5 rounded-full font-label-md text-label-md font-semibold ${
              filter === "all" ? "bg-on-surface text-surface" : "bg-surface-container-lowest border border-outline-variant text-on-surface-variant"
            }`}
          >
            Alle
          </button>
          {projects.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setFilter(p.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full font-label-md text-label-md font-semibold ${
                filter === p.id ? "bg-on-surface text-surface" : "bg-surface-container-lowest border border-outline-variant text-on-surface-variant"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: projectColors.get(p.id) }} />
              {p.name}
            </button>
          ))}
          {conflictIds.size > 0 && (
            <button
              type="button"
              onClick={() => setFilter("conflicts")}
              className={`px-3 py-1.5 rounded-full font-label-md text-label-md font-bold ${
                filter === "conflicts" ? "bg-error text-on-error" : "bg-error-container text-error"
              }`}
            >
              ⚠ Konflikter ({conflictIds.size})
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowActual((s) => !s)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border font-label-md text-label-md ${
              showActual ? "bg-on-surface text-surface border-on-surface" : "border-outline-variant text-on-surface-variant"
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">fact_check</span>
            Vis registreret tid
          </button>
          <button
            type="button"
            onClick={handleCopyPreviousWeek}
            disabled={copying}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[16px]">content_copy</span>
            {copying ? "Kopierer…" : "Kopiér forrige uge"}
          </button>
          <Button
            type="button"
            onClick={() => setDialogState({ mode: "create", userId: carpenters[0]?.id ?? 0, date: dates[0] })}
          >
            Planlæg arbejde
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
        <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-3 flex items-center gap-3">
          <span className="material-symbols-outlined text-primary">schedule</span>
          <div>
            <p className="font-headline-md text-[17px] font-extrabold text-on-surface leading-none">
              {Math.round(totalPlannedMinutes / 60)} t
            </p>
            <p className="font-label-md text-[10.5px] text-on-surface-variant mt-1">planlagt denne uge</p>
          </div>
        </div>
        <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-3 flex items-center gap-3">
          <span className="material-symbols-outlined text-[#B67300]">person_off</span>
          <div>
            <p className="font-headline-md text-[17px] font-extrabold text-on-surface leading-none">
              {Math.round(freeMinutes / 60)} t
            </p>
            <p className="font-label-md text-[10.5px] text-on-surface-variant mt-1">ledig kapacitet</p>
          </div>
        </div>
        <div className="bg-error-container/40 border border-error/30 rounded-xl p-3 flex items-center gap-3">
          <span className="material-symbols-outlined text-error">error</span>
          <div>
            <p className="font-headline-md text-[17px] font-extrabold text-error leading-none">{conflictIds.size}</p>
            <p className="font-label-md text-[10.5px] text-error mt-1">vagter i konflikt</p>
          </div>
        </div>
      </div>

      {suggestion && (
        <div className="flex items-center gap-3 bg-gradient-to-r from-primary-fixed to-surface-container rounded-xl border border-primary-container/20 px-4 py-2.5 mb-3">
          <span className="material-symbols-outlined text-primary">lightbulb</span>
          <p className="font-body-md text-body-md text-on-surface flex-1">
            <span className="font-bold">Forslag:</span> {suggestion.name} har kun {suggestion.hours} timer planlagt denne uge
            {suggestion.freeDay ? ` — ${weekdayName(suggestion.freeDay)} er ledig` : ""}.
          </p>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-4 items-start">
        <div className="w-full lg:flex-1 overflow-x-auto bg-surface-container-lowest border border-surface-variant rounded-2xl">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className="text-left p-2 font-label-md text-label-md text-on-surface-variant w-40 border-b border-surface-variant"></th>
                {dates.map((date, i) => {
                  const day = forecastByDate.get(date);
                  return (
                    <th key={date} className="text-center p-2 border-b border-l border-surface-variant">
                      <div className="font-label-md text-label-md text-on-surface-variant">
                        {WEEKDAY_LABELS[i]} <span className="text-on-surface">{date.slice(8, 10)}</span>
                      </div>
                      {day && (
                        <div className="flex items-center justify-center gap-1 mt-1">
                          <WeatherIcon condition={day.condition} size={14} />
                          <span className="font-label-md text-label-md text-on-surface-variant">{day.tempMax}°</span>
                        </div>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {visibleCarpenters.map((carpenter) => (
                <tr key={carpenter.id} className="border-t border-surface-variant">
                  <td className="p-2 font-body-md text-body-md text-on-surface font-medium">{carpenter.name}</td>
                  {dates.map((date) => {
                    const dayEntries = entries.filter((e) => e.userId === carpenter.id && e.date === date);
                    return (
                      <td
                        key={date}
                        className="p-1.5 align-top min-h-[64px] border-l border-surface-variant hover:bg-surface-container-low transition-colors"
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
                            <AssignmentBlock
                              entry={entry}
                              accentColor={projectColors.get(entry.projectId) ?? PROJECT_PALETTE[0]}
                              conflict={conflictIds.has(entry.id)}
                            />
                          </div>
                        ))}
                        {showActual &&
                          (() => {
                            const comparison = comparisonByKey.get(`${carpenter.id}|${date}`);
                            const dayActual = actualEntries.filter((a) => a.userId === carpenter.id && a.date === date);
                            if (dayActual.length === 0) return null;
                            const mismatch = comparison ? !comparison.matches : true;
                            return (
                              <div
                                className={`mt-1 rounded-lg border px-1.5 py-1 ${
                                  mismatch ? "border-error/50 bg-error-container/30" : "border-surface-variant bg-surface-container-low"
                                }`}
                              >
                                <p className="font-label-md text-[10px] text-on-surface-variant uppercase mb-0.5">Registreret</p>
                                {dayActual.map((a) => (
                                  <div key={a.id} className="flex items-center gap-1 py-0.5">
                                    <p className="font-label-md text-label-md text-on-surface truncate">
                                      {projectNameById.get(a.projectId) ?? a.projectName} · {(a.minutes / 60).toFixed(1).replace(".", ",")}t
                                    </p>
                                    {a.workType === "extra" && (
                                      <span className="shrink-0 px-1 py-0.5 rounded text-[9px] font-bold bg-tertiary-container text-on-tertiary-container">
                                        Ekstra
                                      </span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            );
                          })()}
                      </td>
                    );
                  })}
                </tr>
              ))}
              {visibleCarpenters.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-6 text-center font-body-md text-body-md text-on-surface-variant">
                    Ingen håndværkere matcher.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="w-full lg:w-72 shrink-0 flex flex-col gap-3">
          <MissingRegistrationsBanner missing={missingRegistrations} />
          <CapacityPanel rows={capacityRows} names={namesById} />
          <ActivityLog activity={activity} />
        </div>
      </div>

      {dialogState && (
        <AssignmentDialog
          state={dialogState}
          carpenters={carpenters}
          projects={projects}
          removedAssignments={removedAssignments}
          onClose={() => setDialogState(null)}
          onSaved={(updated) => {
            setEntries((prev) => (prev.some((e) => e.id === updated.id) ? prev.map((e) => (e.id === updated.id ? updated : e)) : [...prev, updated]));
            setDialogState(null);
            router.refresh();
          }}
          onDeleted={(entryId) => {
            setEntries((prev) => prev.filter((e) => e.id !== entryId));
            setDialogState(null);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

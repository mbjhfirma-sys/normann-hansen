"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/toast";
import { saveMyDayEntriesAction } from "@/app/(carpenter)/hjem/actions";
import { copenhagenDateString } from "@/lib/time";

type SavedEntry = { projectId: number | null; extraWorkCaseId: number | null; name: string; hours: number };
type CatalogItem = {
  key: string;
  projectId: number | null;
  extraWorkCaseId: number | null;
  name: string;
  sub: string;
  projectName?: string;
};
type Row = CatalogItem & { hours: number };

// Numeric-aware so "Blok 2" sorts before "Blok 10" instead of after it.
const NATURAL_SORT = new Intl.Collator("da-DK", { numeric: true, sensitivity: "base" });

interface TallyCardProps {
  status: "logged" | "not_started" | "absent";
  savedEntries: SavedEntry[];
  /** Whether the owner has already approved this day's entries. Informational
   * only - it no longer blocks editing (saveMyDayEntries accepts the edit
   * regardless), it just changes which status line the summary view shows. */
  approved: boolean;
  ownerName: string | null;
  myProjects: { id: number; name: string }[];
  openExtraWorkCases: { id: number; title: string; projectName: string }[];
  defaultEntry: { projectId: number; hours: number } | null;
  /** The day this card edits, "YYYY-MM-DD". Defaults to today (Hjem's own
   * usage never passes it) - Mine Timer's past-day edit view passes its
   * specific date explicitly, and every "i dag" label below reflects that. */
  date?: string;
}

const SHORT_DATE = new Intl.DateTimeFormat("da-DK", { day: "numeric", month: "short" });

function formatShortDate(dateStr: string): string {
  return SHORT_DATE.format(new Date(dateStr + "T00:00:00Z")).replace(".", "");
}

// Hand-styled to match the mockup's own button language, same reasoning as
// components/carpenter/status-card.tsx documents for its own PRIMARY_BUTTON etc.
const PRIMARY_BUTTON =
  "bg-primary text-on-primary hover:opacity-90 rounded-lg h-14 font-label-md text-label-md flex items-center justify-center gap-2 transition-opacity shadow-sm disabled:opacity-50";

function keyOf(projectId: number | null, extraWorkCaseId: number | null): string {
  return extraWorkCaseId != null ? `extra:${extraWorkCaseId}` : `project:${projectId}`;
}

function formatHours(n: number): string {
  return `${n.toFixed(1).replace(".", ",")}t`;
}

function toRow(entry: SavedEntry): Row {
  return {
    key: keyOf(entry.projectId, entry.extraWorkCaseId),
    projectId: entry.projectId,
    extraWorkCaseId: entry.extraWorkCaseId,
    name: entry.name,
    sub: entry.extraWorkCaseId != null ? "Ekstraopgave" : "Projekt",
    hours: entry.hours,
  };
}

export function TallyCard({
  status,
  savedEntries,
  approved,
  ownerName,
  myProjects,
  openExtraWorkCases,
  defaultEntry,
  date,
}: TallyCardProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();

  const isToday = date == null || date === copenhagenDateString(new Date());
  const dayLabel = isToday ? "i dag" : formatShortDate(date);

  const catalog: CatalogItem[] = [
    ...myProjects.map((p) => ({ key: keyOf(p.id, null), projectId: p.id, extraWorkCaseId: null, name: p.name, sub: "Projekt" })),
    ...openExtraWorkCases.map((c) => ({
      key: keyOf(null, c.id),
      projectId: null,
      extraWorkCaseId: c.id,
      name: c.title,
      sub: "Ekstraopgave",
      projectName: c.projectName,
    })),
  ];

  function startingRows(): Row[] {
    if (savedEntries.length > 0) return savedEntries.map(toRow);
    if (defaultEntry) {
      const project = myProjects.find((p) => p.id === defaultEntry.projectId);
      if (project) return [toRow({ projectId: project.id, extraWorkCaseId: null, name: project.name, hours: defaultEntry.hours })];
    }
    return [];
  }

  const [savedRows, setSavedRows] = useState<Row[]>(savedEntries.map(toRow));
  const [rows, setRows] = useState<Row[]>(startingRows);
  const [editing, setEditing] = useState(savedEntries.length === 0);
  const [pickerOpen, setPickerOpen] = useState(false);

  const availableCatalog = catalog.filter((c) => !rows.some((r) => r.key === c.key));

  const projectItems = availableCatalog
    .filter((c) => c.extraWorkCaseId == null)
    .sort((a, b) => NATURAL_SORT.compare(a.name, b.name));

  const extraWorkByProject = new Map<string, CatalogItem[]>();
  for (const item of availableCatalog.filter((c) => c.extraWorkCaseId != null)) {
    const group = item.projectName ?? "Andet";
    const list = extraWorkByProject.get(group) ?? [];
    list.push(item);
    extraWorkByProject.set(group, list);
  }
  const extraWorkGroups = [...extraWorkByProject.entries()]
    .sort(([a], [b]) => NATURAL_SORT.compare(a, b))
    .map(([projectName, items]) => [projectName, items.sort((a, b) => NATURAL_SORT.compare(a.name, b.name))] as const);
  const total = rows.reduce((sum, r) => sum + r.hours, 0);
  // Also true once savedRows is non-empty: removing your only (or last)
  // saved entry brings total to 0, but that removal still needs to reach
  // the server - disabling Save at that point would strand it as a
  // local-only change that reappears next time the page loads.
  const canSave = total > 0 || savedRows.length > 0;

  function addItem(item: CatalogItem) {
    setRows((prev) => [...prev, { ...item, hours: 1 }]);
    setPickerOpen(false);
  }

  function removeItem(key: string) {
    setRows((prev) => prev.filter((r) => r.key !== key));
  }

  function adjust(key: string, delta: number) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, hours: Math.max(0, Math.round((r.hours + delta) * 10) / 10) } : r)));
  }

  function openForEdit() {
    setRows(savedRows.length > 0 ? savedRows.map((r) => ({ ...r })) : startingRows());
    setEditing(true);
  }

  function handleSave() {
    const items = rows
      .filter((r) => r.hours > 0)
      .map((r) => (r.extraWorkCaseId != null ? { extraWorkCaseId: r.extraWorkCaseId, hours: r.hours } : { projectId: r.projectId!, hours: r.hours }));

    startTransition(async () => {
      try {
        await saveMyDayEntriesAction(items, date);
        const kept = rows.filter((r) => r.hours > 0);
        setSavedRows(kept);
        // Stay on the (now empty) edit view instead of a "Gemt: 0,0t i dag"
        // summary, which would read as if 0 hours were deliberately logged
        // rather than everything having just been removed.
        setEditing(kept.length === 0);
        showToast(kept.length === 0 ? "Timer fjernet" : "Timer gemt");
        router.refresh();
      } catch {
        showToast("Kunne ikke gemme timer", "error");
      }
    });
  }

  if (!editing) {
    return (
      <section className="bg-surface-container-lowest rounded-xl shadow-md p-6 border-l-4 border-primary flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">check_circle</span>
          <div>
            <p className="font-body-md text-body-md text-on-surface font-bold">Gemt: {formatHours(total)} {dayLabel}</p>
            <p className="font-label-md text-label-md text-on-surface-variant">
              {approved ? `Godkendt af chefen${ownerName ? ` (${ownerName})` : ""}` : "Timerne venter på godkendelse"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {savedRows.map((r) => (
            <span key={r.key} className="bg-surface-container-low rounded-full px-2.5 py-1 font-label-md text-label-md text-on-surface font-medium">
              {r.name} · {formatHours(r.hours)}
            </span>
          ))}
        </div>
        <button type="button" onClick={openForEdit} className="self-start font-label-md text-label-md text-primary font-bold underline">
          Rediger timer
        </button>
      </section>
    );
  }

  return (
    <section className="bg-surface-container-lowest rounded-xl shadow-md p-6 border-l-4 border-outline-variant flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="font-label-md text-label-md text-on-surface-variant font-bold tracking-wider uppercase">Timer {dayLabel}</h2>
        <div className="flex items-center gap-2">
          {total > 0 && <span className="font-label-md text-label-md text-[#B67300] font-bold">Ikke gemt</span>}
          <span className="bg-primary text-on-primary font-label-md text-label-md font-bold rounded-full px-3 py-1">{formatHours(total)}</span>
        </div>
      </div>

      {rows.length > 0 && (
        <div className="flex flex-col gap-2">
          {rows.map((r) => (
            <div key={r.key} className="flex items-center justify-between gap-2 bg-surface-container-low rounded-lg px-3 py-2.5">
              <div className="min-w-0">
                <p className="font-body-md text-body-md text-on-surface font-semibold truncate">{r.name}</p>
                <p className="font-label-md text-label-md text-on-surface-variant">{r.sub}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => adjust(r.key, -0.5)}
                  disabled={r.hours <= 0}
                  aria-label="Færre timer"
                  className="w-7 h-7 rounded-full border border-outline-variant text-on-surface-variant flex items-center justify-center font-bold disabled:opacity-40"
                >
                  −
                </button>
                <span className="min-w-[44px] text-center font-body-md text-body-md font-bold text-on-surface tabular-nums">{formatHours(r.hours)}</span>
                <button
                  type="button"
                  onClick={() => adjust(r.key, 0.5)}
                  aria-label="Flere timer"
                  className="w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center font-bold"
                >
                  +
                </button>
                <button
                  type="button"
                  onClick={() => removeItem(r.key)}
                  aria-label="Fjern"
                  className="w-5 h-5 rounded-full text-on-surface-variant flex items-center justify-center ml-0.5"
                >
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {pickerOpen ? (
        <div className="border border-outline-variant rounded-lg overflow-hidden">
          <div className="max-h-80 overflow-y-auto">
            {availableCatalog.length > 0 ? (
              <>
                {projectItems.length > 0 && (
                  <div>
                    <p className="px-3 pt-2.5 pb-1 font-label-md text-label-md text-on-surface-variant font-bold tracking-wider uppercase">
                      PROJEKTER
                    </p>
                    {projectItems.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => addItem(item)}
                        className="w-full flex items-center justify-between gap-2 bg-surface-container-lowest border-b border-surface-variant last:border-b-0 px-3 py-3 text-left"
                      >
                        <span>
                          <span className="block font-body-md text-body-md text-on-surface font-semibold">{item.name}</span>
                          <span className="block font-label-md text-label-md text-on-surface-variant">{item.sub}</span>
                        </span>
                        <span className="material-symbols-outlined text-primary">add_circle</span>
                      </button>
                    ))}
                  </div>
                )}
                {extraWorkGroups.length > 0 && (
                  <div>
                    <p className="px-3 pt-2.5 pb-1 font-label-md text-label-md text-on-surface-variant font-bold tracking-wider uppercase">
                      EKSTRAOPGAVER
                    </p>
                    {extraWorkGroups.map(([projectName, items]) => (
                      <div key={projectName}>
                        <p className="px-3 pt-1.5 pb-0.5 font-label-md text-label-md text-on-surface-variant font-semibold">
                          På {projectName}
                        </p>
                        {items.map((item) => (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => addItem(item)}
                            className="w-full flex items-center justify-between gap-2 bg-surface-container-lowest border-b border-surface-variant last:border-b-0 px-3 py-3 text-left"
                          >
                            <span className="block font-body-md text-body-md text-on-surface font-semibold">{item.name}</span>
                            <span className="material-symbols-outlined text-primary">add_circle</span>
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <p className="p-3.5 font-label-md text-label-md text-on-surface-variant text-center">
                Alle dine projekter og opgaver er allerede tilføjet.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setPickerOpen(false)}
            className="w-full bg-surface-container-low font-label-md text-label-md text-on-surface-variant font-bold py-2.5"
          >
            Luk
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="border border-dashed border-outline-variant rounded-lg py-3 font-label-md text-label-md text-on-surface-variant font-bold flex items-center justify-center gap-1.5"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          Vælg projekt eller opgave
        </button>
      )}

      <button type="button" disabled={!canSave || isPending} onClick={handleSave} className={PRIMARY_BUTTON}>
        {isToday ? "Gem timer for i dag" : "Gem ændringer"}
      </button>
    </section>
  );
}

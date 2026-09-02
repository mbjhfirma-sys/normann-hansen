"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { approveTimeEntriesAction } from "@/app/(owner)/timer/actions";
import { TimeEntryDialog, type TimeEntryDialogState } from "./time-entry-dialog";

type ApprovalStatus = "pending" | "approved";

interface Carpenter {
  id: number;
  name: string;
}
interface Project {
  id: number;
  name: string;
}
interface TimeEntryRow {
  id: number;
  userId: number;
  userName: string;
  userAvatarUrl: string | null;
  projectId: number;
  projectName: string;
  date: string;
  dayLabel: string;
  startTime: string;
  endTime: string;
  hours: number;
  activity: string | null;
  approvalStatus: ApprovalStatus;
}

const PAGE_SIZE = 10;

const STATUS_FILTERS: { value: "pending" | "approved" | "all"; label: string }[] = [
  { value: "pending", label: "Afventer Godkendelse" },
  { value: "approved", label: "Godkendt" },
  { value: "all", label: "Alle" },
];

function escapeCsvField(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

function toCsv(rows: TimeEntryRow[]): string {
  const header = ["Medarbejder", "Dato", "Projekt", "Aktivitet", "Timer", "Status"];
  const lines = rows.map((r) =>
    [
      r.userName,
      r.date,
      r.projectName,
      r.activity ?? "",
      r.hours.toFixed(1),
      r.approvalStatus === "approved" ? "Godkendt" : "Afventer",
    ]
      .map(escapeCsvField)
      .join(",")
  );
  return [header.join(","), ...lines].join("\n");
}

function downloadCsv(csv: string, filename: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function TimerReviewTable({
  entries,
  carpenters,
  projects,
  weekStart,
}: {
  entries: TimeEntryRow[];
  carpenters: Carpenter[];
  projects: Project[];
  weekStart: string;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState<number | "all">("all");
  const [statusFilter, setStatusFilter] = useState<"pending" | "approved" | "all">("pending");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [dialogState, setDialogState] = useState<TimeEntryDialogState | null>(null);
  const [approving, setApproving] = useState(false);

  const filtered = useMemo(() => {
    return entries.filter((e) => {
      const matchesSearch = search.trim() === "" || e.userName.toLowerCase().includes(search.trim().toLowerCase());
      const matchesProject = projectFilter === "all" || e.projectId === projectFilter;
      const matchesStatus = statusFilter === "all" || e.approvalStatus === statusFilter;
      return matchesSearch && matchesProject && matchesStatus;
    });
  }, [entries, search, projectFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageEntries = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const selectablePageIds = pageEntries.filter((e) => e.approvalStatus === "pending").map((e) => e.id);
  const allPageSelected = selectablePageIds.length > 0 && selectablePageIds.every((id) => selectedIds.has(id));

  function updateFilter<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      setPage(1);
    };
  }

  function toggleSelectAll() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        for (const id of selectablePageIds) next.delete(id);
      } else {
        for (const id of selectablePageIds) next.add(id);
      }
      return next;
    });
  }

  function toggleSelect(id: number) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleApproveSelected() {
    if (selectedIds.size === 0) return;
    setApproving(true);
    try {
      await approveTimeEntriesAction([...selectedIds]);
      setSelectedIds(new Set());
      router.refresh();
      showToast("Registreringer godkendt");
    } catch {
      showToast("Kunne ikke godkende registreringerne", "error");
    } finally {
      setApproving(false);
    }
  }

  function handleExportCsv() {
    const csv = toCsv(filtered);
    downloadCsv(csv, `tidsregistrering-${weekStart}.csv`);
  }

  return (
    <div className="space-y-section-gap">
      <div className="flex gap-3 w-full md:w-auto md:justify-end">
        <button
          type="button"
          onClick={handleExportCsv}
          className="flex-1 md:flex-none px-4 py-2 border border-outline-variant rounded-lg text-on-surface-variant font-body-md text-body-md hover:bg-surface-container-low transition-colors flex items-center justify-center gap-2"
        >
          <span className="material-symbols-outlined text-[18px]">download</span>
          Eksportér CSV
        </button>
        <button
          type="button"
          onClick={handleApproveSelected}
          disabled={selectedIds.size === 0 || approving}
          className="flex-1 md:flex-none px-4 py-2 bg-primary text-on-primary rounded-lg font-body-md text-body-md hover:bg-on-primary-fixed-variant transition-colors flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <span className="material-symbols-outlined text-[18px]">check_circle</span>
          Godkend Valgte{selectedIds.size > 0 ? ` (${selectedIds.size})` : ""}
        </button>
      </div>

      <div className="bg-surface-container-lowest rounded-xl shadow-sm p-4 flex flex-col md:flex-row gap-4 items-end">
        <div className="w-full md:w-64">
          <label className="font-label-md text-label-md text-on-surface-variant block mb-1">Søg medarbejder</label>
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3 top-2.5 text-outline text-[20px]">search</span>
            <Input
              className="pl-10"
              placeholder="Navn..."
              value={search}
              onChange={(e) => updateFilter(setSearch)(e.target.value)}
            />
          </div>
        </div>
        <div className="w-full md:w-48">
          <label className="font-label-md text-label-md text-on-surface-variant block mb-1">Projekt</label>
          <select
            value={projectFilter}
            onChange={(e) => updateFilter(setProjectFilter)(e.target.value === "all" ? "all" : Number(e.target.value))}
            className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg py-2 px-3 font-body-md text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-fixed transition-all appearance-none"
          >
            <option value="all">Alle Projekter</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="w-full md:w-48">
          <label className="font-label-md text-label-md text-on-surface-variant block mb-1">Status</label>
          <select
            value={statusFilter}
            onChange={(e) => updateFilter(setStatusFilter)(e.target.value as "pending" | "approved" | "all")}
            className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg py-2 px-3 font-body-md text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-fixed transition-all appearance-none"
          >
            {STATUS_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
        <Button type="button" variant="secondary" onClick={() => setDialogState({ mode: "create", defaultDate: weekStart })}>
          + Ny registrering
        </Button>
      </div>

      <div className="bg-surface-container-lowest rounded-xl shadow-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low border-b border-surface-container-high">
                <th className="p-4 w-12">
                  <input
                    type="checkbox"
                    className="rounded border-outline-variant text-primary focus:ring-primary"
                    checked={allPageSelected}
                    onChange={toggleSelectAll}
                    disabled={selectablePageIds.length === 0}
                  />
                </th>
                <th className="p-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">
                  Medarbejder
                </th>
                <th className="p-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Dato</th>
                <th className="p-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Projekt</th>
                <th className="p-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Aktivitet</th>
                <th className="p-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider text-right">
                  Timer
                </th>
                <th className="p-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Status</th>
                <th className="p-4 w-16"></th>
              </tr>
            </thead>
            <tbody className="font-body-md text-body-md text-on-surface">
              {pageEntries.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-on-surface-variant">
                    Ingen registreringer fundet.
                  </td>
                </tr>
              ) : (
                pageEntries.map((entry) => {
                  const isApproved = entry.approvalStatus === "approved";
                  return (
                    <tr
                      key={entry.id}
                      className={
                        isApproved
                          ? "border-b border-surface-container-high hover:bg-surface-bright transition-colors bg-surface"
                          : "border-b border-surface-container-high hover:bg-surface-bright transition-colors"
                      }
                    >
                      <td className="p-4">
                        <input
                          type="checkbox"
                          className={
                            isApproved
                              ? "rounded border-outline-variant text-outline opacity-50"
                              : "rounded border-outline-variant text-primary focus:ring-primary"
                          }
                          checked={selectedIds.has(entry.id)}
                          onChange={() => toggleSelect(entry.id)}
                          disabled={isApproved}
                        />
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <Avatar name={entry.userName} imageUrl={entry.userAvatarUrl} size={32} />
                          <span>{entry.userName}</span>
                        </div>
                      </td>
                      <td className="p-4 text-on-surface-variant">{entry.dayLabel}</td>
                      <td className="p-4">{entry.projectName}</td>
                      <td className="p-4 text-on-surface-variant">{entry.activity || "–"}</td>
                      <td className="p-4 text-right font-medium">{entry.hours.toFixed(1)}</td>
                      <td className="p-4">
                        {isApproved ? (
                          <Badge variant="success">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#137333]" />
                            Godkendt
                          </Badge>
                        ) : (
                          <Badge variant="neutral">
                            <span className="w-1.5 h-1.5 rounded-full bg-outline" />
                            Afventer
                          </Badge>
                        )}
                      </td>
                      <td className="p-4 text-right relative">
                        <button
                          type="button"
                          className="text-outline hover:text-primary transition-colors"
                          onClick={() => setOpenMenuId(openMenuId === entry.id ? null : entry.id)}
                        >
                          <span className="material-symbols-outlined text-[20px]">more_vert</span>
                        </button>
                        {openMenuId === entry.id && (
                          <>
                            <div className="fixed inset-0 z-10" onClick={() => setOpenMenuId(null)} />
                            <div className="absolute right-4 top-12 z-20 bg-surface-container-lowest border border-outline-variant rounded-lg shadow-md py-1 w-32">
                              <button
                                type="button"
                                className="w-full text-left px-4 py-2 font-body-md text-body-md text-on-surface hover:bg-surface-container-low"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setDialogState({
                                    mode: "edit",
                                    entry: {
                                      id: entry.id,
                                      userName: entry.userName,
                                      projectName: entry.projectName,
                                      date: entry.date,
                                      startTime: entry.startTime,
                                      endTime: entry.endTime,
                                      activity: entry.activity,
                                    },
                                  });
                                }}
                              >
                                Rediger
                              </button>
                            </div>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="p-4 border-t border-surface-container-high flex justify-between items-center bg-surface-container-lowest">
          <span className="font-body-md text-body-md text-on-surface-variant">
            Viser {pageEntries.length} af {filtered.length} registreringer
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="w-8 h-8 flex items-center justify-center rounded border border-outline-variant text-on-surface-variant hover:bg-surface-container-low transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <span className="material-symbols-outlined text-[18px]">chevron_left</span>
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPage(p)}
                className={
                  p === currentPage
                    ? "w-8 h-8 flex items-center justify-center rounded bg-primary text-on-primary font-body-md"
                    : "w-8 h-8 flex items-center justify-center rounded border border-outline-variant text-on-surface-variant hover:bg-surface-container-low transition-colors font-body-md"
                }
              >
                {p}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="w-8 h-8 flex items-center justify-center rounded border border-outline-variant text-on-surface-variant hover:bg-surface-container-low transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <span className="material-symbols-outlined text-[18px]">chevron_right</span>
            </button>
          </div>
        </div>
      </div>

      {dialogState && (
        <TimeEntryDialog
          state={dialogState}
          carpenters={carpenters}
          projects={projects}
          onClose={() => setDialogState(null)}
          onSaved={() => {
            setDialogState(null);
            router.refresh();
            showToast(dialogState.mode === "edit" ? "Registrering opdateret" : "Registrering tilføjet");
          }}
        />
      )}
    </div>
  );
}

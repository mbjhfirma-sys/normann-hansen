"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { approveTimeEntriesAction, deleteTimeEntryAction } from "@/app/(owner)/timer/actions";
import { TimeEntryDialog, type TimeEntryDialogState } from "./time-entry-dialog";
import { TimerPageHeader } from "./timer-page-header";
import { ApprovalLog, type TimeEntryActivityItem } from "./approval-log";

type ApprovalStatus = "pending" | "approved";
type StatusFilter = "all" | "pending" | "approved" | "overtime";

const OVERTIME_THRESHOLD_HOURS = 8;

interface Carpenter {
  id: number;
  name: string;
}
interface Project {
  id: number;
  name: string;
  parentProjectId?: number | null;
}
type WorkType = "normal" | "extra";
interface ExtraWorkCaseOption {
  id: number;
  projectId: number;
  projectName: string;
  title: string;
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
  workType: WorkType;
  extraWorkCaseId: number | null;
  extraWorkCaseTitle: string | null;
}

const PAGE_SIZE = 10;

function escapeCsvField(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

function toCsv(rows: TimeEntryRow[]): string {
  const header = ["Medarbejder", "Dato", "Projekt", "Type", "Aktivitet", "Timer", "Status"];
  const lines = rows.map((r) =>
    [
      r.userName,
      r.date,
      r.projectName,
      r.workType === "extra" ? `Ekstraopgave${r.extraWorkCaseTitle ? ` (${r.extraWorkCaseTitle})` : ""}` : "Normalt arbejde",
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
  // Excel's "double-click a .csv" path auto-detects encoding from the byte
  // content, not the Blob's declared charset - without a UTF-8 BOM it
  // misreads æ/ø/å (e.g. a real carpenter's name, "Bækkeskov") as mojibake.
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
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
  title,
  weekLabel,
  todayHref,
  prevHref,
  nextHref,
  entries,
  carpenters,
  projects,
  extraWorkCases = [],
  weekStart,
  activity,
}: {
  title: string;
  weekLabel: string;
  todayHref: string;
  prevHref: string;
  nextHref: string;
  entries: TimeEntryRow[];
  carpenters: Carpenter[];
  projects: Project[];
  extraWorkCases?: ExtraWorkCaseOption[];
  weekStart: string;
  activity: TimeEntryActivityItem[];
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState<number | "all">("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("pending");
  const [typeFilter, setTypeFilter] = useState<WorkType | "all">("all");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [dialogState, setDialogState] = useState<TimeEntryDialogState | null>(null);
  const [approving, setApproving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TimeEntryRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const pendingCount = entries.filter((e) => e.approvalStatus === "pending").length;
  const approvedCount = entries.filter((e) => e.approvalStatus === "approved").length;
  const overtimeCount = entries.filter((e) => e.hours > OVERTIME_THRESHOLD_HOURS).length;
  const extraCount = entries.filter((e) => e.workType === "extra").length;

  // Their toggle buttons only render while count > 0 (see below); if a
  // mutation (approve/delete) drops the count to 0 while that filter is
  // still active, fall back to "all" rather than leaving the table showing
  // zero rows with no visible button left to explain why or escape it.
  const effectiveStatusFilter = statusFilter === "overtime" && overtimeCount === 0 ? "all" : statusFilter;
  const effectiveTypeFilter = typeFilter === "extra" && extraCount === 0 ? "all" : typeFilter;

  // Projects at depth 1 (Etape) or 2 (Blok) are indented in the dropdown so
  // the list reads as a hierarchy - Stage/Block filtering is just picking
  // that specific tree node, no separate UI needed.
  const projectDepth = useMemo(() => {
    const byId = new Map(projects.map((p) => [p.id, p]));
    const depthOf = (id: number): number => {
      let depth = 0;
      let current = byId.get(id);
      while (current?.parentProjectId != null) {
        depth++;
        current = byId.get(current.parentProjectId);
      }
      return depth;
    };
    return new Map(projects.map((p) => [p.id, depthOf(p.id)]));
  }, [projects]);

  const filtered = useMemo(() => {
    return entries.filter((e) => {
      const matchesSearch = search.trim() === "" || e.userName.toLowerCase().includes(search.trim().toLowerCase());
      const matchesProject = projectFilter === "all" || e.projectId === projectFilter;
      const matchesStatus =
        effectiveStatusFilter === "all"
          ? true
          : effectiveStatusFilter === "overtime"
            ? e.hours > OVERTIME_THRESHOLD_HOURS
            : e.approvalStatus === effectiveStatusFilter;
      const matchesType = effectiveTypeFilter === "all" || e.workType === effectiveTypeFilter;
      return matchesSearch && matchesProject && matchesStatus && matchesType;
    });
  }, [entries, search, projectFilter, effectiveStatusFilter, effectiveTypeFilter]);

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
    } catch (err) {
      showToast(err instanceof Error && err.message ? err.message : "Kunne ikke godkende registreringerne", "error");
    } finally {
      setApproving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteTimeEntryAction(deleteTarget.id);
      setSelectedIds((prev) => {
        if (!prev.has(deleteTarget.id)) return prev;
        const next = new Set(prev);
        next.delete(deleteTarget.id);
        return next;
      });
      setDeleteTarget(null);
      router.refresh();
      showToast("Registrering slettet");
    } catch (err) {
      showToast(err instanceof Error && err.message ? err.message : "Kunne ikke slette registreringen", "error");
    } finally {
      setDeleting(false);
    }
  }

  function handleExportCsv() {
    const csv = toCsv(filtered);
    downloadCsv(csv, `tidsregistrering-${weekStart}.csv`);
  }

  return (
    <div className="space-y-section-gap">
      <TimerPageHeader
        title={title}
        weekLabel={weekLabel}
        todayHref={todayHref}
        prevHref={prevHref}
        nextHref={nextHref}
        onExportCsv={handleExportCsv}
        onApproveSelected={handleApproveSelected}
        selectedCount={selectedIds.size}
        approving={approving}
        entryCount={entries.length}
      />

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-[10px] bg-on-surface text-surface w-full sm:w-56 min-w-0">
            <span className="material-symbols-outlined text-[16px] opacity-70">search</span>
            <input
              value={search}
              onChange={(e) => updateFilter(setSearch)(e.target.value)}
              placeholder="Søg medarbejder"
              className="flex-1 min-w-0 bg-transparent outline-none font-body-md text-body-md placeholder:opacity-60"
            />
          </div>
          <select
            value={projectFilter}
            onChange={(e) => updateFilter(setProjectFilter)(e.target.value === "all" ? "all" : Number(e.target.value))}
            className="bg-surface-container-lowest border border-outline-variant rounded-lg py-2 px-3 font-body-md text-body-md text-on-surface focus:outline-none focus:border-primary transition-all"
          >
            <option value="all">Alle Projekter</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {"  ".repeat(projectDepth.get(p.id) ?? 0)}
                {p.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => updateFilter(setStatusFilter)("all")}
            className={
              effectiveStatusFilter === "all"
                ? "px-3.5 py-1.5 rounded-full bg-on-surface text-surface font-label-md text-label-md font-semibold"
                : "px-3.5 py-1.5 rounded-full border border-outline-variant text-on-surface-variant font-label-md text-label-md font-semibold"
            }
          >
            Alle
          </button>
          <button
            type="button"
            onClick={() => updateFilter(setStatusFilter)("pending")}
            className={
              statusFilter === "pending"
                ? "px-3.5 py-1.5 rounded-full bg-on-surface text-surface font-label-md text-label-md font-semibold"
                : "px-3.5 py-1.5 rounded-full border border-outline-variant text-on-surface-variant font-label-md text-label-md font-semibold"
            }
          >
            Afventer ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => updateFilter(setStatusFilter)("approved")}
            className={
              statusFilter === "approved"
                ? "px-3.5 py-1.5 rounded-full bg-on-surface text-surface font-label-md text-label-md font-semibold"
                : "px-3.5 py-1.5 rounded-full border border-outline-variant text-on-surface-variant font-label-md text-label-md font-semibold"
            }
          >
            Godkendt ({approvedCount})
          </button>
          {overtimeCount > 0 && (
            <button
              type="button"
              onClick={() => updateFilter(setStatusFilter)("overtime")}
              className={
                statusFilter === "overtime"
                  ? "px-3.5 py-1.5 rounded-full bg-error text-on-error font-label-md text-label-md font-bold"
                  : "px-3.5 py-1.5 rounded-full bg-error-container text-error font-label-md text-label-md font-bold"
              }
            >
              ⚠ Over {OVERTIME_THRESHOLD_HOURS}t ({overtimeCount})
            </button>
          )}
          {extraCount > 0 && (
            <button
              type="button"
              onClick={() => updateFilter(setTypeFilter)(typeFilter === "extra" ? "all" : "extra")}
              className={
                typeFilter === "extra"
                  ? "px-3.5 py-1.5 rounded-full bg-tertiary text-on-tertiary font-label-md text-label-md font-semibold"
                  : "px-3.5 py-1.5 rounded-full bg-tertiary-container text-on-tertiary-container font-label-md text-label-md font-semibold"
              }
            >
              Ekstraopgaver ({extraCount})
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => setDialogState({ mode: "create", defaultDate: weekStart })}
          className="px-4 py-2 border border-outline-variant rounded-lg text-on-surface-variant font-body-md text-body-md hover:bg-surface-container-low transition-colors"
        >
          + Ny registrering
        </button>
      </div>

      <div className="flex flex-col lg:flex-row gap-4 items-start">
        <div className="w-full lg:flex-1 bg-surface-container-lowest rounded-xl shadow-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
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
                  <th className="p-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Tid</th>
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
                    const isOvertime = entry.hours > OVERTIME_THRESHOLD_HOURS;
                    return (
                      <tr
                        key={entry.id}
                        className={
                          isOvertime
                            ? "border-b border-surface-container-high hover:bg-surface-bright transition-colors bg-[#FFF8ED]"
                            : isApproved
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
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <span>{entry.projectName}</span>
                            {entry.workType === "extra" && (
                              <span className="px-1.5 py-0.5 rounded text-[11px] font-bold bg-tertiary-container text-on-tertiary-container whitespace-nowrap">
                                Ekstra
                              </span>
                            )}
                          </div>
                          {entry.workType === "extra" && entry.extraWorkCaseTitle && (
                            <p className="font-label-md text-label-md text-on-surface-variant truncate max-w-[220px]">
                              {entry.extraWorkCaseTitle}
                            </p>
                          )}
                        </td>
                        <td className="p-4 text-on-surface-variant">
                          {entry.startTime}–{entry.endTime}
                        </td>
                        <td className={`p-4 text-right font-medium ${isOvertime ? "text-[#B67300] font-bold" : ""}`}>
                          {entry.hours.toFixed(1)}
                          {isOvertime ? " ⚠" : ""}
                        </td>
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
                                        extraWorkCaseId: entry.extraWorkCaseId,
                                      },
                                    });
                                  }}
                                >
                                  Rediger
                                </button>
                                <button
                                  type="button"
                                  className="w-full text-left px-4 py-2 font-body-md text-body-md text-error hover:bg-surface-container-low"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setDeleteTarget(entry);
                                  }}
                                >
                                  Slet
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

        <ApprovalLog activity={activity} />
      </div>

      {deleteTarget && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-surface-container-lowest rounded-xl p-container-padding w-full max-w-md space-y-4">
            <h3 className="font-headline-md text-headline-md text-on-surface">Slet registrering?</h3>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Dette sletter {deleteTarget.userName}s registrering af {deleteTarget.hours.toFixed(1)} timer på{" "}
              {deleteTarget.projectName} ({deleteTarget.dayLabel}) permanent. Handlingen kan ikke fortrydes.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>
                Annuller
              </Button>
              <Button type="button" variant="danger" onClick={handleDelete} disabled={deleting}>
                {deleting ? "Sletter..." : "Slet permanent"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {dialogState && (
        <TimeEntryDialog
          state={dialogState}
          carpenters={carpenters}
          projects={projects}
          extraWorkCases={extraWorkCases}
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

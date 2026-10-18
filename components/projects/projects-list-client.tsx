"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { NewProjectDialog } from "./new-project-dialog";
import { formatRelativeCopenhagen } from "@/lib/time";
import type { ProjectOverviewRow, ProjectPhaseRow } from "@/lib/data/projects";

export type { ProjectOverviewRow };

type Filter = "all" | "active" | "planned" | "completed" | "overdue";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Alle" },
  { key: "active", label: "Aktive" },
  { key: "planned", label: "Kommende" },
  { key: "completed", label: "Afsluttede" },
];

const STATUS_LABELS: Record<string, string> = {
  planned: "Planlagt",
  active: "I gang",
  completed: "Afsluttet",
};

const STATUS_VARIANT: Record<string, "primary" | "neutral" | "success"> = {
  planned: "neutral",
  active: "primary",
  completed: "success",
};

function StatusBadge({ status, overdue }: { status: string; overdue: boolean }) {
  return overdue ? (
    <Badge variant="error">⚠ Forsinket</Badge>
  ) : (
    <Badge variant={STATUS_VARIANT[status]}>{STATUS_LABELS[status]}</Badge>
  );
}

function Row({ row, indent = false }: { row: ProjectOverviewRow | ProjectPhaseRow; indent?: boolean }) {
  return (
    <tr className={`border-b border-surface-variant last:border-b-0 ${row.overdue ? "bg-error-container/20" : indent ? "bg-surface-container-low/60" : ""}`}>
      <td className="p-0">
        <Link
          href={`/projekter/${row.id}`}
          className={`flex flex-col gap-0.5 p-2.5 hover:bg-surface-container transition-colors ${indent ? "pl-10" : "pl-4"}`}
        >
          <span className="font-body-md text-body-md text-on-surface font-semibold">{row.name}</span>
          <span className="font-label-md text-label-md text-on-surface-variant">{row.address}</span>
        </Link>
      </td>
      <td className="p-2.5">
        <StatusBadge status={row.status} overdue={row.overdue} />
      </td>
      <td className="p-2.5">
        <div className="flex -space-x-2">
          {row.team.map((member) => (
            <Avatar key={member.id} name={member.name} size={26} />
          ))}
        </div>
      </td>
      <td className="p-2.5 font-body-md text-body-md text-on-surface-variant">
        {row.taskCount > 0 ? `${row.completedTaskCount}/${row.taskCount}` : "—"}
      </td>
      <td className="p-2.5 font-body-md text-body-md text-on-surface-variant">
        {row.weekMinutes > 0 ? `${Math.round(row.weekMinutes / 60)} t` : "—"}
      </td>
      <td className="p-2.5 pr-4 font-body-md text-body-md text-on-surface-variant">
        {row.lastActivityAt ? formatRelativeCopenhagen(row.lastActivityAt) : "Ingen aktivitet endnu"}
      </td>
    </tr>
  );
}

export function ProjectsListClient({ projects }: { projects: ProjectOverviewRow[] }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sortAsc, setSortAsc] = useState(true);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  const overdueCount = projects.filter((p) => p.overdue).length;

  const filtered = useMemo(() => {
    const searchLower = search.trim().toLowerCase();
    const matchesSearch = (row: { name: string; address: string }) =>
      !searchLower || row.name.toLowerCase().includes(searchLower) || row.address.toLowerCase().includes(searchLower);

    return projects
      .filter((p) => {
        if (filter === "overdue") return p.overdue || p.phases.some((ph) => ph.overdue);
        if (filter !== "all" && p.status !== filter) return false;
        return matchesSearch(p) || p.phases.some(matchesSearch);
      })
      .sort((a, b) => (sortAsc ? a.name.localeCompare(b.name, "da") : b.name.localeCompare(a.name, "da")));
  }, [projects, search, filter, sortAsc]);

  function toggleExpanded(id: number) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="space-y-gutter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-headline-lg text-headline-lg text-on-surface">Projekter</h2>
          <p className="font-body-md text-body-md text-on-surface-variant mt-1">
            {projects.length} projekt{projects.length === 1 ? "" : "er"}
          </p>
        </div>
        <div className="flex items-center gap-3 min-w-0 flex-wrap sm:flex-nowrap">
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-[10px] bg-surface-container-lowest border border-outline-variant w-full sm:w-56 min-w-0">
            <span className="material-symbols-outlined text-[16px] text-on-surface-variant">search</span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Søg projekter..."
              className="flex-1 min-w-0 bg-transparent outline-none font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant"
            />
          </div>
          <NewProjectDialog />
        </div>
      </div>

      <div className="flex gap-2 flex-wrap">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={
              filter === f.key
                ? "px-3.5 py-1.5 rounded-full bg-on-surface text-surface font-label-md text-label-md font-semibold"
                : "px-3.5 py-1.5 rounded-full border border-outline-variant text-on-surface-variant font-label-md text-label-md font-semibold"
            }
          >
            {f.label}
          </button>
        ))}
        {overdueCount > 0 && (
          <button
            type="button"
            onClick={() => setFilter("overdue")}
            className={
              filter === "overdue"
                ? "px-3.5 py-1.5 rounded-full bg-error text-on-error font-label-md text-label-md font-bold"
                : "px-3.5 py-1.5 rounded-full bg-error-container text-error font-label-md text-label-md font-bold"
            }
          >
            ⚠ Forsinkede ({overdueCount})
          </button>
        )}
      </div>

      <div className="bg-surface-container-lowest border border-surface-variant rounded-2xl overflow-x-auto">
        <table className="w-full border-collapse min-w-[720px]">
          <thead>
            <tr className="bg-surface-container-low border-b border-surface-variant">
              <th className="text-left p-2.5 pl-4">
                <button
                  type="button"
                  onClick={() => setSortAsc((v) => !v)}
                  className="font-label-md text-label-md text-on-surface-variant font-bold tracking-wide flex items-center gap-1"
                >
                  PROJEKT
                  <span className="material-symbols-outlined text-[14px]">{sortAsc ? "arrow_downward" : "arrow_upward"}</span>
                </button>
              </th>
              <th className="text-left p-2.5 font-label-md text-label-md text-on-surface-variant font-bold tracking-wide">STATUS</th>
              <th className="text-left p-2.5 font-label-md text-label-md text-on-surface-variant font-bold tracking-wide">TEAM</th>
              <th className="text-left p-2.5 font-label-md text-label-md text-on-surface-variant font-bold tracking-wide">OPGAVER</th>
              <th className="text-left p-2.5 font-label-md text-label-md text-on-surface-variant font-bold tracking-wide">TIMER/UGE</th>
              <th className="text-left p-2.5 pr-4 font-label-md text-label-md text-on-surface-variant font-bold tracking-wide">
                SENESTE AKTIVITET
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((project) => {
              const hasPhases = project.phases.length > 0;
              const isExpanded = expanded.has(project.id);
              return (
                <Fragment key={project.id}>
                  <tr
                    className={`border-b border-surface-variant last:border-b-0 ${project.overdue ? "bg-error-container/20" : ""}`}
                  >
                    <td className="p-0">
                      <div className="flex items-center pl-1">
                        {hasPhases ? (
                          <button
                            type="button"
                            onClick={() => toggleExpanded(project.id)}
                            aria-label={isExpanded ? "Skjul blokke" : "Vis blokke"}
                            className="p-1.5 text-on-surface-variant hover:text-primary"
                          >
                            <span className="material-symbols-outlined text-[18px]">
                              {isExpanded ? "expand_more" : "chevron_right"}
                            </span>
                          </button>
                        ) : (
                          <span className="w-[30px]" />
                        )}
                        <Link
                          href={`/projekter/${project.id}`}
                          className="flex flex-col gap-0.5 p-2.5 pl-1 hover:bg-surface-container transition-colors flex-1"
                        >
                          <span className="font-body-md text-body-md text-on-surface font-semibold flex items-center gap-2">
                            {project.name}
                            {hasPhases && (
                              <span className="font-label-md text-label-md text-on-surface-variant font-normal">
                                {project.phases.length} blok{project.phases.length === 1 ? "" : "ke"}
                              </span>
                            )}
                          </span>
                          <span className="font-label-md text-label-md text-on-surface-variant">{project.address}</span>
                        </Link>
                      </div>
                    </td>
                    <td className="p-2.5">
                      <StatusBadge status={project.status} overdue={project.overdue} />
                    </td>
                    <td className="p-2.5">
                      <div className="flex -space-x-2">
                        {project.team.map((member) => (
                          <Avatar key={member.id} name={member.name} size={26} />
                        ))}
                      </div>
                    </td>
                    <td className="p-2.5 font-body-md text-body-md text-on-surface-variant">
                      {project.taskCount > 0 ? `${project.completedTaskCount}/${project.taskCount}` : "—"}
                    </td>
                    <td className="p-2.5 font-body-md text-body-md text-on-surface-variant">
                      {project.weekMinutes > 0 ? `${Math.round(project.weekMinutes / 60)} t` : "—"}
                    </td>
                    <td className="p-2.5 pr-4 font-body-md text-body-md text-on-surface-variant">
                      {project.lastActivityAt ? formatRelativeCopenhagen(project.lastActivityAt) : "Ingen aktivitet endnu"}
                    </td>
                  </tr>
                  {hasPhases && isExpanded && project.phases.map((phase) => <Row key={phase.id} row={phase} indent />)}
                </Fragment>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="p-8 text-center font-body-md text-body-md text-on-surface-variant">
                  Ingen projekter fundet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

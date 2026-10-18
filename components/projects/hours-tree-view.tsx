"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { computeTimeBalance } from "@/lib/time-balance";
import { getProjectHoursTreeAction, getProjectHoursDetailAction } from "@/app/(owner)/projekter/[id]/timer/actions";
import type { HoursFilter, HoursTreeNode, TimeEntryDetailRow } from "@/lib/data/projects";

type Carpenter = { id: number; name: string };
type ExtraWorkCaseOption = { id: number; title: string };

function formatHours(minutes: number): string {
  return (minutes / 60).toFixed(1).replace(".", ",");
}

function BalanceBadge({
  targetMinutes,
  productionMinutes,
  extraMinutes,
}: {
  targetMinutes: number | null;
  productionMinutes: number;
  extraMinutes: number;
}) {
  if (targetMinutes == null) return null;
  const balance = computeTimeBalance(targetMinutes, productionMinutes, extraMinutes);
  const variant = balance.timeBalanceMinutes > 0 ? "success" : balance.timeBalanceMinutes === 0 ? "neutral" : "error";
  const label =
    balance.timeBalanceMinutes > 0
      ? `+${formatHours(balance.timeBalanceMinutes)}t`
      : balance.timeBalanceMinutes === 0
        ? "På mål"
        : `-${formatHours(balance.hoursOverTargetMinutes)}t`;
  return <Badge variant={variant}>{label}</Badge>;
}

function DetailTable({ entries }: { entries: TimeEntryDetailRow[] }) {
  if (entries.length === 0) {
    return <p className="font-body-md text-body-md text-on-surface-variant px-4 py-3">Ingen registreringer for denne periode.</p>;
  }
  return (
    <div className="divide-y divide-surface-variant">
      {entries.map((e) => (
        <div key={e.id} className="flex items-center justify-between gap-3 px-4 py-2">
          <div className="min-w-0">
            <p className="font-body-md text-body-md text-on-surface truncate">{e.userName}</p>
            <p className="font-label-md text-label-md text-on-surface-variant truncate">
              {e.date} · {e.startTime}–{e.endTime ?? "nu"}
              {e.workType === "extra" ? ` · ${e.extraWorkCaseTitle ?? "Ekstraarbejde"}` : ""}
            </p>
          </div>
          <p className="font-body-md text-body-md text-on-surface shrink-0">{formatHours(e.minutes)}t</p>
        </div>
      ))}
    </div>
  );
}

function TreeRow({ node, filters, depth }: { node: HoursTreeNode; filters: HoursFilter; depth: number }) {
  const [expanded, setExpanded] = useState(depth === 0);
  const [showDetail, setShowDetail] = useState(false);
  const [detail, setDetail] = useState<TimeEntryDetailRow[] | null>(null);
  const [isLoadingDetail, startDetailTransition] = useTransition();

  function toggleDetail() {
    if (!showDetail && detail === null) {
      startDetailTransition(async () => {
        const result = await getProjectHoursDetailAction(node.id, filters);
        setDetail(result.entries);
      });
    }
    setShowDetail((s) => !s);
  }

  return (
    <div style={{ marginLeft: depth * 16 }}>
      <div className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-lg hover:bg-surface-container-low transition-colors">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {node.children.length > 0 ? (
            <button type="button" onClick={() => setExpanded((e) => !e)} className="shrink-0">
              <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                {expanded ? "expand_more" : "chevron_right"}
              </span>
            </button>
          ) : (
            <span className="w-[18px] shrink-0" />
          )}
          {depth === 0 ? (
            <span className="font-body-md text-body-md text-on-surface font-semibold truncate">{node.name}</span>
          ) : (
            <Link
              href={`/projekter/${node.id}/timer`}
              onClick={(e) => e.stopPropagation()}
              className="font-body-md text-body-md text-on-surface font-semibold truncate hover:text-primary hover:underline"
            >
              {node.name}
            </Link>
          )}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <p className="font-body-md text-body-md text-on-surface">{formatHours(node.rollup.totalMinutes)}t</p>
            {node.rollup.extraMinutes > 0 && (
              <p className="font-label-md text-label-md text-on-surface-variant">heraf {formatHours(node.rollup.extraMinutes)}t ekstra</p>
            )}
          </div>
          <BalanceBadge targetMinutes={node.targetMinutes} productionMinutes={node.rollup.productionMinutes} extraMinutes={node.rollup.extraMinutes} />
          <button type="button" onClick={toggleDetail} className="font-label-md text-label-md text-primary hover:underline shrink-0">
            {showDetail ? "Skjul detaljer" : "Detaljer"}
          </button>
        </div>
      </div>

      {showDetail && (
        <div className="ml-7 border-l border-surface-variant">
          {isLoadingDetail && detail === null ? (
            <p className="font-body-md text-body-md text-on-surface-variant px-4 py-3">Henter...</p>
          ) : (
            <DetailTable entries={detail ?? []} />
          )}
        </div>
      )}

      {node.children.length > 0 && expanded && (
        <div>
          {node.children.map((child) => (
            <TreeRow key={child.id} node={child} filters={filters} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

export function HoursTreeView({
  projectId,
  initialTree,
  carpenters,
  extraWorkCases,
}: {
  projectId: number;
  initialTree: HoursTreeNode;
  carpenters: Carpenter[];
  extraWorkCases: ExtraWorkCaseOption[];
}) {
  const [filters, setFilters] = useState<HoursFilter>({});
  const [tree, setTree] = useState<HoursTreeNode>(initialTree);
  const [isPending, startTransition] = useTransition();

  function applyFilters(next: HoursFilter) {
    setFilters(next);
    startTransition(async () => {
      const result = await getProjectHoursTreeAction(projectId, next);
      if (result.tree) setTree(result.tree);
    });
  }

  return (
    <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-5">
      <div className="flex items-center justify-between mb-3">
        <h4 className="font-label-md text-label-md text-on-surface-variant uppercase">Detaljeret visning</h4>
        <Link href="/projekter/sammenlign" className="font-label-md text-label-md text-primary hover:underline">
          Sammenlign med andre projekter
        </Link>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        <select
          className="rounded-lg border border-outline-variant bg-surface px-2.5 py-1.5 font-label-md text-label-md text-on-surface"
          value={filters.employeeId ?? ""}
          onChange={(e) => applyFilters({ ...filters, employeeId: e.target.value ? Number(e.target.value) : undefined })}
        >
          <option value="">Alle medarbejdere</option>
          {carpenters.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          className="rounded-lg border border-outline-variant bg-surface px-2.5 py-1.5 font-label-md text-label-md text-on-surface"
          value={filters.workType ?? "all"}
          onChange={(e) => {
            const value = e.target.value;
            const workType = value === "all" ? undefined : (value as HoursFilter["workType"]);
            applyFilters({ ...filters, workType, extraWorkCaseId: undefined });
          }}
        >
          <option value="all">Alt arbejde</option>
          <option value="production">Kun produktion</option>
          <option value="extra">Kun ekstraarbejde</option>
        </select>
        {extraWorkCases.length > 0 && (
          <select
            className="rounded-lg border border-outline-variant bg-surface px-2.5 py-1.5 font-label-md text-label-md text-on-surface"
            value={filters.extraWorkCaseId ?? ""}
            onChange={(e) => applyFilters({ ...filters, extraWorkCaseId: e.target.value ? Number(e.target.value) : undefined })}
          >
            <option value="">Alle ekstraopgaver</option>
            {extraWorkCases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        )}
        <input
          type="date"
          aria-label="Fra dato"
          className="rounded-lg border border-outline-variant bg-surface px-2.5 py-1.5 font-label-md text-label-md text-on-surface"
          value={filters.from ?? ""}
          onChange={(e) => applyFilters({ ...filters, from: e.target.value || undefined })}
        />
        <input
          type="date"
          aria-label="Til dato"
          className="rounded-lg border border-outline-variant bg-surface px-2.5 py-1.5 font-label-md text-label-md text-on-surface"
          value={filters.to ?? ""}
          onChange={(e) => applyFilters({ ...filters, to: e.target.value || undefined })}
        />
      </div>

      <div className={isPending ? "opacity-60 transition-opacity" : ""}>
        <TreeRow node={tree} filters={filters} depth={0} />
      </div>
    </div>
  );
}

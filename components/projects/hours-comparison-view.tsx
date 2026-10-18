"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { getHistoricalHoursComparisonAction } from "@/app/(owner)/projekter/sammenlign/actions";
import type { HistoricalComparisonRow, HoursFilter } from "@/lib/data/projects";

type NodeOption = { id: number; breadcrumb: string; depth: 0 | 1 | 2 };

function formatHours(minutes: number): string {
  return (minutes / 60).toFixed(1).replace(".", ",");
}

export function HoursComparisonView({ nodes, preselectedIds }: { nodes: NodeOption[]; preselectedIds: number[] }) {
  const [selected, setSelected] = useState<Set<number>>(new Set(preselectedIds));
  const [workType, setWorkType] = useState<HoursFilter["workType"]>(undefined);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState<HistoricalComparisonRow[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [isPending, startTransition] = useTransition();

  function toggle(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function runComparison() {
    setHasSearched(true);
    startTransition(async () => {
      const result = await getHistoricalHoursComparisonAction([...selected], {
        workType: workType === "all" ? undefined : workType,
        from: from || undefined,
        to: to || undefined,
      });
      setRows(result.rows);
    });
  }

  const sortedNodes = [...nodes].sort((a, b) => a.breadcrumb.localeCompare(b.breadcrumb, "da"));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-4 items-start">
      <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-5">
        <h4 className="font-label-md text-label-md text-on-surface-variant uppercase mb-3">Vælg projekter/blokke</h4>
        <div className="max-h-[420px] overflow-y-auto space-y-1">
          {sortedNodes.map((node) => (
            <label key={node.id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-surface-container-low cursor-pointer">
              <input type="checkbox" checked={selected.has(node.id)} onChange={() => toggle(node.id)} className="shrink-0" />
              <span className="font-body-md text-body-md text-on-surface truncate">{node.breadcrumb}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-5">
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <select
            className="rounded-lg border border-outline-variant bg-surface px-2.5 py-1.5 font-label-md text-label-md text-on-surface"
            value={workType ?? "all"}
            onChange={(e) => setWorkType(e.target.value === "all" ? undefined : (e.target.value as HoursFilter["workType"]))}
          >
            <option value="all">Alt arbejde</option>
            <option value="production">Kun produktion</option>
            <option value="extra">Kun ekstraarbejde</option>
          </select>
          <input
            type="date"
            aria-label="Fra dato"
            className="rounded-lg border border-outline-variant bg-surface px-2.5 py-1.5 font-label-md text-label-md text-on-surface"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
          <input
            type="date"
            aria-label="Til dato"
            className="rounded-lg border border-outline-variant bg-surface px-2.5 py-1.5 font-label-md text-label-md text-on-surface"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
          <Button onClick={runComparison} disabled={selected.size === 0 || isPending}>
            Sammenlign
          </Button>
        </div>

        {!hasSearched ? (
          <p className="font-body-md text-body-md text-on-surface-variant">Vælg mindst ét element til venstre, og tryk &quot;Sammenlign&quot;.</p>
        ) : rows.length === 0 ? (
          <p className="font-body-md text-body-md text-on-surface-variant">Ingen registrerede timer for de valgte elementer.</p>
        ) : (
          <div className="border border-surface-variant rounded-xl overflow-hidden divide-y divide-surface-variant">
            {rows.map((row) => (
              <div key={row.projectId} className="flex items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <p className="font-body-md text-body-md text-on-surface font-semibold truncate">{row.breadcrumb}</p>
                  {row.targetMinutes != null && (
                    <p className="font-label-md text-label-md text-on-surface-variant">Mål: {formatHours(row.targetMinutes)}t</p>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <p className="font-body-md text-body-md text-on-surface">{formatHours(row.totalMinutes)}t</p>
                  {row.extraMinutes > 0 && (
                    <p className="font-label-md text-label-md text-on-surface-variant">heraf {formatHours(row.extraMinutes)}t ekstra</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

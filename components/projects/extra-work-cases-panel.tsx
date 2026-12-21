"use client";

import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { ExtraWorkCaseDialog } from "./extra-work-case-dialog";
import { ExtraWorkCaseDetailDialog } from "./extra-work-case-detail-dialog";
import type { ExtraWorkLocationOptions } from "./extra-work-location-picker";
import { toggleExtraWorkCaseStatusAction } from "@/app/(owner)/projekter/actions";

export type ExtraWorkCaseRow = {
  id: number;
  projectId: number;
  projectName: string;
  title: string;
  description: string | null;
  status: "open" | "completed";
  totalMinutes: number;
  tagProjectIds: number[];
};

function formatHours(minutes: number): string {
  return `${(minutes / 60).toFixed(1).replace(".", ",")} timer`;
}

export function ExtraWorkCasesPanel({
  projectId,
  cases,
  locationOptions,
}: {
  projectId: number;
  cases: ExtraWorkCaseRow[];
  locationOptions: ExtraWorkLocationOptions;
}) {
  const [isPending, startTransition] = useTransition();
  const { showToast } = useToast();
  const [openCase, setOpenCase] = useState<ExtraWorkCaseRow | null>(null);

  function toggle(row: ExtraWorkCaseRow) {
    const nextStatus = row.status === "open" ? "completed" : "open";
    startTransition(async () => {
      const result = await toggleExtraWorkCaseStatusAction(row.id, projectId, nextStatus);
      if (result.error) showToast(result.error);
    });
  }

  const totalMinutes = cases.reduce((sum, c) => sum + c.totalMinutes, 0);

  return (
    <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-5">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h4 className="font-label-md text-label-md text-on-surface-variant uppercase">
            Ekstraopgaver {cases.length > 0 ? `(${cases.length})` : ""}
          </h4>
          {totalMinutes > 0 && (
            <p className="font-label-md text-label-md text-on-surface-variant">{formatHours(totalMinutes)} registreret i alt</p>
          )}
        </div>
        <ExtraWorkCaseDialog projectId={projectId} locationOptions={locationOptions} />
      </div>
      {cases.length === 0 ? (
        <div className="border border-dashed border-outline-variant rounded-lg p-6 text-center">
          <p className="font-body-md text-body-md text-on-surface-variant max-w-md mx-auto">
            Ingen ekstraopgaver endnu. Opret en, når der skal udføres arbejde uden for den almindelige produktionsplan.
          </p>
        </div>
      ) : (
        <div className="border border-surface-variant rounded-xl overflow-hidden divide-y divide-surface-variant">
          {cases.map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-3 p-4">
              <button
                type="button"
                onClick={() => setOpenCase(c)}
                className="min-w-0 text-left hover:opacity-80 transition-opacity"
              >
                <p className="font-body-md text-body-md text-on-surface font-semibold truncate underline decoration-dotted underline-offset-2">
                  {c.title}
                </p>
                {c.description && <p className="font-label-md text-label-md text-on-surface-variant truncate">{c.description}</p>}
                {c.projectId !== projectId && (
                  <p className="font-label-md text-label-md text-on-surface-variant">{c.projectName}</p>
                )}
              </button>
              <div className="flex items-center gap-2 shrink-0">
                {c.totalMinutes > 0 && (
                  <span className="font-label-md text-label-md text-on-surface-variant whitespace-nowrap">{formatHours(c.totalMinutes)}</span>
                )}
                <Badge variant={c.status === "open" ? "primary" : "neutral"}>{c.status === "open" ? "Åben" : "Afsluttet"}</Badge>
                <Button variant="secondary" disabled={isPending} onClick={() => toggle(c)}>
                  {c.status === "open" ? "Afslut" : "Genåbn"}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {openCase && (
        <ExtraWorkCaseDetailDialog
          caseRow={openCase}
          projectId={projectId}
          locationOptions={locationOptions}
          onClose={() => setOpenCase(null)}
        />
      )}
    </div>
  );
}

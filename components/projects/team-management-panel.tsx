"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { assignEmployeeAction, removeAssignmentAction, bulkAssignAction, replaceAssignmentAction } from "@/app/(owner)/projekter/actions";

export type ManagedAssignee = { id: number; name: string; removedAt: string | null };
export type CarpenterOption = { id: number; name: string };

export function TeamManagementPanel({
  projectId,
  assignees,
  allCarpenters,
}: {
  projectId: number;
  assignees: ManagedAssignee[];
  allCarpenters: CarpenterOption[];
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [addSelection, setAddSelection] = useState<Set<number>>(new Set());
  const [swapTarget, setSwapTarget] = useState<Record<number, number | undefined>>({});

  const current = assignees.filter((a) => a.removedAt == null);
  const removed = assignees.filter((a) => a.removedAt != null);
  const currentIds = new Set(current.map((a) => a.id));
  const assignableCarpenters = allCarpenters.filter((c) => !currentIds.has(c.id));

  function run(action: () => Promise<{ error?: string }>) {
    startTransition(async () => {
      const result = await action();
      if (result.error) {
        showToast(result.error);
      } else {
        router.refresh();
      }
    });
  }

  function toggleAddSelection(id: number) {
    setAddSelection((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-5 space-y-4">
      <h4 className="font-label-md text-label-md text-on-surface-variant uppercase">Team ({current.length})</h4>

      {current.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen tilknyttet.</p>
      ) : (
        <div className="space-y-1">
          {current.map((a) => (
            <div key={a.id} className="flex items-center justify-between gap-2 py-1.5 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                <Avatar name={a.name} size={28} />
                <span className="font-body-md text-body-md text-on-surface truncate">{a.name}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {assignableCarpenters.length > 0 && (
                  <>
                    <select
                      className="rounded-lg border border-outline-variant bg-surface px-2 py-1 font-label-md text-label-md text-on-surface"
                      value={swapTarget[a.id] ?? ""}
                      onChange={(e) =>
                        setSwapTarget((prev) => ({ ...prev, [a.id]: e.target.value ? Number(e.target.value) : undefined }))
                      }
                    >
                      <option value="">Udskift med...</option>
                      {assignableCarpenters.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    {swapTarget[a.id] != null && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => run(() => replaceAssignmentAction(projectId, a.id, swapTarget[a.id]!))}
                        className="font-label-md text-label-md text-primary hover:underline shrink-0"
                      >
                        Udskift
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => run(() => removeAssignmentAction(projectId, a.id))}
                  className="font-label-md text-label-md text-error hover:underline shrink-0"
                >
                  Fjern
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {assignableCarpenters.length > 0 && (
        <div className="pt-3 border-t border-surface-variant">
          <h5 className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Tilføj medarbejdere</h5>
          <div className="flex flex-wrap gap-2 mb-2">
            {assignableCarpenters.map((c) => (
              <label
                key={c.id}
                className="flex items-center gap-1.5 bg-surface-container-low rounded-full pl-1 pr-2.5 py-1 cursor-pointer"
              >
                <input type="checkbox" checked={addSelection.has(c.id)} onChange={() => toggleAddSelection(c.id)} />
                <span className="font-label-md text-label-md text-on-surface">{c.name}</span>
              </label>
            ))}
          </div>
          <Button
            variant="secondary"
            disabled={addSelection.size === 0 || isPending}
            onClick={() =>
              run(async () => {
                const result = await bulkAssignAction(projectId, [...addSelection]);
                if (!result.error) setAddSelection(new Set());
                return result;
              })
            }
          >
            Tilføj valgte
          </Button>
        </div>
      )}

      {removed.length > 0 && (
        <div className="pt-3 border-t border-surface-variant">
          <h5 className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Tidligere tilknyttet</h5>
          <div className="space-y-1">
            {removed.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-2 py-1">
                <div className="flex items-center gap-2 min-w-0">
                  <Avatar name={a.name} size={24} />
                  <span className="font-body-md text-body-md text-on-surface-variant truncate">{a.name}</span>
                </div>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => run(() => assignEmployeeAction(projectId, a.id))}
                  className="font-label-md text-label-md text-primary hover:underline shrink-0"
                >
                  Tilføj igen
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

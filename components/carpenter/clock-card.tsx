"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { clockInAction, startBreakAction, endBreakAction, clockOutAction } from "@/app/(carpenter)/hjem/actions";

type Status = "working" | "on_break" | "not_started" | "finished" | "absent";

interface Project {
  id: number;
  name: string;
}

interface OpenEntry {
  id: number;
  type: "work" | "break";
  projectId: number;
  projectName: string;
}

function formatHours(minutes: number): string {
  return (minutes / 60).toFixed(1).replace(".", ",");
}

export function ClockCard({
  status,
  openEntry,
  scheduledProjects,
  myProjects,
  totalWorkMinutesToday,
}: {
  status: Status;
  openEntry: OpenEntry | null;
  scheduledProjects: Project[];
  myProjects: Project[];
  totalWorkMinutesToday: number;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const projectChoices = scheduledProjects.length > 0 ? scheduledProjects : myProjects;
  const [selectedProjectId, setSelectedProjectId] = useState(projectChoices[0]?.id ?? 0);

  function run(action: () => Promise<void>) {
    startTransition(async () => {
      try {
        await action();
        router.refresh();
      } catch {
        showToast("Handlingen mislykkedes", "error");
      }
    });
  }

  const notStarted = status === "not_started" || status === "absent";

  return (
    <div className="bg-surface-container-lowest rounded-xl border border-surface-variant p-6 space-y-4">
      {notStarted &&
        (projectChoices.length === 0 ? (
          <p className="font-body-md text-body-md text-on-surface-variant">
            Du er ikke tilknyttet noget projekt endnu.
          </p>
        ) : (
          <>
            <div>
              <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Projekt</label>
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(Number(e.target.value))}
                className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md"
              >
                {projectChoices.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <Button
              type="button"
              className="w-full"
              disabled={isPending}
              onClick={() => run(() => clockInAction(selectedProjectId))}
            >
              Start arbejde
            </Button>
          </>
        ))}

      {status === "working" && openEntry && (
        <>
          <p className="font-body-md text-body-md text-on-surface-variant">Arbejder på {openEntry.projectName}</p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              disabled={isPending}
              onClick={() => run(startBreakAction)}
            >
              Hold pause
            </Button>
            <Button
              type="button"
              variant="danger"
              className="flex-1"
              disabled={isPending}
              onClick={() => run(clockOutAction)}
            >
              Afslut arbejdsdag
            </Button>
          </div>
        </>
      )}

      {status === "on_break" && openEntry && (
        <>
          <p className="font-body-md text-body-md text-on-surface-variant">Pause fra {openEntry.projectName}</p>
          <div className="flex gap-2">
            <Button type="button" className="flex-1" disabled={isPending} onClick={() => run(endBreakAction)}>
              Genoptag arbejde
            </Button>
            <Button
              type="button"
              variant="danger"
              className="flex-1"
              disabled={isPending}
              onClick={() => run(clockOutAction)}
            >
              Afslut arbejdsdag
            </Button>
          </div>
        </>
      )}

      {status === "finished" && (
        <p className="font-body-md text-body-md text-on-surface">Arbejdsdagen er afsluttet.</p>
      )}

      <div className="pt-4 border-t border-surface-variant">
        <p className="font-label-md text-label-md text-on-surface-variant uppercase mb-1">Timer i dag</p>
        <p className="font-headline-md text-headline-md text-on-surface">{formatHours(totalWorkMinutesToday)} timer</p>
      </div>
    </div>
  );
}

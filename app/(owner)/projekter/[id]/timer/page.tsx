import Link from "next/link";
import { requireOwnerSession } from "@/lib/data/session";
import { getProjectHours } from "@/lib/data/time-entries";
import { getProjectPhaseSummaries, getProjectHoursTree } from "@/lib/data/projects";
import { listExtraWorkCasesForProject } from "@/lib/data/extra-work";
import { listCarpenters } from "@/lib/data/users";
import { getMondayOf, addWeeks, formatWeekLabel } from "@/lib/calendar-week";
import { Avatar } from "@/components/ui/avatar";
import { StatCard } from "@/components/projects/stat-card";
import { HoursTreeView } from "@/components/projects/hours-tree-view";

function formatMinutes(minutes: number): string {
  const hours = minutes / 60;
  return `${hours.toFixed(1).replace(".", ",")} timer`;
}

export default async function ProjectHoursPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ week?: string }>;
}) {
  const { id } = await params;
  const { week } = await searchParams;
  const projectId = Number(id);
  const session = await requireOwnerSession();

  const weekStart = week ?? getMondayOf(new Date());
  const [{ entries, totalMinutes, categories }, hoursTree, carpenters, extraWorkCases, phases] = await Promise.all([
    getProjectHours(session, projectId, weekStart),
    getProjectHoursTree(session, projectId),
    listCarpenters(session),
    listExtraWorkCasesForProject(session, projectId),
    // A Blok is a leaf with no children of its own, so this naturally
    // resolves to [] for one - no need to check depth first.
    getProjectPhaseSummaries(session, projectId),
  ]);

  const sorted = [...entries].sort((a, b) => b.totalMinutes - a.totalMinutes);
  const topContributor = sorted[0];
  const avgMinutes = entries.length > 0 ? totalMinutes / entries.length : 0;
  const sortedCategories = [...categories].sort((a, b) => b.totalMinutes - a.totalMinutes);

  return (
    <div className="space-y-gutter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h3 className="font-title-lg text-title-lg text-on-surface">{formatWeekLabel(weekStart)}</h3>
        <div className="flex gap-2">
          <Link
            href={`/projekter/${projectId}/timer?week=${addWeeks(weekStart, -1)}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            Forrige
          </Link>
          <Link
            href={`/projekter/${projectId}/timer?week=${addWeeks(weekStart, 1)}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            Næste
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon="schedule" label="Timer denne uge" value={formatMinutes(totalMinutes)} />
        <StatCard icon="group" label="Bidragydere" value={entries.length} />
        <StatCard icon="bar_chart" label="Gennemsnit/person" value={formatMinutes(avgMinutes)} />
        <StatCard
          icon="military_tech"
          label="Højeste bidrag"
          value={topContributor ? formatMinutes(topContributor.totalMinutes) : "–"}
          sublabel={topContributor?.userName}
        />
      </div>

      {sortedCategories.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-xl border border-surface-variant p-8 text-center">
          <p className="font-body-md text-body-md text-on-surface-variant">Ingen registrerede timer denne uge.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {sortedCategories.map((category) => {
            const categoryEntries = [...category.entries].sort((a, b) => b.totalMinutes - a.totalMinutes);
            const maxMinutes = categoryEntries[0]?.totalMinutes ?? 0;
            return (
              <div key={category.key}>
                <h4 className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">
                  {category.label} · {formatMinutes(category.totalMinutes)}
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {categoryEntries.map((entry) => {
                    const pct = maxMinutes > 0 ? Math.round((entry.totalMinutes / maxMinutes) * 100) : 0;
                    return (
                      <div key={entry.userId} className="bg-surface-container-lowest rounded-xl border border-surface-variant p-4">
                        <div className="flex items-center gap-3 mb-3">
                          <Avatar name={entry.userName} size={36} />
                          <div className="min-w-0 flex-1">
                            <p className="font-body-md text-body-md text-on-surface font-semibold truncate">{entry.userName}</p>
                            <p className="font-label-md text-label-md text-on-surface-variant">{formatMinutes(entry.totalMinutes)}</p>
                          </div>
                        </div>
                        <div className="w-full bg-surface-container h-1.5 rounded-full overflow-hidden">
                          <div className="bg-primary h-full rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {phases.length > 0 && (
        <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-5">
          <h4 className="font-label-md text-label-md text-on-surface-variant uppercase mb-3">Blokke</h4>
          <p className="font-body-md text-body-md text-on-surface-variant mb-3">
            Timer registreret på blokke under dette projekt vises på deres egne Timer-faner.
          </p>
          <div className="border border-surface-variant rounded-xl overflow-hidden divide-y divide-surface-variant">
            {phases.map((phase) => (
              <Link
                key={phase.id}
                href={`/projekter/${phase.id}/timer`}
                className="flex items-center justify-between gap-3 p-3 hover:bg-surface-container transition-colors"
              >
                <span className="font-body-md text-body-md text-on-surface">{phase.name}</span>
                <span className="material-symbols-outlined text-[16px] text-on-surface-variant">chevron_right</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <HoursTreeView
        projectId={projectId}
        initialTree={hoursTree}
        carpenters={carpenters}
        extraWorkCases={extraWorkCases}
      />
    </div>
  );
}

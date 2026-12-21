import Link from "next/link";
import { requireOwnerSession } from "@/lib/data/session";
import {
  getProjectDetail,
  getProjectAssignees,
  listProjectAssigneesForManagement,
  getProjectDepth,
  getProjectTimeTargetSplit,
  getProjectPhaseSummaries,
  getProjectActivity,
  type ProjectActivityItem,
} from "@/lib/data/projects";
import { listTasks } from "@/lib/data/tasks";
import { getTodayTeamStatus } from "@/lib/data/time-entries";
import {
  listExtraWorkCasesForProject,
  getExtraWorkCaseHoursTotals,
  getExtraWorkCaseTagsByCaseIds,
  getExtraWorkLocationOptions,
} from "@/lib/data/extra-work";
import { listCarpenters } from "@/lib/data/users";
import { getBonusRatePerHour } from "@/lib/data/settings";
import { getCopenhagenWeekdayForecast } from "@/lib/weather";
import { copenhagenDateString, formatRelativeCopenhagen } from "@/lib/time";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { NewProjectDialog } from "@/components/projects/new-project-dialog";
import { StatCard } from "@/components/projects/stat-card";
import { ExtraWorkCasesPanel } from "@/components/projects/extra-work-cases-panel";
import { TeamManagementPanel } from "@/components/projects/team-management-panel";
import { computeTimeBalance } from "@/lib/time-balance";
import { TimeTargetCard } from "@/components/projects/time-target-card";
import { SetTargetDialog } from "@/components/projects/set-target-dialog";

const STATUS_LABELS: Record<string, string> = {
  planned: "Planlagt",
  active: "I gang",
  completed: "Afsluttet",
};

const SHORT_DATE = new Intl.DateTimeFormat("da-DK", { day: "numeric", month: "short" });

function formatShortDate(dateStr: string): string {
  return SHORT_DATE.format(new Date(dateStr + "T00:00:00Z")).replace(".", "");
}

function daysBetween(fromStr: string, toStr: string): number {
  return Math.round((new Date(toStr + "T00:00:00Z").getTime() - new Date(fromStr + "T00:00:00Z").getTime()) / 86400000);
}

function describeActivity(item: ProjectActivityItem): string {
  if (item.kind === "created") return "Projektet blev oprettet";
  if (item.kind === "photo") return `${item.actorName} uploadede et billede`;
  if (item.kind === "document") return `${item.actorName} uploadede "${item.filename}"`;
  return `${item.actorName} tilføjede en note`;
}

function activityIcon(kind: ProjectActivityItem["kind"]): string {
  if (kind === "photo") return "photo_camera";
  if (kind === "document") return "description";
  if (kind === "note") return "sticky_note_2";
  return "flag";
}

function formatHours(minutes: number): string {
  return (minutes / 60).toFixed(1).replace(".", ",");
}

export default async function ProjectOverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  const session = await requireOwnerSession();

  const [
    project,
    assignees,
    managedAssignees,
    carpenters,
    tasks,
    teamStatus,
    activity,
    forecast,
    depth,
    extraWorkCases,
    ownHours,
    bonusRatePerHour,
    phases,
    locationOptions,
  ] = await Promise.all([
    getProjectDetail(session, projectId),
    getProjectAssignees(session, projectId),
    listProjectAssigneesForManagement(session, projectId),
    listCarpenters(session),
    listTasks(session, projectId),
    getTodayTeamStatus(session),
    getProjectActivity(session, projectId),
    getCopenhagenWeekdayForecast(),
    getProjectDepth(session, projectId),
    listExtraWorkCasesForProject(session, projectId),
    getProjectTimeTargetSplit(session, projectId),
    getBonusRatePerHour(session),
    // Runs alongside everything else rather than after it - a Blok (depth 2)
    // is a leaf with no children of its own, so this naturally resolves to
    // [] for one without needing to wait on `depth` first.
    getProjectPhaseSummaries(session, projectId),
    getExtraWorkLocationOptions(session, projectId),
  ]);
  const [extraWorkCaseHours, extraWorkCaseTags] = await Promise.all([
    getExtraWorkCaseHoursTotals(
      session,
      extraWorkCases.map((c) => c.id)
    ),
    getExtraWorkCaseTagsByCaseIds(
      session,
      extraWorkCases.map((c) => c.id)
    ),
  ]);
  const extraWorkCasesWithHours = extraWorkCases.map((c) => ({
    ...c,
    totalMinutes: extraWorkCaseHours.get(c.id) ?? 0,
    tagProjectIds: extraWorkCaseTags.get(c.id) ?? [],
  }));
  const phaseLabel = "blok";
  const phaseSectionLabel = "Blokke";

  const completedCount = tasks.filter((t) => t.status === "completed").length;
  const progress = tasks.length === 0 ? 0 : Math.round((completedCount / tasks.length) * 100);
  const todayTeam = teamStatus.filter((t) => t.currentProjectId === project.id);
  const today = copenhagenDateString(new Date());
  const todayForecast = forecast[0] ?? null;

  let daysLeftValue: string | number = "–";
  let daysLeftSub = "Ingen slutdato sat";
  let daysLeftTone: "default" | "error" = "default";
  if (project.endDate) {
    const diff = daysBetween(today, project.endDate);
    if (project.status === "completed") {
      daysLeftValue = "0";
      daysLeftSub = "Afsluttet";
    } else if (diff < 0) {
      daysLeftValue = Math.abs(diff);
      daysLeftSub = `${Math.abs(diff)} dage forsinket`;
      daysLeftTone = "error";
    } else {
      daysLeftValue = diff;
      daysLeftSub = `Afsluttes ${formatShortDate(project.endDate)}`;
    }
  }

  return (
    <div className="space-y-section-gap">
      {project.description && <p className="font-body-md text-body-md text-on-surface">{project.description}</p>}

      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <TimeTargetCard
            projectName={project.name}
            targetMinutes={ownHours.targetMinutes}
            productionMinutes={ownHours.productionMinutes}
            extraMinutes={ownHours.extraMinutes}
            bonusRatePerHour={bonusRatePerHour}
          />
        </div>
        <SetTargetDialog projectId={project.id} targetMinutes={ownHours.targetMinutes} />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <StatCard
          icon="schedule"
          label="Timer i alt"
          value={`${formatHours(ownHours.totalMinutes)}t`}
          sublabel={ownHours.extraMinutes > 0 ? `heraf ${formatHours(ownHours.extraMinutes)}t ekstraarbejde` : undefined}
        />
        <StatCard icon="event" label="Dage tilbage" value={daysLeftValue} sublabel={daysLeftSub} tone={daysLeftTone} />
        <StatCard icon="trending_up" label="Fremgang" value={`${progress}%`} sublabel={`${completedCount} af ${tasks.length} opgaver`} />
        <StatCard
          icon="group"
          label="Team"
          value={assignees.length}
          sublabel={assignees.length > 0 ? assignees.map((a) => a.name.split(" ")[0]).join(", ") : "Ingen tilknyttet"}
        />
        {todayForecast ? (
          <StatCard
            icon="partly_cloudy_day"
            label="Vejr i dag"
            value={`${todayForecast.tempMax}°`}
            sublabel={`${todayForecast.label} · København`}
          />
        ) : (
          <StatCard icon="partly_cloudy_day" label="Vejr i dag" value="–" sublabel="Ikke tilgængelig" />
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-4 items-start">
        <div className="flex flex-col gap-4">
          <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-5">
            <h4 className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Periode</h4>
            <p className="font-body-md text-body-md text-on-surface">
              {project.startDate ?? "–"} til {project.endDate ?? "–"}
            </p>
          </div>

          <TeamManagementPanel
            projectId={project.id}
            assignees={managedAssignees.map((a) => ({ id: a.id, name: a.name, removedAt: a.removedAt ? a.removedAt.toISOString() : null }))}
            allCarpenters={carpenters.map((c) => ({ id: c.id, name: c.name }))}
          />

          {todayTeam.length > 0 && (
            <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-5">
              <h4 className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Dagens team</h4>
              <p className="font-body-md text-body-md text-on-surface">{todayTeam.map((t) => t.user.name).join(", ")}</p>
            </div>
          )}

          {depth < 2 && (
            <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-label-md text-label-md text-on-surface-variant uppercase">
                  {phaseSectionLabel} {phases.length > 0 ? `(${phases.length})` : ""}
                </h4>
                <NewProjectDialog parentProjectId={project.id} label={phaseLabel} />
              </div>
              {phases.length === 0 ? (
                <div className="border border-dashed border-outline-variant rounded-lg p-6 text-center">
                  <p className="font-body-md text-body-md text-on-surface-variant max-w-md mx-auto">
                    Dette projekt har endnu ingen blokke. Tilføj en blok, hvis arbejdet er opdelt i flere huse/blokke under dette
                    projekt.
                  </p>
                </div>
              ) : (
                <div className="border border-surface-variant rounded-xl overflow-hidden divide-y divide-surface-variant">
                  {phases.map((phase) => (
                    <Link
                      key={phase.id}
                      href={`/projekter/${phase.id}`}
                      className="flex items-center justify-between gap-3 p-4 hover:bg-surface-container transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="font-body-md text-body-md text-on-surface font-semibold truncate">{phase.name}</p>
                        <p className="font-label-md text-label-md text-on-surface-variant truncate">{phase.address}</p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <p className="font-body-md text-body-md text-on-surface">{formatHours(phase.totalMinutes)}t</p>
                          {phase.extraMinutes > 0 && (
                            <p className="font-label-md text-label-md text-on-surface-variant">
                              heraf {formatHours(phase.extraMinutes)}t ekstra
                            </p>
                          )}
                        </div>
                        {phase.targetMinutes != null &&
                          (() => {
                            const balance = computeTimeBalance(phase.targetMinutes, phase.productionMinutes, phase.extraMinutes);
                            const variant = balance.timeBalanceMinutes > 0 ? "success" : balance.timeBalanceMinutes === 0 ? "neutral" : "error";
                            const label =
                              balance.timeBalanceMinutes > 0
                                ? `+${formatHours(balance.timeBalanceMinutes)}t`
                                : balance.timeBalanceMinutes === 0
                                  ? "På mål"
                                  : `-${formatHours(balance.hoursOverTargetMinutes)}t`;
                            return <Badge variant={variant}>{label}</Badge>;
                          })()}
                        <Badge variant={phase.status === "active" ? "primary" : "neutral"}>{STATUS_LABELS[phase.status]}</Badge>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          <ExtraWorkCasesPanel projectId={project.id} cases={extraWorkCasesWithHours} locationOptions={locationOptions} />
        </div>

        <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-5">
          <p className="font-label-md text-[11px] font-bold text-on-surface uppercase mb-3.5 flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[16px]">history</span>Seneste aktivitet
          </p>
          <div className="flex flex-col gap-3">
            {activity.map((item, i) => (
              <div key={i} className="flex gap-2.5">
                <span className="material-symbols-outlined text-[16px] text-on-surface-variant mt-0.5 shrink-0">
                  {activityIcon(item.kind)}
                </span>
                <div className="min-w-0">
                  <p className="font-body-md text-body-md text-on-surface leading-snug">{describeActivity(item)}</p>
                  <p className="font-label-md text-label-md text-on-surface-variant">{formatRelativeCopenhagen(item.createdAt)}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 pt-4 border-t border-surface-variant">
            <p className="font-label-md text-[11px] font-bold text-on-surface uppercase mb-2.5">Hurtige handlinger</p>
            <div className="flex flex-col gap-1.5">
              <Link
                href={`/projekter/${projectId}/opgaver`}
                className="font-body-md text-body-md text-on-surface-variant hover:text-primary hover:bg-surface-container-low px-2.5 py-2 rounded-lg border border-surface-variant flex items-center gap-2 transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">task_alt</span> Opret opgave
              </Link>
              <Link
                href={`/projekter/${projectId}/kvalitetssikring`}
                className="font-body-md text-body-md text-on-surface-variant hover:text-primary hover:bg-surface-container-low px-2.5 py-2 rounded-lg border border-surface-variant flex items-center gap-2 transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">photo_camera</span> Upload billede
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

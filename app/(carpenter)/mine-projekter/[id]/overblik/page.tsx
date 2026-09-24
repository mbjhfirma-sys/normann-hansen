import Link from "next/link";
import { requireSession } from "@/lib/data/session";
import {
  getProjectDetail,
  getProjectAssignees,
  getProjectDepth,
  getProjectTimeTargetSplit,
  getProjectPhases,
  getProjectActivity,
  type ProjectActivityItem,
} from "@/lib/data/projects";
import { listTasks } from "@/lib/data/tasks";
import { getBonusRatePerHour } from "@/lib/data/settings";
import { getCopenhagenWeekdayForecast } from "@/lib/weather";
import { copenhagenDateString, formatRelativeCopenhagen } from "@/lib/time";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { StatCard } from "@/components/projects/stat-card";
import { TimeTargetCard } from "@/components/projects/time-target-card";
import { LiveRefresh } from "@/components/dashboard/live-refresh";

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

export default async function CarpenterProjectOverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  const session = await requireSession();

  const [project, assignees, tasks, activity, forecast, ownHours, depth, bonusRatePerHour] = await Promise.all([
    getProjectDetail(session, projectId),
    getProjectAssignees(session, projectId),
    listTasks(session, projectId),
    getProjectActivity(session, projectId),
    getCopenhagenWeekdayForecast(),
    getProjectTimeTargetSplit(session, projectId),
    getProjectDepth(session, projectId),
    getBonusRatePerHour(session),
  ]);
  // A Blok (depth 2) is a leaf - matches the owner's equivalent page. Was
  // previously gated on parentProjectId == null, which only ever fetched
  // children for a top-level Project and silently hid an Etape's own
  // Blokke list even when the carpenter could otherwise view the Etape.
  const phases = depth < 2 ? await getProjectPhases(session, projectId) : [];

  const completedCount = tasks.filter((t) => t.status === "completed").length;
  const progress = tasks.length === 0 ? 0 : Math.round((completedCount / tasks.length) * 100);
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
      <LiveRefresh />
      {project.description && <p className="font-body-md text-body-md text-on-surface">{project.description}</p>}

      <TimeTargetCard
        projectName={project.name}
        targetMinutes={ownHours.targetMinutes}
        productionMinutes={ownHours.productionMinutes}
        extraMinutes={ownHours.extraMinutes}
        bonusRatePerHour={bonusRatePerHour}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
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
          <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-5 grid grid-cols-1 md:grid-cols-2 gap-gutter">
            <div>
              <h4 className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Periode</h4>
              <p className="font-body-md text-body-md text-on-surface">
                {project.startDate ?? "–"} til {project.endDate ?? "–"}
              </p>
            </div>
            <div>
              <h4 className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Tilknyttede medarbejdere</h4>
              {assignees.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {assignees.map((a) => (
                    <span key={a.id} className="inline-flex items-center gap-1.5 bg-surface-container-low rounded-full pl-1 pr-2.5 py-1">
                      <Avatar name={a.name} size={20} />
                      <span className="font-label-md text-label-md text-on-surface font-medium">{a.name}</span>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="font-body-md text-body-md text-on-surface-variant">Ingen tilknyttet</p>
              )}
            </div>
          </div>

          {phases.length > 0 && (
            <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-5">
              <h4 className="font-label-md text-label-md text-on-surface-variant uppercase mb-3">
                {depth === 0 ? "Faser" : "Blokke"} ({phases.length})
              </h4>
              <div className="border border-surface-variant rounded-xl overflow-hidden divide-y divide-surface-variant">
                {phases.map((phase) => (
                  <Link
                    key={phase.id}
                    href={`/mine-projekter/${phase.id}`}
                    className="flex items-center justify-between p-4 hover:bg-surface-container transition-colors"
                  >
                    <div>
                      <p className="font-body-md text-body-md text-on-surface font-semibold">{phase.name}</p>
                      <p className="font-label-md text-label-md text-on-surface-variant">{phase.address}</p>
                    </div>
                    <Badge variant={phase.status === "active" ? "primary" : "neutral"}>{STATUS_LABELS[phase.status]}</Badge>
                  </Link>
                ))}
              </div>
            </div>
          )}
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
                href={`/mine-projekter/${projectId}/kvalitetssikring`}
                className="font-body-md text-body-md text-on-surface-variant hover:text-primary hover:bg-surface-container-low px-2.5 py-2 rounded-lg border border-surface-variant flex items-center gap-2 transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">photo_camera</span> Upload billede
              </Link>
              <Link
                href={`/mine-projekter/${projectId}/noter`}
                className="font-body-md text-body-md text-on-surface-variant hover:text-primary hover:bg-surface-container-low px-2.5 py-2 rounded-lg border border-surface-variant flex items-center gap-2 transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">edit_note</span> Skriv note
              </Link>
              <Link
                href={`/mine-projekter/${projectId}/materialer`}
                className="font-body-md text-body-md text-on-surface-variant hover:text-primary hover:bg-surface-container-low px-2.5 py-2 rounded-lg border border-surface-variant flex items-center gap-2 transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">inventory_2</span> Anmod om materiale
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

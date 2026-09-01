import { requireOwnerSession } from "@/lib/data/session";
import { listProjects } from "@/lib/data/projects";
import { getTodayTeamStatus, getTodayTotalMinutes, getMissingRegistrations } from "@/lib/data/time-entries";
import { getWeekSchedule } from "@/lib/data/schedule";
import { SummaryCards } from "@/components/dashboard/summary-cards";
import { TeamStatusList } from "@/components/dashboard/team-status-list";
import { TodayProjects } from "@/components/dashboard/today-projects";
import { NeedsAttention } from "@/components/dashboard/needs-attention";
import { copenhagenDateString } from "@/lib/time";

function todayISO(): string {
  return copenhagenDateString(new Date());
}

function tomorrowISO(): string {
  const d = new Date(todayISO() + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export default async function DashboardPage() {
  const session = await requireOwnerSession();
  const today = todayISO();

  const [teamStatus, allProjects, totalMinutesToday, missingRegistrations, weekSchedule] = await Promise.all([
    getTodayTeamStatus(session),
    listProjects(session),
    getTodayTotalMinutes(session),
    getMissingRegistrations(session),
    getWeekSchedule(session, today),
  ]);

  const activeProjectsCount = allProjects.filter((p) => p.status === "active").length;
  const onShiftCount = teamStatus.filter((t) => t.status === "working" || t.status === "on_break").length;

  const todayEntries = weekSchedule.filter((e) => e.date === today);
  const projectsById = new Map(allProjects.map((p) => [p.id, p]));
  const todayProjectsMap = new Map<
    number,
    { id: number; name: string; address: string; employees: string[]; startTime: string; endTime: string }
  >();
  for (const entry of todayEntries) {
    const existing = todayProjectsMap.get(entry.projectId);
    if (existing) {
      existing.employees.push(entry.userName);
    } else {
      todayProjectsMap.set(entry.projectId, {
        id: entry.projectId,
        name: entry.projectName,
        address: projectsById.get(entry.projectId)?.address ?? "",
        employees: [entry.userName],
        startTime: entry.startTime,
        endTime: entry.endTime,
      });
    }
  }

  const tomorrow = tomorrowISO();
  const startingTomorrow = allProjects.filter((p) => p.startDate === tomorrow);

  const attentionItems = [
    ...missingRegistrations.map((m) => `${m.userName} mangler at registrere timer fra i går.`),
    ...startingTomorrow.map((p) => `Projekt ${p.name} starter i morgen.`),
  ];

  return (
    <div className="space-y-section-gap">
      <div>
        <h2 className="font-headline-lg text-headline-lg text-on-surface">Godmorgen, {session.user.name}</h2>
        <p className="font-body-lg text-body-lg text-on-surface-variant mt-1">Her er overblikket over din arbejdsdag.</p>
      </div>
      <SummaryCards
        onShiftCount={onShiftCount}
        totalCarpenters={teamStatus.length}
        activeProjectsCount={activeProjectsCount}
        totalMinutesToday={totalMinutesToday}
        missingRegistrationsCount={missingRegistrations.length}
      />
      <TeamStatusList members={teamStatus} />
      <TodayProjects projects={[...todayProjectsMap.values()]} />
      <NeedsAttention items={attentionItems} />
    </div>
  );
}

import { requireOwnerSession } from "@/lib/data/session";
import { listProjects } from "@/lib/data/projects";
import { getTodayTeamStatus, getTodayTotalMinutes, getMissingRegistrations } from "@/lib/data/time-entries";
import { getWeekSchedule } from "@/lib/data/schedule";
import { SummaryCards } from "@/components/dashboard/summary-cards";
import { TeamStatusList } from "@/components/dashboard/team-status-list";
import { TodayProjects } from "@/components/dashboard/today-projects";
import { NeedsAttention, type AttentionItem } from "@/components/dashboard/needs-attention";
import { copenhagenDateString, formatCopenhagenDayLabel } from "@/lib/time";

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
  const avatarByUserId = new Map(teamStatus.map((t) => [t.user.id, t.user.avatarUrl]));

  // No new lib/data query: derive each carpenter's scheduled start time for
  // today from the same weekSchedule/todayEntries data already fetched above.
  const scheduledStartByUserId = new Map<number, string>();
  for (const entry of todayEntries) {
    if (!scheduledStartByUserId.has(entry.userId)) {
      scheduledStartByUserId.set(entry.userId, entry.startTime);
    }
  }

  const todayProjectsMap = new Map<
    number,
    {
      id: number;
      name: string;
      address: string;
      status: string;
      employees: { id: number; name: string; avatarUrl: string | null }[];
      startTime: string;
      endTime: string;
    }
  >();
  for (const entry of todayEntries) {
    const existing = todayProjectsMap.get(entry.projectId);
    const employee = { id: entry.userId, name: entry.userName, avatarUrl: avatarByUserId.get(entry.userId) ?? null };
    if (existing) {
      existing.employees.push(employee);
    } else {
      todayProjectsMap.set(entry.projectId, {
        id: entry.projectId,
        name: entry.projectName,
        address: projectsById.get(entry.projectId)?.address ?? "",
        status: projectsById.get(entry.projectId)?.status ?? "planned",
        employees: [employee],
        startTime: entry.startTime,
        endTime: entry.endTime,
      });
    }
  }

  const tomorrow = tomorrowISO();
  const startingTomorrow = allProjects.filter((p) => p.startDate === tomorrow);

  const attentionItems: AttentionItem[] = [
    ...missingRegistrations.map((m) => ({
      kind: "missing_registration" as const,
      message: `${m.userName} mangler at registrere timer fra i går.`,
    })),
    ...startingTomorrow.map((p) => ({
      kind: "project_starting" as const,
      message: `Projekt ${p.name} starter i morgen.`,
    })),
  ];

  const teamStatusWithSchedule = teamStatus.map((member) => ({
    ...member,
    scheduledStart: scheduledStartByUserId.get(member.user.id) ?? null,
  }));

  return (
    <div className="space-y-section-gap">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="font-headline-lg text-headline-lg text-on-surface">Godmorgen, {session.user.name}</h2>
          <p className="font-body-lg text-body-lg text-on-surface-variant mt-1">Her er overblikket over din arbejdsdag.</p>
        </div>
        <div className="text-right">
          <p className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Dato</p>
          <p className="font-title-lg text-title-lg text-on-surface">{formatCopenhagenDayLabel(new Date())}</p>
        </div>
      </header>
      <SummaryCards
        onShiftCount={onShiftCount}
        totalCarpenters={teamStatus.length}
        activeProjectsCount={activeProjectsCount}
        totalMinutesToday={totalMinutesToday}
        missingRegistrationsCount={missingRegistrations.length}
      />
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-gutter">
        <div className="xl:col-span-2 flex flex-col gap-gutter">
          <TeamStatusList members={teamStatusWithSchedule} />
          <TodayProjects projects={[...todayProjectsMap.values()]} />
        </div>
        <div className="xl:col-span-1">
          <NeedsAttention items={attentionItems} />
        </div>
      </div>
    </div>
  );
}

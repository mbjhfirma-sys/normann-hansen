import { requireSession } from "@/lib/data/session";
import { getMyStatus } from "@/lib/data/time-entries";
import { listMyProjects, getProjectAssignees } from "@/lib/data/projects";
import { getMyWeekSchedule } from "@/lib/data/schedule";
import { listTasks } from "@/lib/data/tasks";
import { getMondayOf } from "@/lib/calendar-week";
import { copenhagenDateString, formatCopenhagenDayLabel } from "@/lib/time";
import { resolveActiveProjectId } from "@/lib/carpenter-home";
import { StatusCard } from "@/components/carpenter/status-card";
import { TodayWorkCard } from "@/components/carpenter/today-work-card";
import { TodaysTasks } from "@/components/carpenter/todays-tasks";
import { QuickActions } from "@/components/carpenter/quick-actions";

export default async function CarpenterHomePage() {
  const session = await requireSession();
  const today = copenhagenDateString(new Date());
  const weekStart = getMondayOf(new Date());

  const [status, myProjects, weekSchedule] = await Promise.all([
    getMyStatus(session),
    listMyProjects(session),
    getMyWeekSchedule(session, weekStart),
  ]);

  const todaySchedule = weekSchedule
    .filter((entry) => entry.date === today)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  // "Dagens Arbejde" picks the project the carpenter is actually clocked
  // into if there is one, otherwise the earliest-starting project scheduled
  // for today (only genuinely ambiguous when neither applies, in which case
  // there's nothing to show and the card is omitted below).
  const activeProjectId = resolveActiveProjectId(status.openEntry?.projectId, todaySchedule);

  let crew: { id: number; name: string }[] = [];
  let tasks: Awaited<ReturnType<typeof listTasks>> = [];
  if (activeProjectId) {
    [crew, tasks] = await Promise.all([
      getProjectAssignees(session, activeProjectId),
      listTasks(session, activeProjectId),
    ]);
  }

  const activeProject = activeProjectId ? (myProjects.find((p) => p.id === activeProjectId) ?? null) : null;
  const activeSchedule = todaySchedule.find((entry) => entry.projectId === activeProjectId) ?? null;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="font-label-md text-label-md text-on-surface-variant mb-1">{formatCopenhagenDayLabel(new Date())}</p>
        <h1 className="font-headline-lg-mobile text-headline-lg-mobile text-on-surface">
          Godmorgen, {session.user.name} 👋
        </h1>
      </header>

      <StatusCard
        status={status.status}
        openEntry={status.openEntry}
        scheduledProjects={status.scheduledProjects}
        myProjects={myProjects}
        totalWorkMinutesToday={status.totalWorkMinutesToday}
      />

      {activeProject && (
        <>
          <TodayWorkCard project={activeProject} schedule={activeSchedule} crew={crew} />
          <TodaysTasks tasks={tasks} />
        </>
      )}

      <QuickActions />
    </div>
  );
}

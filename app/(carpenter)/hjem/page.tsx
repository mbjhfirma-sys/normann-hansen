import { requireSession } from "@/lib/data/session";
import { getMyStatus } from "@/lib/data/time-entries";
import { listMyProjects, getProjectAssignees } from "@/lib/data/projects";
import { getMyWeekSchedule } from "@/lib/data/schedule";
import { getMyWeekHours } from "@/lib/data/users";
import { getWeeklyHoursTarget } from "@/lib/data/settings";
import { listTasks } from "@/lib/data/tasks";
import { listProjectMaterialRequests } from "@/lib/data/materials";
import { listMyOpenExtraWorkCases } from "@/lib/data/extra-work";
import { getUnreadSummary, getBroadcastMessages, getDirectMessages, getOwnerContact } from "@/lib/data/messages";
import { getCopenhagenWeekdayForecast } from "@/lib/weather";
import { getMondayOf } from "@/lib/calendar-week";
import { copenhagenDateString, formatCopenhagenDayLabel, copenhagenGreeting } from "@/lib/time";
import { resolveActiveProjectId } from "@/lib/carpenter-home";
import { StatusCard } from "@/components/carpenter/status-card";
import { TodayWorkCard } from "@/components/carpenter/today-work-card";
import { TodaysTasks } from "@/components/carpenter/todays-tasks";
import { GlanceStats } from "@/components/carpenter/glance-stats";
import { MaterialRequestPreview, MessagePreview } from "@/components/carpenter/activity-previews";
import { QuickActions } from "@/components/carpenter/quick-actions";

export default async function CarpenterHomePage() {
  const session = await requireSession();
  const today = copenhagenDateString(new Date());
  const weekStart = getMondayOf(new Date());

  const [status, myProjects, weekSchedule, weekHours, weeklyHoursTarget, unread, forecast, ownerContact, openExtraWorkCases] =
    await Promise.all([
      getMyStatus(session),
      listMyProjects(session),
      getMyWeekSchedule(session, weekStart),
      getMyWeekHours(session, weekStart),
      getWeeklyHoursTarget(session),
      getUnreadSummary(session),
      getCopenhagenWeekdayForecast(),
      getOwnerContact(session),
      listMyOpenExtraWorkCases(session),
    ]);

  const [broadcastMessages, directMessages] = await Promise.all([
    getBroadcastMessages(session),
    ownerContact ? getDirectMessages(session, ownerContact.id) : Promise.resolve([]),
  ]);

  const todaySchedule = weekSchedule
    .filter((entry) => entry.date === today)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  // "Dagens Arbejde" picks the project the carpenter is actually clocked
  // into if there is one, otherwise the earliest-starting project scheduled
  // for today (only genuinely ambiguous when neither applies, in which case
  // there's nothing to show and the card is omitted below).
  const activeProjectId = resolveActiveProjectId(status.openEntry, todaySchedule);

  let crew: { id: number; name: string }[] = [];
  let tasks: Awaited<ReturnType<typeof listTasks>> = [];
  let pendingMaterialCount: number | null = null;
  let latestMaterialRequest: Awaited<ReturnType<typeof listProjectMaterialRequests>>[number] | null = null;
  if (activeProjectId) {
    const [crewResult, tasksResult, materialRequests] = await Promise.all([
      getProjectAssignees(session, activeProjectId),
      listTasks(session, activeProjectId),
      listProjectMaterialRequests(session, activeProjectId),
    ]);
    crew = crewResult;
    tasks = tasksResult;
    const pending = materialRequests.filter((r) => r.status === "pending");
    pendingMaterialCount = pending.length;
    latestMaterialRequest = pending[0] ?? null;
  }

  const activeProject = activeProjectId ? (myProjects.find((p) => p.id === activeProjectId) ?? null) : null;
  const activeSchedule = todaySchedule.find((entry) => entry.projectId === activeProjectId) ?? null;

  const allMessages = [...broadcastMessages, ...directMessages].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const latestMessage = allMessages[0] ?? null;
  const latestMessageUnread = latestMessage
    ? latestMessage.senderUserId !== session.user.id &&
      (latestMessage.type === "broadcast"
        ? unread.broadcastUnreadCount > 0
        : (unread.directUnreadByUserId[ownerContact?.id ?? -1] ?? 0) > 0)
    : false;
  const latestMessageSenderName = latestMessage && latestMessage.senderUserId === session.user.id ? "Dig" : latestMessage?.senderName;

  const todayForecast = forecast.find((f) => f.date === today) ?? forecast[0] ?? null;
  const workedDays = weekHours.days.map((d) => d.totalMinutes > 0);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="font-label-md text-label-md text-on-surface-variant mb-1">{formatCopenhagenDayLabel(new Date())}</p>
          <h1 className="font-headline-lg-mobile text-headline-lg-mobile text-on-surface">
            {copenhagenGreeting(new Date())}, {session.user.name}
          </h1>
        </div>
        {todayForecast && (
          <div className="flex items-center gap-1.5 bg-surface-container-lowest border border-surface-variant rounded-full pl-2.5 pr-3 py-1.5 shrink-0">
            <span className="material-symbols-outlined text-[18px] text-primary">
              {todayForecast.condition === "sun" ? "sunny" : todayForecast.condition === "rain" ? "rainy" : "partly_cloudy_day"}
            </span>
            <span className="font-label-md text-label-md font-bold text-on-surface">{todayForecast.tempMax}°</span>
          </div>
        )}
      </header>

      <StatusCard
        status={status.status}
        openEntry={status.openEntry}
        scheduledProjects={status.scheduledProjects}
        myProjects={myProjects}
        totalWorkMinutesToday={status.totalWorkMinutesToday}
        activeSchedule={activeSchedule}
        openExtraWorkCases={openExtraWorkCases}
      />

      <GlanceStats
        weekMinutes={weekHours.totalMinutes}
        weeklyHoursTarget={weeklyHoursTarget}
        workedDays={workedDays}
        unreadMessageCount={unread.totalUnreadCount}
        pendingMaterialCount={pendingMaterialCount}
      />

      {activeProject && (
        <>
          <TodayWorkCard project={activeProject} schedule={activeSchedule} crew={crew} />
          <TodaysTasks tasks={tasks} />
        </>
      )}

      {(latestMaterialRequest || latestMessage) && (
        <div className="flex flex-col gap-2.5">
          {latestMaterialRequest && activeProjectId && (
            <MaterialRequestPreview
              projectId={activeProjectId}
              item={latestMaterialRequest.item}
              quantity={latestMaterialRequest.quantity}
              status={latestMaterialRequest.status}
            />
          )}
          {latestMessage && (
            <MessagePreview
              senderName={latestMessageSenderName!}
              body={latestMessage.body}
              createdAt={latestMessage.createdAt}
              unread={latestMessageUnread}
            />
          )}
        </div>
      )}

      {activeProjectId && <QuickActions projectId={activeProjectId} />}
    </div>
  );
}

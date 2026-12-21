import { requireOwnerSession } from "@/lib/data/session";
import { listProjects } from "@/lib/data/projects";
import { getTodayTeamStatus, getTodayTotalMinutes, getMissingRegistrations } from "@/lib/data/time-entries";
import { getNotifications } from "@/lib/data/notifications";
import { getRecentActivity, getActiveProjectsWithProgress } from "@/lib/data/dashboard";
import { listMaterialRequests } from "@/lib/data/materials";
import { DailyBriefing } from "@/components/dashboard/daily-briefing";
import { SummaryCards } from "@/components/dashboard/summary-cards";
import { LiveActivity } from "@/components/dashboard/live-activity";
import { ActiveProjectsList } from "@/components/dashboard/active-projects-list";
import { WeatherForecast } from "@/components/dashboard/weather-forecast";
import { MaterialDeliveries } from "@/components/dashboard/material-deliveries";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { formatCopenhagenDayLabel, copenhagenGreeting } from "@/lib/time";
import { getVordingborgForecast } from "@/lib/weather";

export default async function DashboardPage() {
  const session = await requireOwnerSession();

  const [
    teamStatus,
    allProjects,
    totalMinutesToday,
    missingRegistrations,
    notifications,
    activity,
    activeProjects,
    forecast,
    approvedMaterialRequests,
  ] = await Promise.all([
    getTodayTeamStatus(session),
    listProjects(session),
    getTodayTotalMinutes(session),
    getMissingRegistrations(session),
    getNotifications(session),
    getRecentActivity(session, 11),
    getActiveProjectsWithProgress(session),
    getVordingborgForecast(),
    listMaterialRequests(session, "approved"),
  ]);

  const activeProjectsCount = allProjects.filter((p) => p.status === "active").length;
  const loggedCount = teamStatus.filter((t) => t.status === "logged").length;

  return (
    <div className="space-y-gutter">
      <div className="animate-nh-rise" style={{ animationDelay: "0ms" }}>
        <h1 className="font-headline-lg text-headline-lg text-on-surface">
          {copenhagenGreeting(new Date())} {session.user.name}
        </h1>
      </div>

      <div className="animate-nh-rise" style={{ animationDelay: "60ms" }}>
        <DailyBriefing
          dayLabel={formatCopenhagenDayLabel(new Date())}
          loggedCount={loggedCount}
          totalCarpenters={teamStatus.length}
          activeProjectsCount={activeProjectsCount}
          notificationCount={notifications.length}
        />
      </div>

      <div className="animate-nh-rise" style={{ animationDelay: "120ms" }}>
        <SummaryCards
          loggedCount={loggedCount}
          totalCarpenters={teamStatus.length}
          activeProjectsCount={activeProjectsCount}
          totalMinutesToday={totalMinutesToday}
          missingRegistrationsCount={missingRegistrations.length}
        />
      </div>

      <div className="animate-nh-rise grid grid-cols-1 xl:grid-cols-2 gap-gutter" style={{ animationDelay: "180ms" }}>
        <LiveActivity items={activity} />
        <div className="flex flex-col gap-gutter">
          <WeatherForecast forecast={forecast} />
          <MaterialDeliveries requests={approvedMaterialRequests.slice(0, 4)} />
        </div>
      </div>

      <div className="animate-nh-rise grid grid-cols-1 xl:grid-cols-2 gap-gutter" style={{ animationDelay: "240ms" }}>
        <ActiveProjectsList projects={activeProjects} />
        <QuickActions />
      </div>
    </div>
  );
}

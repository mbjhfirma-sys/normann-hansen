import { requireSession } from "@/lib/data/session";
import { getMyStatus } from "@/lib/data/time-entries";
import { listMyProjects } from "@/lib/data/projects";
import { ClockCard } from "@/components/carpenter/clock-card";

export default async function CarpenterHomePage() {
  const session = await requireSession();
  const [status, myProjects] = await Promise.all([getMyStatus(session), listMyProjects(session)]);

  return (
    <div className="space-y-gutter">
      <h2 className="font-headline-lg text-headline-lg text-on-surface">Godmorgen, {session.user.name}</h2>
      <ClockCard
        status={status.status}
        openEntry={status.openEntry}
        scheduledProjects={status.scheduledProjects}
        myProjects={myProjects}
        totalWorkMinutesToday={status.totalWorkMinutesToday}
      />
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/data/session";
import { getMyDayStatus } from "@/lib/data/time-entries";
import { listMyProjects } from "@/lib/data/projects";
import { listMyOpenExtraWorkCases } from "@/lib/data/extra-work";
import { getOwnerContact } from "@/lib/data/messages";
import { copenhagenDateString, formatCopenhagenDayLabel } from "@/lib/time";
import { TallyCard } from "@/components/carpenter/tally-card";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function CarpenterDayDetailPage({ params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  if (!DATE_RE.test(date) || date > copenhagenDateString(new Date())) notFound();

  const session = await requireSession();
  const [status, myProjects, openExtraWorkCases, ownerContact] = await Promise.all([
    getMyDayStatus(session, date),
    listMyProjects(session),
    listMyOpenExtraWorkCases(session),
    getOwnerContact(session),
  ]);

  return (
    <div className="space-y-section-gap">
      <Link
        href="/mine-timer"
        className="font-label-md text-label-md text-on-surface-variant hover:text-primary inline-flex items-center gap-1"
      >
        <span className="material-symbols-outlined text-[16px]">arrow_back</span>
        Tilbage til Timer
      </Link>

      <h2 className="font-headline-lg text-headline-lg text-on-surface">
        {formatCopenhagenDayLabel(new Date(date + "T00:00:00Z"))}
      </h2>

      <TallyCard
        date={date}
        status={status.status}
        savedEntries={status.entries}
        approved={status.approved}
        ownerName={ownerContact?.name ?? null}
        myProjects={myProjects}
        openExtraWorkCases={openExtraWorkCases}
        defaultEntry={null}
      />
    </div>
  );
}

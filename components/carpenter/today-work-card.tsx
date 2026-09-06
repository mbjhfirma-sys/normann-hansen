import Link from "next/link";

interface TodayWorkCardProps {
  project: { id: number; name: string; address: string };
  schedule: { startTime: string; endTime: string } | null;
  crew: { id: number; name: string }[];
}

function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function TodayWorkCard({ project, schedule, crew }: TodayWorkCardProps) {
  // NAVIGER has no interaction spec in the mockup (it's a plain <button> there
  // too, with no href) — wiring it to open the project address in Maps is a
  // small, low-risk judgment call using data already on hand rather than
  // leaving a dead button.
  const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(project.address)}`;

  return (
    <section className="bg-surface-container-lowest rounded-[16px] shadow-md p-5">
      <h2 className="font-label-md text-label-md text-on-surface-variant mb-1.5">DAGENS ARBEJDE</h2>
      <h3 className="font-title-lg text-title-lg text-on-surface mb-4">{project.name}</h3>
      <div className="flex flex-col gap-3 mb-5">
        <div className="flex items-start gap-3">
          <span className="material-symbols-outlined text-[19px] text-outline mt-0.5">location_on</span>
          <p className="font-body-md text-body-md text-on-surface">{project.address}</p>
        </div>
        {schedule && (
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-[19px] text-outline">schedule</span>
            <p className="font-body-md text-body-md text-on-surface">
              {schedule.startTime.slice(0, 5)} – {schedule.endTime.slice(0, 5)}
            </p>
          </div>
        )}
        {crew.length > 0 && (
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-[19px] text-outline">group</span>
            <div className="flex items-center gap-2">
              <div className="flex">
                {crew.map((member) => (
                  <div
                    key={member.id}
                    className="w-[26px] h-[26px] rounded-full bg-primary-container text-on-primary-container flex items-center justify-center text-[10px] font-bold border-2 border-surface-container-lowest -ml-2 first:ml-0"
                  >
                    {initials(member.name)}
                  </div>
                ))}
              </div>
              <p className="font-body-md text-body-md text-on-surface">{crew.map((c) => c.name).join(", ")}</p>
            </div>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-3">
        <Link
          href={`/mine-projekter/${project.id}`}
          className="w-full bg-primary text-on-primary hover:opacity-90 rounded-xl h-[50px] font-label-md text-label-md flex items-center justify-center gap-2 transition-opacity shadow-sm"
        >
          VIS PROJEKT
          <span className="material-symbols-outlined">arrow_forward</span>
        </Link>
        <a
          href={mapsHref}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full bg-transparent border border-outline-variant text-primary hover:bg-surface-container-low rounded-xl h-[50px] font-label-md text-label-md flex items-center justify-center gap-2 transition-colors"
        >
          <span className="material-symbols-outlined">navigation</span>
          NAVIGER
        </a>
      </div>
    </section>
  );
}

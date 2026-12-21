import Link from "next/link";
import { Card } from "@/components/ui/card";

const INTEGRATIONS = [
  { name: "e-conomic (bogføring)", status: "Ikke forbundet" },
  { name: "Vejrdata (DMI)", status: "Live" },
];

export function QuickActions() {
  return (
    <Card className="p-[18px] flex flex-col gap-4">
      <div>
        <span className="text-[13px] font-bold text-on-surface">Hurtige handlinger</span>
        <div className="flex gap-2 mt-[11px] flex-wrap">
          <Link
            href="/kalender"
            className="flex items-center gap-1.5 text-[11.5px] font-semibold border border-surface-variant rounded-lg px-3 py-2 hover:bg-surface-container-low hover:border-primary hover:-translate-y-0.5 transition-all"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              calendar_today
            </span>
            Planlæg uge
          </Link>
          <Link
            href="/timer"
            className="flex items-center gap-1.5 text-[11.5px] font-semibold border border-surface-variant rounded-lg px-3 py-2 hover:bg-surface-container-low hover:border-primary hover:-translate-y-0.5 transition-all"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              task_alt
            </span>
            Godkend timer
          </Link>
          <Link
            href="/beskeder"
            className="flex items-center gap-1.5 text-[11.5px] font-semibold border border-surface-variant rounded-lg px-3 py-2 hover:bg-surface-container-low hover:border-primary hover:-translate-y-0.5 transition-all"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              chat
            </span>
            Send besked
          </Link>
          {/* No ad-hoc task-creation feature exists (tasks are created from within
              a project's Opgaver tab) — shown to match the mockup's button set,
              but intentionally non-interactive rather than wired to something
              that doesn't exist. */}
          <span className="flex items-center gap-1.5 text-[11.5px] font-semibold border border-surface-variant rounded-lg px-3 py-2 text-on-surface-variant cursor-default">
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              add_task
            </span>
            Ny opgave
          </span>
        </div>
      </div>
      <div className="border-t border-surface-variant pt-[14px]">
        <span className="text-[13px] font-bold text-on-surface">Integrationer</span>
        <div className="flex flex-col gap-2 mt-[11px]">
          {INTEGRATIONS.map((i) => (
            <div key={i.name} className="flex justify-between text-[12px]">
              <span className="text-on-surface-variant">{i.name}</span>
              <span className={i.status === "Ikke forbundet" ? "text-outline" : "text-[#00875A] font-semibold"}>
                {i.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

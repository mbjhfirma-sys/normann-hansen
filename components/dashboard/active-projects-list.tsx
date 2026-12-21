import type { CSSProperties } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import type { ActiveProjectProgress } from "@/lib/data/dashboard";

const DOT_COLORS = ["#003594", "#C4650C", "#9AA1AB", "#00875A"];

export function ActiveProjectsList({ projects }: { projects: ActiveProjectProgress[] }) {
  return (
    <Card className="p-[18px]">
      <div className="flex justify-between items-center mb-3">
        <span className="text-[14px] font-bold text-on-surface">Aktive projekter</span>
        <Link href="/projekter" className="text-[11px] font-bold text-primary hover:text-primary-container transition-colors">
          Se alle →
        </Link>
      </div>
      {projects.length === 0 ? (
        <p className="text-[12.5px] text-on-surface-variant">Ingen aktive projekter.</p>
      ) : (
        <div className="flex flex-col">
          {projects.map((p, i) => (
            <Link
              key={p.id}
              href={`/projekter/${p.id}`}
              className="flex items-center gap-3 py-[9px] border-t border-surface-variant first:border-t-0 hover:bg-surface-container-low transition-colors -mx-1 px-1 rounded"
            >
              <div
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ background: DOT_COLORS[i % DOT_COLORS.length] }}
              />
              <span className="text-[12.5px] font-semibold text-on-surface w-20 sm:w-[150px] truncate">{p.name}</span>
              <span className="text-[11.5px] text-on-surface-variant flex-1 truncate hidden sm:block">{p.address}</span>
              <div className="w-10 sm:w-[70px] h-[5px] rounded-full bg-surface-container overflow-hidden shrink-0">
                <div
                  className="animate-nh-grow-pct h-full rounded-full"
                  style={{ "--nh-pct": `${p.progressPct}%`, background: DOT_COLORS[i % DOT_COLORS.length] } as CSSProperties}
                />
              </div>
              <span className="text-[11px] text-on-surface-variant w-[30px] text-right shrink-0">{p.progressPct}%</span>
            </Link>
          ))}
        </div>
      )}
    </Card>
  );
}

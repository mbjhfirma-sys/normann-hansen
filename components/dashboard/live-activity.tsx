"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { LiveBadge } from "@/components/ui/live-badge";
import type { ActivityItem } from "@/lib/data/dashboard";

const INITIAL_VISIBLE = 6;
const EXPANDED_EXTRA = 5;

export function LiveActivity({ items }: { items: ActivityItem[] }) {
  const [expanded, setExpanded] = useState(false);
  const visibleCount = expanded ? INITIAL_VISIBLE + EXPANDED_EXTRA : INITIAL_VISIBLE;
  const visibleItems = items.slice(0, visibleCount);
  const canExpand = items.length > INITIAL_VISIBLE;

  return (
    <Card className="p-[18px]">
      <div className="flex justify-between items-center mb-3">
        <span className="text-[14px] font-bold text-on-surface">Live aktivitet</span>
        <LiveBadge />
      </div>
      {items.length === 0 ? (
        <p className="text-[12.5px] text-on-surface-variant">Ingen aktivitet endnu.</p>
      ) : (
        <div className="flex flex-col">
          {visibleItems.map((item) => (
            <div key={item.id} className="flex gap-3 py-[9px] border-t border-surface-variant first:border-t-0">
              <span className="text-[11px] text-on-surface-variant w-10 shrink-0">{item.timeLabel}</span>
              <span className="text-[12.5px] text-on-surface">{item.message}</span>
            </div>
          ))}
        </div>
      )}
      {canExpand && (
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="mt-2 w-full text-center text-[11px] text-primary hover:underline"
        >
          {expanded ? "Se mindre" : "Se mere"}
        </button>
      )}
    </Card>
  );
}

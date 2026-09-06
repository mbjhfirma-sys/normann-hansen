function formatHours(minutes: number): string {
  return (minutes / 60).toFixed(1).replace(".", ",");
}

export function GlanceStats({
  weekMinutes,
  weeklyHoursTarget,
  workedDays,
  unreadMessageCount,
  pendingMaterialCount,
}: {
  weekMinutes: number;
  weeklyHoursTarget: number;
  workedDays: boolean[];
  unreadMessageCount: number;
  pendingMaterialCount: number | null;
}) {
  const targetMinutes = weeklyHoursTarget * 60;
  const pct = targetMinutes > 0 ? Math.min(100, Math.round((weekMinutes / targetMinutes) * 100)) : 0;
  const daysWorked = workedDays.filter(Boolean).length;

  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="bg-surface-container-lowest border border-surface-variant rounded-[16px] p-3.5">
        <div className="flex items-center justify-between mb-2">
          <span className="font-label-md text-[10px] font-bold tracking-wide text-on-surface-variant uppercase">Denne uge</span>
          <span className="material-symbols-outlined text-[15px] text-primary">bar_chart</span>
        </div>
        <div className="text-[20px] font-extrabold text-on-surface leading-none">
          {formatHours(weekMinutes)}
          <span className="font-label-md text-label-md font-semibold text-on-surface-variant"> / {weeklyHoursTarget}t</span>
        </div>
        <div className="w-full h-1 bg-surface-container rounded-full mt-2 overflow-hidden">
          <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="bg-surface-container-lowest border border-surface-variant rounded-[16px] p-3.5">
        <div className="flex items-center justify-between mb-2">
          <span className="font-label-md text-[10px] font-bold tracking-wide text-on-surface-variant uppercase">Fremmøde</span>
          <span className="material-symbols-outlined text-[15px] text-primary">event_available</span>
        </div>
        <div className="flex gap-1 mt-1">
          {workedDays.map((worked, i) => (
            <span key={i} className={`w-4 h-4 rounded-[5px] ${worked ? "bg-primary" : "bg-surface-container"}`} />
          ))}
        </div>
        <p className="font-label-md text-label-md text-on-surface-variant mt-2">{daysWorked} af {workedDays.length} dage</p>
      </div>

      <div className="bg-surface-container-lowest border border-surface-variant rounded-[16px] p-3.5">
        <div className="flex items-center justify-between mb-2">
          <span className="font-label-md text-[10px] font-bold tracking-wide text-on-surface-variant uppercase">Beskeder</span>
          <span className="material-symbols-outlined text-[15px] text-primary">chat</span>
        </div>
        <div className="text-[20px] font-extrabold text-on-surface leading-none">{unreadMessageCount}</div>
        <p className="font-label-md text-label-md text-on-surface-variant mt-2">ulæste</p>
      </div>

      <div className="bg-surface-container-lowest border border-surface-variant rounded-[16px] p-3.5">
        <div className="flex items-center justify-between mb-2">
          <span className="font-label-md text-[10px] font-bold tracking-wide text-on-surface-variant uppercase">Materialer</span>
          <span className="material-symbols-outlined text-[15px] text-primary">inventory_2</span>
        </div>
        <div className="text-[20px] font-extrabold text-on-surface leading-none">{pendingMaterialCount ?? "–"}</div>
        <p className="font-label-md text-label-md text-on-surface-variant mt-2">
          {pendingMaterialCount == null ? "intet aktivt projekt" : "afventer svar"}
        </p>
      </div>
    </div>
  );
}

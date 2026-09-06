interface ScheduleEntry {
  id: number;
  projectName: string;
  startTime: string;
  endTime: string;
}

export function AssignmentBlock({
  entry,
  accentColor,
  conflict,
}: {
  entry: ScheduleEntry;
  accentColor: string;
  conflict: boolean;
}) {
  return (
    <div
      className="bg-surface-container-lowest border rounded-[9px] px-2.5 py-1.5 mb-1.5 relative"
      style={{
        borderTopColor: conflict ? "#BA1A1A" : "#E3E5E8",
        borderRightColor: conflict ? "#BA1A1A" : "#E3E5E8",
        borderBottomColor: conflict ? "#BA1A1A" : "#E3E5E8",
        borderLeftWidth: 4,
        borderLeftColor: accentColor,
      }}
    >
      {conflict && (
        <span className="material-symbols-outlined absolute -top-1.5 -right-1 text-[14px] text-white bg-error rounded-full p-[1px]">
          priority_high
        </span>
      )}
      <div className="flex items-center justify-between gap-2">
        <p className="font-label-md text-label-md text-on-surface font-semibold truncate">{entry.projectName}</p>
        <span className="material-symbols-outlined text-[13px] text-outline-variant shrink-0">drag_indicator</span>
      </div>
      <p className="font-label-md text-label-md text-on-surface-variant">
        {entry.startTime.slice(0, 5)}–{entry.endTime.slice(0, 5)}
      </p>
    </div>
  );
}

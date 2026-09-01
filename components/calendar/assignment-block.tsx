interface ScheduleEntry {
  id: number;
  projectName: string;
  startTime: string;
  endTime: string;
}

export function AssignmentBlock({ entry }: { entry: ScheduleEntry }) {
  return (
    <div className="bg-primary/10 border border-primary/20 rounded-lg p-2 mb-1">
      <p className="font-label-md text-label-md text-primary font-semibold">{entry.projectName}</p>
      <p className="font-label-md text-label-md text-on-surface-variant">
        {entry.startTime.slice(0, 5)}–{entry.endTime.slice(0, 5)}
      </p>
    </div>
  );
}

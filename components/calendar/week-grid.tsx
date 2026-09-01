import { AssignmentBlock } from "./assignment-block";

interface Carpenter {
  id: number;
  name: string;
}

interface ScheduleEntry {
  id: number;
  projectId: number;
  projectName: string;
  userId: number;
  userName: string;
  date: string;
  startTime: string;
  endTime: string;
}

const WEEKDAY_LABELS = ["MAN", "TIR", "ONS", "TOR", "FRE"];

function weekdayDates(weekStart: string): string[] {
  const dates: string[] = [];
  const d = new Date(weekStart + "T00:00:00Z");
  for (let i = 0; i < 5; i++) {
    dates.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return dates;
}

export function WeekGrid({
  carpenters,
  weekStart,
  entries,
}: {
  carpenters: Carpenter[];
  weekStart: string;
  entries: ScheduleEntry[];
}) {
  const dates = weekdayDates(weekStart);

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className="text-left p-2 font-label-md text-label-md text-on-surface-variant w-40"></th>
            {dates.map((date, i) => (
              <th key={date} className="text-left p-2 font-label-md text-label-md text-on-surface-variant">
                {WEEKDAY_LABELS[i]} <span className="text-on-surface">{date.slice(8, 10)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {carpenters.map((carpenter) => (
            <tr key={carpenter.id} className="border-t border-surface-variant">
              <td className="p-2 font-body-md text-body-md text-on-surface font-medium">{carpenter.name}</td>
              {dates.map((date) => {
                const dayEntries = entries.filter((e) => e.userId === carpenter.id && e.date === date);
                return (
                  <td key={date} className="p-2 align-top">
                    {dayEntries.map((entry) => (
                      <AssignmentBlock key={entry.id} entry={entry} />
                    ))}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

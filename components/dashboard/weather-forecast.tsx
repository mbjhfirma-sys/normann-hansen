import { Card } from "@/components/ui/card";
import { WeatherIcon } from "@/components/weather-icon";
import type { DayForecast } from "@/lib/weather";

const WEEKDAY_FORMAT = new Intl.DateTimeFormat("da-DK", { weekday: "short", timeZone: "Europe/Copenhagen" });

function dayLabel(dateStr: string, index: number): string {
  if (index === 0) return "I DAG";
  const label = WEEKDAY_FORMAT.format(new Date(dateStr + "T12:00:00"));
  return label.replace(".", "").toUpperCase();
}

export function WeatherForecast({ forecast }: { forecast: DayForecast[] }) {
  return (
    <Card className="p-5">
      <div className="flex justify-between items-center mb-4">
        <h3 className="font-title-lg text-title-lg text-on-surface">Vejrudsigt — Vordingborg</h3>
        <span className="font-label-md text-label-md text-on-surface-variant">DMI</span>
      </div>
      {forecast.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Vejrudsigt utilgængelig lige nu.</p>
      ) : (
        <div className="flex justify-between flex-wrap gap-y-4">
          {forecast.map((f, i) => (
            <div key={f.date} className="flex flex-col items-center gap-1.5">
              <div className="flex items-center gap-2">
                <span className="font-label-md text-[10px] text-on-surface-variant font-bold">{dayLabel(f.date, i)}</span>
                <WeatherIcon condition={f.condition} size={20} />
              </div>
              <span className="font-body-md text-[13px] font-bold text-on-surface">
                {f.tempMax}° <span className="font-medium text-on-surface-variant text-[11px]">{f.label}</span>
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

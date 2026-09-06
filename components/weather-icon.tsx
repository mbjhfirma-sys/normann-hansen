import type { WeatherCondition } from "@/lib/weather";

const CLOUD_PATH = "M17.5 19a4.5 4.5 0 0 0 0-9 6 6 0 0 0-11.4-1.5A4.5 4.5 0 0 0 6.5 19h11Z";
const RAIN_PATH = "M16 17a4.5 4.5 0 0 0 0-9 6 6 0 0 0-11.4-1.5A4.5 4.5 0 0 0 5 17h11Z";
const RAIN_DROPS = "M8 20v1M12 20v1.5M16 20v1";
const SUN_RAYS = "M12 2.5v2M12 19.5v2M21.5 12h-2M4.5 12h-2M18.4 5.6l-1.4 1.4M7 17l-1.4 1.4M18.4 18.4L17 17M7 7 5.6 5.6";

export function WeatherIcon({ condition, size = 18 }: { condition: WeatherCondition; size?: number }) {
  if (condition === "sun") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round">
        <circle cx="12" cy="12" r="4.5" />
        <path d={SUN_RAYS} />
      </svg>
    );
  }
  if (condition === "rain") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#5B8DEF" strokeWidth="2" strokeLinecap="round">
        <path d={RAIN_PATH} />
        <path d={RAIN_DROPS} />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#9AA1AB" strokeWidth="2" strokeLinecap="round">
      <path d={CLOUD_PATH} />
    </svg>
  );
}

const VORDINGBORG = { lat: 55.0083, lon: 11.9147 };
const COPENHAGEN = { lat: 55.6761, lon: 12.5683 };

export type WeatherCondition = "sun" | "cloud" | "rain";

export type DayForecast = {
  date: string;
  tempMax: number;
  tempMin: number;
  condition: WeatherCondition;
  label: string;
};

function mapWeatherCode(code: number): { condition: WeatherCondition; label: string } {
  if (code === 0 || code === 1) return { condition: "sun", label: "Sol" };
  if (code === 2 || code === 3) return { condition: "cloud", label: "Skyet" };
  if (code === 45 || code === 48) return { condition: "cloud", label: "Tåge" };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { condition: "cloud", label: "Sne" };
  if ([95, 96, 99].includes(code)) return { condition: "rain", label: "Torden" };
  return { condition: "rain", label: "Regn" };
}

async function fetchForecast(lat: number, lon: number, days: number): Promise<DayForecast[]> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Europe%2FCopenhagen&forecast_days=${days}`;

  try {
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const data = await res.json();
    const { time, weather_code, temperature_2m_max, temperature_2m_min } = data.daily;

    return time.map((date: string, i: number) => {
      const { condition, label } = mapWeatherCode(weather_code[i]);
      return {
        date,
        tempMax: Math.round(temperature_2m_max[i]),
        tempMin: Math.round(temperature_2m_min[i]),
        condition,
        label,
      };
    });
  } catch {
    return [];
  }
}

/** Live 5-day forecast for Vordingborg from Open-Meteo (no API key required). */
export async function getVordingborgForecast(): Promise<DayForecast[]> {
  return fetchForecast(VORDINGBORG.lat, VORDINGBORG.lon, 5);
}

/** Live weekday (Mon–Fri) forecast for København, where every current project sits. */
export async function getCopenhagenWeekdayForecast(): Promise<DayForecast[]> {
  return fetchForecast(COPENHAGEN.lat, COPENHAGEN.lon, 7);
}

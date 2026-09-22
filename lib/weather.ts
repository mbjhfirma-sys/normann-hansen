import { copenhagenDateString } from "@/lib/time";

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

// A calendar day needs a reasonable share of its hours present before we show
// it as a day card — otherwise a lone 00:00-03:00 sliver at the far end of the
// model's horizon would render as a misleading extra day. The first (partial,
// "today") day is always kept regardless.
const MIN_HOURS_FOR_TRAILING_DAY = 12;
const RAIN_THRESHOLD_MM = 0.3;
const CLOUD_THRESHOLD_PERCENT = 55;

function kelvinToCelsius(kelvin: number): number {
  return kelvin - 273.15;
}

function conditionFromDay(precipMm: number, avgCloudPercent: number): { condition: WeatherCondition; label: string } {
  if (precipMm > RAIN_THRESHOLD_MM) return { condition: "rain", label: "Regn" };
  if (avgCloudPercent > CLOUD_THRESHOLD_PERCENT) return { condition: "cloud", label: "Skyet" };
  return { condition: "sun", label: "Sol" };
}

type DayAccumulator = { tempsC: number[]; cloudPercents: number[]; precipMm: number };

/**
 * DMI's HARMONIE (DINI) model - the only forecast model DMI runs for Denmark -
 * only has an EDR API, no bundled "weather code": we derive sun/cloud/rain
 * ourselves from cloud-cover + precipitation. It also only forecasts ~56 hours
 * ahead (updated every 3h), so this returns at most today + ~2 more days, not
 * a full week. Because the horizon starts "now" rather than local midnight,
 * a partial "today" bucket only reflects the hours still ahead - its tempMax
 * can undercount if the day's actual peak already happened earlier today.
 *
 * DMI enforces fair-use rate limiting and has, in practice, returned 429s
 * under normal (non-abusive) load - callers must not treat an empty result
 * here as "no weather today", only as "try the fallback provider".
 */
async function fetchDmiForecast(lat: number, lon: number): Promise<DayForecast[]> {
  const url =
    `https://opendataapi.dmi.dk/v1/forecastedr/collections/harmonie_dini_sf/position` +
    `?coords=POINT(${lon} ${lat})&crs=crs84` +
    `&parameter-name=temperature-2m,total-precipitation,high-cloud-cover,medium-cloud-cover,low-cloud-cover&f=GeoJSON`;

  try {
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const data = await res.json();
    const features = data.features as Array<{ properties: Record<string, number | string> }> | undefined;
    if (!features?.length) return [];

    const byDate = new Map<string, DayAccumulator>();
    let previousCumulativePrecip = 0;

    for (const feature of features) {
      const p = feature.properties;
      const date = copenhagenDateString(new Date(p.step as string));
      const cumulativePrecip = p["total-precipitation"] as number;
      const hourlyPrecip = Math.max(cumulativePrecip - previousCumulativePrecip, 0);
      previousCumulativePrecip = cumulativePrecip;

      // DMI's three cloud layers aren't additive; the sky reads as covered by
      // whichever layer is thickest, so we take the max rather than the sum.
      const cloudPercent = Math.max(
        p["high-cloud-cover"] as number,
        p["medium-cloud-cover"] as number,
        p["low-cloud-cover"] as number,
      );

      let day = byDate.get(date);
      if (!day) {
        day = { tempsC: [], cloudPercents: [], precipMm: 0 };
        byDate.set(date, day);
      }
      day.tempsC.push(kelvinToCelsius(p["temperature-2m"] as number));
      day.cloudPercents.push(cloudPercent);
      day.precipMm += hourlyPrecip;
    }

    return Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .filter(([, day], index) => index === 0 || day.tempsC.length >= MIN_HOURS_FOR_TRAILING_DAY)
      .map(([date, day]) => {
        const avgCloudPercent = day.cloudPercents.reduce((sum, c) => sum + c, 0) / day.cloudPercents.length;
        const { condition, label } = conditionFromDay(day.precipMm, avgCloudPercent);
        return {
          date,
          tempMax: Math.round(Math.max(...day.tempsC)),
          tempMin: Math.round(Math.min(...day.tempsC)),
          condition,
          label,
        };
      });
  } catch {
    return [];
  }
}

function mapOpenMeteoWeatherCode(code: number): { condition: WeatherCondition; label: string } {
  if (code === 0 || code === 1) return { condition: "sun", label: "Sol" };
  if (code === 2 || code === 3) return { condition: "cloud", label: "Skyet" };
  if (code === 45 || code === 48) return { condition: "cloud", label: "Tåge" };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { condition: "cloud", label: "Sne" };
  if ([95, 96, 99].includes(code)) return { condition: "rain", label: "Torden" };
  return { condition: "rain", label: "Regn" };
}

/**
 * Fallback provider, used only when DMI comes back empty (rate-limited,
 * down, or a malformed response). Open-Meteo has a far more generous rate
 * limit and needs no API key either, so it's a safe second try rather than
 * leaving the forecast card with nothing to show.
 */
async function fetchOpenMeteoForecast(lat: number, lon: number, days: number): Promise<DayForecast[]> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Europe%2FCopenhagen&forecast_days=${days}`;

  try {
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const data = await res.json();
    const { time, weather_code, temperature_2m_max, temperature_2m_min } = data.daily;

    return time.map((date: string, i: number) => {
      const { condition, label } = mapOpenMeteoWeatherCode(weather_code[i]);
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

async function fetchForecast(lat: number, lon: number, openMeteoDays: number): Promise<DayForecast[]> {
  const dmi = await fetchDmiForecast(lat, lon);
  if (dmi.length > 0) return dmi;
  return fetchOpenMeteoForecast(lat, lon, openMeteoDays);
}

/** Live forecast for Vordingborg: DMI's HARMONIE model, falling back to Open-Meteo if DMI is unavailable. */
export async function getVordingborgForecast(): Promise<DayForecast[]> {
  return fetchForecast(VORDINGBORG.lat, VORDINGBORG.lon, 5);
}

/** Live forecast for København, where every current project sits - same DMI-first, Open-Meteo-fallback strategy. */
export async function getCopenhagenWeekdayForecast(): Promise<DayForecast[]> {
  return fetchForecast(COPENHAGEN.lat, COPENHAGEN.lon, 7);
}

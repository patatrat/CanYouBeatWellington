export interface DailyWeatherRecord {
  date: string;
  temperature: number;
  wind_speed: number;
  rain: number;
  // Nullable like sunniness: rows older than the ~92-day cron backfill
  // window (from before this column existed) never get a value written.
  feels_like: number | null;
  snowfall: number | null;
  wind_direction: number | null;
  feels_like_max: number | null;
  sunniness: number | null;
  agree_count: number;
  disagree_count: number;
  created_at: string;
}

// The slice of a day the History page's browser-side components use. The
// page trims records to this before sending them, so each rebuild ships
// less (see app/history/page.tsx).
export type HistoryDay = Pick<
  DailyWeatherRecord,
  "date" | "temperature" | "wind_speed" | "rain" | "agree_count" | "disagree_count"
>;

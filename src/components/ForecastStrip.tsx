import { AlertTriangle } from "lucide-react";
import { getThresholds } from "@/utils/rulesStorage";
import { pickForecastSummary } from "@/utils/quips";
import type { ForecastDay } from "@/lib/weather";
import { warningForDay, type WeatherWarning } from "@/lib/weather-warnings";
import { pickForecastHighlightLine, type ForecastHighlight } from "@/utils/forecastHighlights";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface ForecastStripProps {
  forecast: ForecastDay[];
  // Rendered on a dark special background (matariki, rugby) — swap the
  // gray-on-light text for light variants. Day cells keep their own
  // backgrounds, so only the strip's header/summary text needs it.
  onDark?: boolean;
  // MetService warnings — a day any of them touches gets outlined in the
  // most severe one's colour.
  warnings?: WeatherWarning[];
  // Festive days (Christmas, New Year) by date: an icon replaces the weekday,
  // and the first one in the strip gets its own line in place of the usual
  // forecast summary.
  highlights?: Record<string, ForecastHighlight>;
}

const ForecastStrip = ({ forecast, onDark = false, warnings = [], highlights = {} }: ForecastStripProps) => {
  if (!forecast?.length) return null;
  const faintText = onDark ? "text-slate-400" : "text-gray-400";

  const days = forecast.map((day) => {
    const date = new Date(day.date + "T12:00:00"); // noon to avoid DST edge cases
    const { minTemp, maxWind, maxRain } = getThresholds(date);
    const tempMet = day.temperature >= minTemp;
    const windMet = day.windSpeed < maxWind;
    const rainMet = day.rain <= maxRain;
    const good = tempMet && windMet && rainMet;

    const failures = [
      !tempMet && `${day.temperature.toFixed(0)}° (need ${minTemp}°)`,
      !windMet && `${day.windSpeed.toFixed(0)} km/h wind`,
      !rainMet && `${day.rain.toFixed(1)} mm rain`,
    ].filter((failure): failure is string => Boolean(failure));

    return {
      dayName: DAY_NAMES[date.getDay()],
      dayOfMonth: date.getDate(),
      highlight: highlights[day.date],
      checks: { tempMet, windMet, rainMet },
      dayOfWeek: date.getDay(),
      temp: day.temperature.toFixed(0),
      good,
      failures,
      warning: warningForDay(day.date, warnings),
    };
  });

  const goodDays = days.filter((d) => d.good);
  const festive = days.find((d) => d.highlight);
  const summaryQuip = festive?.highlight
    ? pickForecastHighlightLine(festive.highlight, festive.good, festive.checks)
    : pickForecastSummary(goodDays.length, goodDays.length === 1 ? goodDays[0].dayOfWeek : null);

  return (
    <div className="w-full max-w-sm mt-6" role="group" aria-label={`Next ${days.length} days`}>

      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${days.length}, 1fr)` }}>
        {days.map((day, i) => (
          <div
            key={i}
            className={`flex flex-col items-center rounded-lg py-2 px-1 text-center transition-colors ${
              day.good ? "bg-green-100/70 text-green-800" : "bg-gray-200/60 text-gray-500"
            }`}
            style={day.warning ? { boxShadow: `inset 0 0 0 2px ${day.warning.colour}` } : undefined}
            title={[day.highlight?.name, day.good ? "Good day!" : `Fails: ${day.failures.join(", ")}`, day.warning?.headline]
              .filter(Boolean)
              .join(" · ")}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wide leading-none whitespace-nowrap">
              {day.highlight ? (
                <span role="img" aria-label={day.highlight.name} className="text-sm leading-[10px]">{day.highlight.icon}</span>
              ) : (
                day.dayName
              )}
            </span>
            <span className="text-[10px] leading-none mt-0.5 mb-1 opacity-70">{day.dayOfMonth}</span>
            <span className={`text-base font-black leading-none ${day.good ? "text-green-600" : "text-gray-400"}`}>
              {day.good ? "✓" : "✗"}
            </span>
            <span className="text-[10px] mt-1 leading-none">{day.temp}°</span>
            {day.warning && (
              <AlertTriangle
                className="h-3 w-3 mt-1"
                style={{ color: day.warning.colour }}
                aria-label={day.warning.headline}
              />
            )}
          </div>
        ))}
      </div>

      {summaryQuip && <p className={`text-xs ${faintText} text-center mt-2 italic text-balance`}>{summaryQuip}</p>}
    </div>
  );
};

export default ForecastStrip;

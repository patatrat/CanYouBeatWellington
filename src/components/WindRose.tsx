import type { WindRoseSector } from "@/utils/wrappedStats";

// A wind rose for the Wrapped "Wind" card: one wedge per compass point,
// its length the number of days the wind mostly came from that way. The
// inner, brighter wedge is the windy days (30 km/h or more) among them.
// Plain SVG, no client JS; each wedge has a <title> for hover, and the
// same numbers are listed as text for screen readers.

const SIZE = 280;
const C = SIZE / 2;
const MAX_R = 104;
const HALF = (Math.PI / 8) * 0.82; // just under 22.5°, leaving a gap between wedges

const point = (r: number, angle: number) => {
  // 0° = north (up), clockwise.
  const a = angle - Math.PI / 2;
  return `${(C + r * Math.cos(a)).toFixed(2)},${(C + r * Math.sin(a)).toFixed(2)}`;
};

const wedge = (r: number, i: number) => {
  if (r <= 0) return "";
  const mid = (i * Math.PI) / 4;
  return `M${C},${C} L${point(r, mid - HALF)} A${r},${r} 0 0 1 ${point(r, mid + HALF)} Z`;
};

const NAMES: Record<string, string> = {
  N: "north", NE: "north-east", E: "east", SE: "south-east",
  S: "south", SW: "south-west", W: "west", NW: "north-west",
};

export default function WindRose({ sectors, caption }: { sectors: WindRoseSector[]; caption: string }) {
  const max = Math.max(1, ...sectors.map((s) => s.days));
  // Square-root scale, so a wedge's area (not its length) tracks the count.
  const radius = (n: number) => Math.sqrt(n / max) * MAX_R;

  return (
    <figure>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="w-full max-w-[280px] mx-auto block" role="img" aria-label={caption}>
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <circle key={f} cx={C} cy={C} r={Math.sqrt(f) * MAX_R} fill="none" stroke="currentColor" strokeOpacity={0.15} />
        ))}
        {sectors.map((s, i) => (
          <g key={s.point}>
            <title>
              {`From the ${NAMES[s.point]}: ${s.days} ${s.days === 1 ? "day" : "days"}, ${s.windyDays} of them windy (30+ km/h)`}
            </title>
            <path d={wedge(radius(s.days), i)} fill="#cbd5e1" fillOpacity={0.55} />
            <path d={wedge(radius(s.windyDays), i)} fill="#fcd34d" />
          </g>
        ))}
        {sectors.map((s, i) => {
          const a = (i * Math.PI) / 4 - Math.PI / 2;
          return (
            <text
              key={s.point}
              x={C + (MAX_R + 18) * Math.cos(a)}
              y={C + (MAX_R + 18) * Math.sin(a)}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={12}
              fontWeight={700}
              fill="currentColor"
            >
              {s.point}
            </text>
          );
        })}
      </svg>
      <figcaption className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: "#cbd5e1", opacity: 0.55 }} />
          All days
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: "#fcd34d" }} />
          Windy days (30+ km/h)
        </span>
      </figcaption>
      <ul className="sr-only">
        {sectors.map((s) => (
          <li key={s.point}>{`From the ${NAMES[s.point]}: ${s.days} days, ${s.windyDays} windy`}</li>
        ))}
      </ul>
    </figure>
  );
}

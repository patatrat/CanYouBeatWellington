import { drawSaved } from "@/lib/og-image";
import { isWrappedCardId, readWrappedCard, type WrappedCard } from "@/lib/wrapped-card";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return drawSaved((await params).id, isWrappedCardId, readWrappedCard, (card) => <Card card={card} />);
}

// Same greens and slates as the Wrapped page's grid, with the bad-day shades
// spread a little further apart so they survive being shrunk in a chat.
const COLOURS: Record<string, string> = { g: "#22c55e", "1": "#64748b", "2": "#475569", "3": "#334155", "-": "#172033" };
const SQUARE = 16.5;
const STEP = 20;

function Card({ card }: { card: WrappedCard }) {
  return (
    <div
      style={{
        width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center",
        justifyContent: "space-between", padding: "46px 60px 38px", fontFamily: "Inter", fontWeight: 500,
        color: "#ffffff", backgroundColor: "#0b1120",
      }}
    >
      <div style={{ fontSize: 48, fontWeight: 900, letterSpacing: -1 }}>{`Wellington Wrapped ${card.year}`}</div>

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ fontSize: 150, lineHeight: 1, fontWeight: 900, letterSpacing: -5, color: "#fde047" }}>
          {`${card.goodDays} good ${card.goodDays === 1 ? "day" : "days"}`}
        </div>
        <div style={{ marginTop: 26, fontSize: 34, color: "#cbd5e1" }}>
          {`out of ${card.recordedDays}${card.isPartialYear ? " so far" : ""}. You can't beat Wellington on those.`}
        </div>
      </div>

      <Grid card={card} />
      <div style={{ fontSize: 27, color: "#94a3b8" }}>canyoubeatwellington.nz</div>
    </div>
  );
}

// One column per week, Monday at the top. Drawn as one path per colour, far
// cheaper to render than 365 boxes.
function Grid({ card }: { card: WrappedCard }) {
  const offset = (new Date(Date.UTC(card.year, 0, 1)).getUTCDay() + 6) % 7;
  const paths: Record<string, string> = {};
  [...card.days].forEach((day, i) => {
    const x = Math.floor((i + offset) / 7) * STEP;
    const y = ((i + offset) % 7) * STEP;
    paths[day] = `${paths[day] ?? ""}M${x} ${y}h${SQUARE}v${SQUARE}h-${SQUARE}z`;
  });
  const width = Math.ceil((card.days.length + offset) / 7) * STEP;
  const height = 7 * STEP;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      {Object.entries(paths).map(([day, d]) => (
        <path key={day} d={d} fill={COLOURS[day]} />
      ))}
    </svg>
  );
}

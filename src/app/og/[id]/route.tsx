import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { cardDate, isCardId, readCard, type VerdictCard } from "@/lib/verdict-card";

// Inter (SIL Open Font License, see assets/fonts). The renderer can't read
// woff2 and only comes with a regular weight.
const loadFonts = async () => {
  const font = (weight: 500 | 900) => readFile(join(process.cwd(), `assets/fonts/inter-latin-${weight}-normal.woff`));
  const [medium, black] = await Promise.all([font(500), font(900)]);
  return [
    { name: "Inter", data: medium, weight: 500 as const, style: "normal" as const },
    { name: "Inter", data: black, weight: 900 as const, style: "normal" as const },
  ];
};
let fonts: ReturnType<typeof loadFonts> | undefined;

const notFound = () => new Response("Not found", { status: 404 });

// A picture never changes under its address, so the CDN keeps it for as long
// as it can. It's drawn again only for a new region or after a deploy.
const CACHE = "public, max-age=31536000, s-maxage=31536000, immutable";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isCardId(id)) return notFound();

  let card: VerdictCard | null;
  try {
    card = await readCard(id);
  } catch {
    return new Response("Storage unavailable", { status: 503 });
  }
  if (!card) return notFound();

  return new ImageResponse(<Card card={card} />, {
    width: 1200,
    height: 630,
    fonts: await (fonts ??= loadFonts()),
    headers: { "Cache-Control": CACHE },
  });
}

// The home page's look. Everything is centred because some apps crop the
// picture to a square. Flat background: a gradient makes the PNG far bigger.
function Card({ card }: { card: VerdictCard }) {
  const shitsville = card.season === "Shitsville";
  return (
    <div
      style={{
        width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center",
        justifyContent: "space-between", padding: "44px 60px 38px", fontFamily: "Inter", fontWeight: 500,
        color: "#1f2937", backgroundColor: card.isGood ? "#fef6d8" : "#e8edf3",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ fontSize: 50, fontWeight: 900, letterSpacing: -1 }}>Can you beat Wellington today?</div>
        <div style={{ display: "flex", alignItems: "center", marginTop: 16, fontSize: 30, color: "#4b5563" }}>
          {cardDate(card)}
          <div
            style={{
              marginLeft: 20, padding: "7px 20px", borderRadius: 99, fontSize: 21, fontWeight: 900, letterSpacing: 2,
              backgroundColor: shitsville ? "#334155" : "#fde68a", color: shitsville ? "#f1f5f9" : "#92400e",
            }}
          >
            {`${card.season} season`.toUpperCase()}
          </div>
        </div>
      </div>

      <div style={{ fontSize: 270, lineHeight: 1, fontWeight: 900, letterSpacing: -8, color: card.isGood ? "#16a34a" : "#ef4444" }}>
        {card.isGood ? "NO" : "YES"}
      </div>

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ display: "flex" }}>
          {card.stats.map((stat) => (
            <div key={stat.label} style={{ display: "flex", alignItems: "center", margin: "0 26px", fontSize: 42, fontWeight: 900 }}>
              <Mark meets={stat.meets} />
              {stat.label === "Rain" ? `${stat.value} rain` : stat.label === "Wind" ? `${stat.value} wind` : stat.value}
            </div>
          ))}
        </div>
        <div style={{ marginTop: 20, fontSize: 27, color: "#4b5563" }}>canyoubeatwellington.nz</div>
      </div>
    </div>
  );
}

const Mark = ({ meets }: { meets: boolean }) => (
  <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke={meets ? "#16a34a" : "#ef4444"} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: 12 }}>
    <path d={meets ? "M20 6 9 17l-5-5" : "M18 6 6 18M6 6l12 12"} />
  </svg>
);

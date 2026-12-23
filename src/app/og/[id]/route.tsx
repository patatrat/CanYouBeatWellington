import { drawSaved } from "@/lib/og-image";
import { cardDate, isCardId, readCard, type VerdictCard } from "@/lib/verdict-card";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return drawSaved((await params).id, isCardId, readCard, (card) => <Card card={card} />);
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

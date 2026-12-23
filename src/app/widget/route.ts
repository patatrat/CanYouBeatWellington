import { getTodaysVerdict } from "@/lib/todays-verdict";
import { getVerdictLine } from "@/lib/verdict-line";
import { renderWidgetHtml } from "@/lib/widget-html";

// Embedded by other sites, so it must come from cache however busy they are:
// rebuilt at most hourly, plus after the daily cron's revalidatePath. It
// takes no input (anything read from the request would make it run per view).
export const revalidate = 3600;
export const dynamic = "force-static";

export async function GET() {
  const verdict = await getTodaysVerdict();
  const html = renderWidgetHtml(verdict.card, await getVerdictLine(verdict));
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}

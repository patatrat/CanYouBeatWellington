import { NextRequest, NextResponse } from 'next/server';
import { kv } from '@vercel/kv';
import { format, subDays } from 'date-fns';
import { isBearerAuthorized } from '@/lib/auth';
import { getTodaysNZTDate } from '@/lib/weather';
import { inboxStatsKey, summariseInboxStats } from '@/lib/inbox-stats';

// Who has been sending what to the bot's inbox over the last `days` NZ days
// (default 7, max 14): totals by sending server, and the top rows by server,
// activity type and outcome. Read-only. Same Bearer-token pattern as the
// other admin routes:
//
//   curl "https://canyoubeatwellington.nz/api/admin/inbox-stats?days=7" \
//     -H "Authorization: Bearer $ADMIN_SECRET"
export async function GET(req: NextRequest) {
  if (!process.env.ADMIN_SECRET) {
    return NextResponse.json({ error: 'ADMIN_SECRET not configured' }, { status: 503 });
  }
  if (!isBearerAuthorized(req.headers.get('authorization'), process.env.ADMIN_SECRET)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const days = Math.min(14, Math.max(1, Number(req.nextUrl.searchParams.get('days') ?? 7) || 7));
  const today = new Date(`${getTodaysNZTDate()}T12:00:00Z`);
  const dates = Array.from({ length: days }, (_, i) => format(subDays(today, i), 'yyyy-MM-dd'));
  const hashes = await Promise.all(dates.map((d) => kv.hgetall<Record<string, number>>(inboxStatsKey(d))));
  const rows = summariseInboxStats(hashes);

  const byHost = new Map<string, { total: number; rejected: number }>();
  for (const r of rows) {
    const h = byHost.get(r.host) ?? { total: 0, rejected: 0 };
    h.total += r.count;
    if (r.outcome !== 'ok') h.rejected += r.count;
    byHost.set(r.host, h);
  }

  return NextResponse.json({
    days,
    from: dates[dates.length - 1],
    to: dates[0],
    total: rows.reduce((t, r) => t + r.count, 0),
    hosts: [...byHost.entries()]
      .map(([host, v]) => ({ host, ...v }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 50),
    rows: rows.slice(0, 100),
  });
}

// src/lib/analytics.ts — Own, privacy-friendly visitor statistics for the admin dashboard.
//
// No cookies, no localStorage, no JavaScript, no third parties: the Worker counts page views
// on the server (src/middleware.ts). That is why no cookie banner or consent is needed.
//
// How a "bezoeker" is counted without cookies (same method as Plausible / Fathom):
//   hash = SHA-256(secret + date + IP address + browser) — shortened, the IP itself is never stored.
//   The same person on the same day gives the same hash → counted once per day.
//   Because the date is part of it, tomorrow's hash is different: people can't be followed
//   across days. The day's hashes are deleted at night (scheduler → rollupAnalytics) and only
//   the totals remain. Consequence: someone who comes back tomorrow counts as a visitor again.
//
// Tables (also in migrations/0009_analytics.sql; created here on first use):
//   analytics_visitors  today's hashes (+ mobile, first source, last seen + current page for
//                       "nu live") — deleted after the rollup
//
// Live visitors: every page view sets last_seen; an open page sends a tiny heartbeat
// (scripts/heartbeat.ts → /api/hb, nothing stored in the browser) so readers stay "live".
//   analytics_days      per day: unique visitors, of which on a phone
//   analytics_sources   per day: where visitors came from (Google, Instagram, direct…)
//   analytics_pages     per day: page views per page

import { createHash } from 'node:crypto';
import { d1Query } from './d1';
import { env } from './env';
import { tableColumns } from './schema';
import { addDays, todayIso } from './dates';

/** Totals are anonymous; still, nothing is kept longer than needed */
export const ANALYTICS_RETENTION_MONTHS = 25;

const DDL = [
  `CREATE TABLE IF NOT EXISTS analytics_visitors (day TEXT NOT NULL, hash TEXT NOT NULL, mobile INTEGER NOT NULL DEFAULT 0, source TEXT NOT NULL DEFAULT 'Direct', PRIMARY KEY (day, hash))`,
  `CREATE TABLE IF NOT EXISTS analytics_days (day TEXT PRIMARY KEY, visitors INTEGER NOT NULL DEFAULT 0, mobile INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS analytics_sources (day TEXT NOT NULL, source TEXT NOT NULL, visitors INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, source))`,
  `CREATE TABLE IF NOT EXISTS analytics_pages (day TEXT NOT NULL, path TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, path))`,
];

// Added later (live visitors): columns are added to an existing table when missing
const LIVE_COLUMNS: Record<string, string> = { last_seen: 'INTEGER NOT NULL DEFAULT 0', page: 'TEXT' };

let ensured: Promise<void> | null = null;
export function ensureAnalyticsTables(): Promise<void> {
  ensured ??= (async () => {
    for (const sql of DDL) await d1Query(sql);
    const cols = await tableColumns('analytics_visitors');
    for (const [name, type] of Object.entries(LIVE_COLUMNS)) {
      if (!cols.has(name)) await d1Query(`ALTER TABLE analytics_visitors ADD COLUMN ${name} ${type}`).catch(() => { /* added concurrently */ });
    }
  })().catch((e) => { ensured = null; throw e; });
  return ensured;
}

// ── Counting ───────────────────────────────────────────────────────────────

const BOT_UA = /bot|crawl|spider|slurp|preview|monitor|uptime|curl|wget|python|httpclient|axios|node-fetch|go-http|java\/|headless|lighthouse|pagespeed|facebookexternalhit|whatsapp|telegram|discord|skype|embedly|vercel|cloudflare|scan/i;

/** Should this request count as a page view? (called with the finished response) */
export function isCountable(request: Request, path: string, response: Response, isAdmin: boolean): boolean {
  if (isAdmin || request.method !== 'GET' || response.status !== 200) return false;
  if (path.startsWith('/admin') || path.startsWith('/api') || path.startsWith('/_')) return false;
  if (!(response.headers.get('content-type') || '').includes('text/html')) return false;
  const purpose = `${request.headers.get('sec-purpose') || ''} ${request.headers.get('purpose') || ''}`;
  if (/prefetch|prerender/i.test(purpose)) return false;
  const ua = request.headers.get('user-agent') || '';
  return ua.length > 10 && !BOT_UA.test(ua);
}

const SOURCES: Array<[RegExp, string]> = [
  [/(^|\.)google\./, 'Google'],
  [/(^|\.)instagram\.com$/, 'Instagram'],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, 'Facebook'],
  [/(^|\.)tiktok\.com$/, 'TikTok'],
  [/(^|\.)pinterest\./, 'Pinterest'],
  [/(^|\.)bing\.com$/, 'Bing'],
  [/(^|\.)duckduckgo\.com$/, 'DuckDuckGo'],
  [/(^|\.)(chatgpt\.com|openai\.com)$/, 'ChatGPT'],
  [/(^|\.)(t\.co|x\.com|twitter\.com)$/, 'X'],
  [/(^|\.)linkedin\.com$/, 'LinkedIn'],
  [/(^|\.)(mail\.google\.com|outlook\.|mailersend|mlsend)|^email$/, 'E-mail'],
];

/** Where did the visitor come from: ?utm_source, else the referring site, else "Direct" */
export function sourceOf(url: URL, referrer: string | null): string {
  const utm = url.searchParams.get('utm_source') || url.searchParams.get('ref');
  let host = '';
  try { host = referrer ? new URL(referrer).hostname.replace(/^www\./, '').toLowerCase() : ''; } catch { /* ignore */ }
  const ownHost = url.hostname.replace(/^www\./, '');
  const candidate = (utm || (host && host !== ownHost ? host : '')).toLowerCase().slice(0, 60);
  if (!candidate) return 'Direct';
  for (const [re, name] of SOURCES) if (re.test(candidate)) return name;
  if (/^(ig|insta)/.test(candidate)) return 'Instagram';
  if (/^(fb|facebook)/.test(candidate)) return 'Facebook';
  if (/^(mail|email|newsletter)/.test(candidate)) return 'E-mail';
  return candidate.replace(/^(m|l|lm)\./, '');
}

function secret(): string {
  return env('APP_SECRET') || createHash('sha256').update(`stats:${env('CLOUDFLARE_API_TOKEN') ?? 'dev'}`).digest('hex');
}

const visitorHash = (day: string, ip: string, ua: string) =>
  createHash('sha256').update(`${secret()}|${day}|${ip}|${ua}`).digest('base64url').slice(0, 22);
const nowSec = () => Math.floor(Date.now() / 1000);
const cleanPath = (path: string) => (path === '' ? '/' : path).slice(0, 120);

/** Records one page view. Never throws into the request (run via inBackground). */
export async function recordPageView(request: Request, url: URL, path: string, ip: string): Promise<void> {
  const day = todayIso();
  const ua = request.headers.get('user-agent') || '';
  const hash = visitorHash(day, ip, ua);
  const mobile = /Mobi|Android|iPhone|iPad/i.test(ua) ? 1 : 0;
  const page = cleanPath(path);
  await ensureAnalyticsTables();
  await Promise.all([
    // First view of the day stores the source (kept); every view refreshes "last seen" and the page
    d1Query(
      `INSERT INTO analytics_visitors (day, hash, mobile, source, last_seen, page) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (day, hash) DO UPDATE SET last_seen = excluded.last_seen, page = excluded.page`,
      [day, hash, mobile, sourceOf(url, request.headers.get('referer')), nowSec(), page],
    ),
    d1Query(
      `INSERT INTO analytics_pages (day, path, views) VALUES (?, ?, 1)
       ON CONFLICT (day, path) DO UPDATE SET views = views + 1`,
      [day, page],
    ),
  ]);
}

/** Heartbeat from an open page: only refreshes a visitor that a page view already created. */
export async function touchVisitor(request: Request, path: string, ip: string): Promise<void> {
  const day = todayIso();
  await ensureAnalyticsTables();
  await d1Query(
    'UPDATE analytics_visitors SET last_seen = ?, page = ? WHERE day = ? AND hash = ?',
    [nowSec(), cleanPath(path), day, visitorHash(day, ip, request.headers.get('user-agent') || '')],
  );
}

/** Seen within this many seconds = "nu live" (heartbeat every 30 s) */
export const LIVE_WINDOW_S = 90;

export interface LiveVisitors { count: number; mobile: number; pages: Array<{ path: string; visitors: number }>; sources: Array<{ source: string; visitors: number }> }

export async function liveVisitors(): Promise<LiveVisitors> {
  await ensureAnalyticsTables();
  const res = await d1Query('SELECT page, source, mobile FROM analytics_visitors WHERE last_seen >= ?', [nowSec() - LIVE_WINDOW_S]);
  const rows = (res.results || []) as Array<{ page: string | null; source: string; mobile: number }>;
  const tally = (key: (r: (typeof rows)[number]) => string) => {
    const m = new Map<string, number>();
    for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1]);
  };
  return {
    count: rows.length,
    mobile: rows.filter((r) => Number(r.mobile)).length,
    pages: tally((r) => r.page || '/').map(([path, visitors]) => ({ path, visitors })),
    sources: tally((r) => r.source).map(([source, visitors]) => ({ source, visitors })),
  };
}

/** Nightly (scheduler): turn earlier days' hashes into totals, delete the hashes, drop very old totals. */
export async function rollupAnalytics(): Promise<number> {
  await ensureAnalyticsTables();
  const today = todayIso();
  const due = await d1Query('SELECT COUNT(*) as n FROM analytics_visitors WHERE day < ?', [today]);
  const n = Number(due.results?.[0]?.n) || 0;
  if (n) {
    await d1Query(
      `INSERT INTO analytics_days (day, visitors, mobile)
       SELECT day, COUNT(*), SUM(mobile) FROM analytics_visitors WHERE day < ? GROUP BY day
       ON CONFLICT (day) DO UPDATE SET visitors = visitors + excluded.visitors, mobile = mobile + excluded.mobile`,
      [today],
    );
    await d1Query(
      `INSERT INTO analytics_sources (day, source, visitors)
       SELECT day, source, COUNT(*) FROM analytics_visitors WHERE day < ? GROUP BY day, source
       ON CONFLICT (day, source) DO UPDATE SET visitors = visitors + excluded.visitors`,
      [today],
    );
    await d1Query('DELETE FROM analytics_visitors WHERE day < ?', [today]);
  }
  const cutoff = new Date(); cutoff.setMonth(cutoff.getMonth() - ANALYTICS_RETENTION_MONTHS);
  const cut = cutoff.toISOString().slice(0, 10);
  for (const t of ['analytics_days', 'analytics_sources', 'analytics_pages']) {
    await d1Query(`DELETE FROM ${t} WHERE day < ?`, [cut]);
  }
  return n;
}

// ── Reading (dashboard) ────────────────────────────────────────────────────

export interface DayStat { day: string; visitors: number; mobile: number; views: number }
export interface VisitorStats {
  days: DayStat[];                               // the last `span` days, oldest first, gaps filled with 0
  today: DayStat;
  week: { visitors: number; views: number; prevVisitors: number };
  month: { visitors: number; views: number; mobileShare: number };
  pages: Array<{ path: string; views: number }>; // last 30 days
  sources: Array<{ source: string; visitors: number }>; // last 30 days
}

export async function visitorStats(span = 30): Promise<VisitorStats> {
  await ensureAnalyticsTables();
  const today = todayIso();
  const from = addDays(today, -(Math.max(span, 14) - 1));
  const [days, live, views, pages, sourcesOld, sourcesLive] = await Promise.all([
    d1Query('SELECT day, visitors, mobile FROM analytics_days WHERE day >= ?', [from]),
    d1Query('SELECT day, COUNT(*) as visitors, SUM(mobile) as mobile FROM analytics_visitors WHERE day >= ? GROUP BY day', [from]),
    d1Query('SELECT day, SUM(views) as views FROM analytics_pages WHERE day >= ? GROUP BY day', [from]),
    d1Query('SELECT path, SUM(views) as views FROM analytics_pages WHERE day >= ? GROUP BY path ORDER BY views DESC LIMIT 8', [addDays(today, -(span - 1))]),
    d1Query('SELECT source, SUM(visitors) as visitors FROM analytics_sources WHERE day >= ? GROUP BY source', [addDays(today, -(span - 1))]),
    d1Query('SELECT source, COUNT(*) as visitors FROM analytics_visitors WHERE day >= ? GROUP BY source', [addDays(today, -(span - 1))]),
  ]);

  const byDay = new Map<string, DayStat>();
  const get = (day: string) => byDay.get(day) ?? byDay.set(day, { day, visitors: 0, mobile: 0, views: 0 }).get(day)!;
  for (const r of [...(days.results || []), ...(live.results || [])] as any[]) {
    const d = get(r.day); d.visitors += Number(r.visitors) || 0; d.mobile += Number(r.mobile) || 0;
  }
  for (const r of (views.results || []) as any[]) get(r.day).views += Number(r.views) || 0;

  const series = (n: number, end = today) => Array.from({ length: n }, (_, i) => {
    const day = addDays(end, i - (n - 1));
    return byDay.get(day) ?? { day, visitors: 0, mobile: 0, views: 0 };
  });
  const sum = (list: DayStat[], k: keyof Omit<DayStat, 'day'>) => list.reduce((s, d) => s + d[k], 0);

  const all = series(span);
  const week = series(7);
  const prevWeek = series(7, addDays(today, -7));
  const monthVisitors = sum(all, 'visitors');

  const sources = new Map<string, number>();
  for (const r of [...(sourcesOld.results || []), ...(sourcesLive.results || [])] as any[]) {
    sources.set(r.source, (sources.get(r.source) ?? 0) + (Number(r.visitors) || 0));
  }

  return {
    days: all,
    today: all[all.length - 1],
    week: { visitors: sum(week, 'visitors'), views: sum(week, 'views'), prevVisitors: sum(prevWeek, 'visitors') },
    month: { visitors: monthVisitors, views: sum(all, 'views'), mobileShare: monthVisitors ? sum(all, 'mobile') / monthVisitors : 0 },
    pages: ((pages.results || []) as any[]).map((r) => ({ path: String(r.path), views: Number(r.views) || 0 })),
    sources: [...sources].map(([source, visitors]) => ({ source, visitors })).sort((a, b) => b.visitors - a.visitors).slice(0, 7),
  };
}

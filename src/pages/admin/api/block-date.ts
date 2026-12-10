import type { APIRoute } from 'astro';
import { blockDate, unblockDate } from '../../../lib/availability';
import { todayIso } from '../../../lib/dates';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

function isRealDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

/** Block or unblock one day: { date: 'YYYY-MM-DD', blocked: boolean } (admin calendar). */
export const POST: APIRoute = async ({ request }) => {
  const body = await request.json().catch(() => null);
  if (!isRealDate(body?.date) || typeof body.blocked !== 'boolean') {
    return json({ success: false, error: 'Ongeldige datum' }, 400);
  }
  if (body.date < todayIso()) return json({ success: false, error: 'Deze datum is voorbij' }, 400);
  try {
    await (body.blocked ? blockDate(body.date) : unblockDate(body.date));
    return json({ success: true, date: body.date, blocked: body.blocked });
  } catch (error) {
    console.error('[admin/block-date]', error);
    return json({ success: false, error: 'Opslaan mislukt' }, 500);
  }
};

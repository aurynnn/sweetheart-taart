import type { APIRoute } from 'astro';
import { blockDate, resetDate, setFreeSpots } from '../../../lib/availability';
import { todayIso } from '../../../lib/dates';
import { MAX_ORDERS_LIMIT } from '../../../lib/workSettings';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

function isRealDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

/**
 * Change one day (admin calendar):
 *   { date: 'YYYY-MM-DD', blocked: true }   close the day
 *   { date: 'YYYY-MM-DD', blocked: false }  back to the normal weekly schedule
 *   { date: 'YYYY-MM-DD', spots: 2 }        exactly this many places still free
 */
export const POST: APIRoute = async ({ request }) => {
  const body = await request.json().catch(() => null);
  if (!isRealDate(body?.date)) return json({ success: false, error: 'Ongeldige datum' }, 400);
  const { min, max } = MAX_ORDERS_LIMIT;
  const hasSpots = body.spots !== undefined;
  if (hasSpots && !(Number.isInteger(body.spots) && body.spots >= min && body.spots <= max)) {
    return json({ success: false, error: `Kies ${min} tot ${max} plaatsen` }, 400);
  }
  if (!hasSpots && typeof body.blocked !== 'boolean') return json({ success: false, error: 'Ongeldige keuze' }, 400);
  if (body.date < todayIso()) return json({ success: false, error: 'Deze datum is voorbij' }, 400);
  try {
    if (hasSpots) await setFreeSpots(body.date, body.spots);
    else await (body.blocked ? blockDate(body.date) : resetDate(body.date));
    return json({ success: true, date: body.date });
  } catch (error) {
    console.error('[admin/block-date]', error);
    return json({ success: false, error: 'Opslaan mislukt' }, 500);
  }
};

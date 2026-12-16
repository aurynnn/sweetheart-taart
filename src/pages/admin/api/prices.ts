import type { APIRoute } from 'astro';
import { DEFAULT_PRICES } from '../../../lib/catalog';
import { getPrices, savePrices } from '../../../lib/prices';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

export const GET: APIRoute = async () => json({ prices: await getPrices(), defaults: DEFAULT_PRICES });

export const POST: APIRoute = async ({ request }) => {
  const body = await request.json().catch(() => null);
  if (!body || typeof body.prices !== 'object') return json({ success: false, error: 'Geen prijzen ontvangen' }, 400);
  const prices = await savePrices(body.prices);
  return json({ success: true, prices });
};

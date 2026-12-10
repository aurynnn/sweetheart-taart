import type { APIRoute } from 'astro';
import { parsePatch, saveWorkSettings } from '../../../lib/workSettings';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

/** Saves only the given fields; answers with everything as it is now stored. */
export const POST: APIRoute = async ({ request }) => {
  const patch = parsePatch(await request.json().catch(() => null));
  if (!patch) return json({ success: false, error: 'Ongeldige waarde' }, 400);
  try {
    return json({ success: true, settings: await saveWorkSettings(patch) });
  } catch (error) {
    console.error('[admin/work-settings]', error);
    return json({ success: false, error: 'Opslaan mislukt' }, 500);
  }
};

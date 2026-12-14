// src/pages/admin/api/live-visitors.ts — "Nu live" for the dashboard (admin only via middleware).
import type { APIRoute } from 'astro';
import { liveVisitors } from '../../../lib/analytics';

export const GET: APIRoute = async () => {
  try {
    return new Response(JSON.stringify(await liveVisitors()), {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    console.error('[admin/api/live-visitors] failed:', err);
    return new Response(JSON.stringify({ error: 'unavailable' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
};

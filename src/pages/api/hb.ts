// src/pages/api/hb.ts — Heartbeat from an open page, for "nu live" in the dashboard.
// The body is just the page path. Nothing is stored in the browser and no new visitor is ever
// created here: it only refreshes the anonymous visitor row of today's page view (lib/analytics.ts).
import type { APIRoute } from 'astro';
import { touchVisitor } from '../../lib/analytics';
import { inBackground } from '../../lib/background';
import { clientIp, normalizePath } from '../../lib/auth';

const NO_CONTENT = () => new Response(null, { status: 204 });

export const POST: APIRoute = async ({ request, locals, clientAddress }) => {
  // Dev uses the live database; logged-in admins are never counted
  if (import.meta.env.DEV || (locals as any).admin) return NO_CONTENT();
  const raw = (await request.text().catch(() => '')).slice(0, 200).trim();
  if (!raw.startsWith('/') || raw.startsWith('//')) return NO_CONTENT();
  const path = normalizePath(raw.split(/[?#]/)[0]);
  if (path.startsWith('/admin') || path.startsWith('/api')) return NO_CONTENT();
  inBackground(locals, touchVisitor(request, path, clientIp(request, clientAddress)), 'analytics hb');
  return NO_CONTENT();
};

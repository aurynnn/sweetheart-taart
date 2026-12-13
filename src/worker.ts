// src/worker.ts — Cloudflare Worker entry: Astro handles the requests,
// the hourly cron trigger (wrangler.toml) runs the background jobs.
// /videos/* come here first (wrangler.toml) to get HTTP range support for Safari (src/lib/rangeAssets.ts).
import { handle } from '@astrojs/cloudflare/handler';
import { runScheduledJobs } from './lib/scheduler';
import { RANGE_PATHS, serveWithRanges } from './lib/rangeAssets';

type FetchArgs = Parameters<typeof handle>;

export default {
  fetch(request: FetchArgs[0], env: FetchArgs[1], ctx: FetchArgs[2]) {
    const { pathname } = new URL(request.url);
    const assets = (env as { ASSETS?: { fetch(r: Request | string): Promise<Response> } }).ASSETS;
    if (assets && RANGE_PATHS.some((p) => pathname.startsWith(p))) return serveWithRanges(request as unknown as Request, assets);
    return handle(request, env, ctx);
  },
  async scheduled(_controller: unknown, _env: unknown, ctx: { waitUntil(promise: Promise<unknown>): void }) {
    ctx.waitUntil(runScheduledJobs());
  },
};

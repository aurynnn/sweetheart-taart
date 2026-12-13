// src/lib/rangeAssets.ts — Serves the hero videos with HTTP range support.
//
// Safari (iPhone/iPad) only plays a <video> when the server answers "Range: bytes=…" with
// 206 Partial Content; otherwise it shows a play button instead of autoplaying. Cloudflare's
// static asset serving answers every range request with the whole file (200), so /videos/* go
// through the Worker first (wrangler.toml: assets.run_worker_first) and are sliced here.
// The files are small (≈0.5–1.1 MB), so slicing in memory is fine.

interface AssetsBinding { fetch(input: Request | string): Promise<Response> }

export const RANGE_PATHS = ['/videos/'];

/** Parses a single "bytes=start-end" range for a file of `size` bytes; null = not satisfiable. */
export function parseRange(header: string, size: number): { start: number; end: number } | null {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (m[1] === '' && m[2] === '')) return null;
  let start: number, end: number;
  if (m[1] === '') {
    // suffix range: the last N bytes
    const n = Number(m[2]);
    if (n === 0) return null;
    start = Math.max(0, size - n);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start >= size || start > end) return null;
  return { start, end };
}

export async function serveWithRanges(request: Request, assets: AssetsBinding): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
  // Fetch the whole file from the asset store (without the Range header)
  const asset = await assets.fetch(new Request(request.url, { method: 'GET' }));
  if (!asset.ok) return asset;

  const headers = new Headers(asset.headers);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Cache-Control', 'public, max-age=86400');
  const range = request.headers.get('Range');
  const body = await asset.arrayBuffer();
  const size = body.byteLength;

  if (!range) {
    headers.set('Content-Length', String(size));
    return new Response(request.method === 'HEAD' ? null : body, { status: 200, headers });
  }
  const r = parseRange(range, size);
  if (!r) {
    headers.set('Content-Range', `bytes */${size}`);
    headers.delete('Content-Length');
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', `bytes ${r.start}-${r.end}/${size}`);
  headers.set('Content-Length', String(r.end - r.start + 1));
  return new Response(request.method === 'HEAD' ? null : body.slice(r.start, r.end + 1), { status: 206, headers });
}

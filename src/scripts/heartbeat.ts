// src/scripts/heartbeat.ts — Tells the server "this page is still open" every 30 s while the
// tab is visible, so the dashboard can show live visitors. No cookies, no storage, no ids:
// the request only carries the page path (see src/pages/api/hb.ts and src/lib/analytics.ts).
const INTERVAL_MS = 30_000;
const MAX_BEATS = 60; // stop after ~30 minutes on one page

let beats = 0;
const beat = () => {
  if (document.visibilityState !== 'visible' || beats >= MAX_BEATS) return;
  beats++;
  const path = location.pathname;
  if (!navigator.sendBeacon?.('/api/hb', path)) {
    fetch('/api/hb', { method: 'POST', body: path, keepalive: true }).catch(() => {});
  }
};

setInterval(beat, INTERVAL_MS);
// Back to the tab after a while: say hello right away instead of waiting up to 30 s
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') beat(); });

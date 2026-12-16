// src/lib/prices.ts — The owner's prices (Admin → Prijzen), stored as JSON in app_settings['prices']
// (no migration needed). Missing or unreadable = the defaults in catalog.ts (DEFAULT_PRICES).
// The middleware applies them before every request (applyPrices), cached for 30 s per worker.

import { d1Query } from './d1';
import { applyPrices, cleanPrices, PRICES, type Prices } from './catalog';

const KEY = 'prices';
let cache: { at: number; value: Prices } | null = null;

export async function getPrices(): Promise<Prices> {
  if (cache && Date.now() - cache.at < 30_000) return cache.value;
  let value = cleanPrices(null);
  try {
    const res = await d1Query('SELECT value FROM app_settings WHERE key = ?', [KEY]);
    const raw = res.results?.[0]?.value;
    if (typeof raw === 'string') value = cleanPrices(JSON.parse(raw));
  } catch (err) {
    // Keep what was applied last (or the defaults) when the database can't be read
    console.warn('[prices] using last known prices:', (err as Error).message);
    value = cache?.value ?? { ...PRICES };
  }
  cache = { at: Date.now(), value };
  return value;
}

/** Loads the stored prices and applies them to the catalog. */
export async function loadPrices(): Promise<Prices> {
  const prices = await getPrices();
  applyPrices(prices);
  return prices;
}

export async function savePrices(raw: unknown): Promise<Prices> {
  const value = cleanPrices(raw);
  await d1Query('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)', [KEY, JSON.stringify(value)]);
  cache = { at: Date.now(), value };
  applyPrices(value);
  return value;
}

// src/lib/orderForm.ts — Is the Kerstcollectie on? The full aanvraag on /aanvraag is always open;
// 'kerst' additionally opens the short Kerstcollectie form on /kerst (the kransekage, KERST_PRODUCTS +
// KERST in catalog.ts). Then only the hero's "Bestellen" button leads to /kerst; every other button
// (header, menu, collection pages, footer, …) keeps going to /aanvraag. With 'standaard', /kerst
// redirects to /aanvraag. Switched in Admin → Instellingen → Bestelformulier.
// Stored in app_settings['order_form'] (no migration needed); missing = 'standaard'.

import { d1Query } from './d1';
import { KERST_PRODUCTS, PRODUCTS } from './catalog';

export type OrderForm = 'standaard' | 'kerst';

const KEY = 'order_form';
export const ORDER_FORMS: OrderForm[] = ['standaard', 'kerst'];

let cache: { at: number; value: OrderForm } | null = null;

export async function getOrderForm(): Promise<OrderForm> {
  // Local dev only: ORDER_FORM=kerst (or standaard) in .env tries a form without touching the
  // live setting (the dev server uses the real database). Ignored in production builds.
  const devForm = import.meta.env.DEV ? import.meta.env.ORDER_FORM : undefined;
  if (devForm === 'kerst' || devForm === 'standaard') return devForm;
  if (cache && Date.now() - cache.at < 30_000) return cache.value;
  let value: OrderForm = 'standaard';
  try {
    const res = await d1Query('SELECT value FROM app_settings WHERE key = ?', [KEY]);
    const raw = res.results?.[0]?.value;
    if (raw === 'kerst') value = 'kerst';
  } catch (err) {
    console.warn('[orderForm] using default:', (err as Error).message);
  }
  cache = { at: Date.now(), value };
  return value;
}

export async function saveOrderForm(value: OrderForm): Promise<void> {
  await d1Query('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)', [KEY, value]);
  cache = { at: Date.now(), value };
}

/** Product ids of each form's page: /aanvraag (PRODUCTS) and /kerst (KERST_PRODUCTS). */
export function productsFor(form: OrderForm): string[] {
  return (form === 'kerst' ? KERST_PRODUCTS : PRODUCTS).map((p) => p.id);
}

/** The page of each form: /aanvraag (full aanvraag) and /kerst (Kerstcollectie). */
export const FORM_PATHS: Record<OrderForm, string> = { standaard: '/aanvraag', kerst: '/kerst' };

/** May this visitor see the form that is switched off? A logged-in admin with ?voorbeeld,
 *  or anyone on the local dev server (no login needed there). */
export function mayPreview(ctx: { url: URL; locals: unknown }): boolean {
  const isAdmin = !!(ctx.locals as { admin?: unknown }).admin || import.meta.env.DEV;
  return isAdmin && ctx.url.searchParams.has('voorbeeld');
}

/** Redirect target for the switched-off form's page, keeping the query (e.g. ?product=…). */
export function otherFormUrl(url: URL, path: string): string {
  return path + url.search + url.hash;
}

/** Is the Kerstcollectie on (the /kerst form open, Christmas styling on the buttons and hero)? */
export async function kerstActive(): Promise<boolean> {
  return (await getOrderForm()) === 'kerst';
}

/** Where the site's "Bestellen" buttons go: always the full aanvraag. */
export const ORDER_PATH = FORM_PATHS.standaard;

/** The home hero's "Bestellen" button: /kerst while the Kerstcollectie is on, else /aanvraag. */
export async function heroOrderPath(): Promise<string> {
  return (await kerstActive()) ? FORM_PATHS.kerst : FORM_PATHS.standaard;
}

// src/lib/orderForm.ts — Which order form /aanvraag shows: the full aanvraag ('standaard')
// or the short Kerstcollectie form ('kerst', products in KERST_PRODUCTS in catalog.ts).
// Switched in Admin → Instellingen → Bestelformulier.
// Stored in app_settings['order_form'] (no migration needed); missing = 'standaard'.

import { d1Query } from './d1';
import { KERST_PRODUCTS, PRODUCTS } from './catalog';

export type OrderForm = 'standaard' | 'kerst';

const KEY = 'order_form';
export const ORDER_FORMS: OrderForm[] = ['standaard', 'kerst'];

let cache: { at: number; value: OrderForm } | null = null;

export async function getOrderForm(): Promise<OrderForm> {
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

/** Product ids a customer may order through the public form while `form` is active. */
export function productsFor(form: OrderForm): string[] {
  return (form === 'kerst' ? KERST_PRODUCTS : PRODUCTS).map((p) => p.id);
}

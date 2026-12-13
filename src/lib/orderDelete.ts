// src/lib/orderDelete.ts — Permanently delete one order (e.g. a test order) from the admin.
//
// Removes everything that belongs to it: the order row, its products, the review request,
// uploaded example photos (R2) and the Google Agenda event. The customer is removed too when
// this was their only order and they have no reminders, so a test order leaves nothing behind.
// For a real customer's GDPR erasure use eraseCustomer() in customers.ts instead (that keeps
// anonymised order rows for the bookkeeping).

import { d1Query } from './d1';
import { getOrder } from './orderRepo';
import { isUploadKey } from './catalog';
import { deleteObject } from './r2';
import { removeOrderEvents } from './googleCalendar';

export interface DeleteResult { deleted: boolean; customerRemoved: boolean }

/** Runs a statement on a table that may not exist yet (created on first use) */
async function optional(sql: string, params: unknown[]) {
  try { return await d1Query(sql, params); } catch { return null; }
}

export async function deleteOrder(id: string): Promise<DeleteResult> {
  const order = await getOrder(id);
  if (!order) return { deleted: false, customerRemoved: false };

  // 1. Example photos in storage
  const photos = order.items.map((i) => i.image).filter((k): k is string => !!k && isUploadKey(k));
  await Promise.all(photos.map((k) => deleteObject(k).catch((e) => console.warn('[deleteOrder] photo delete failed', k, e))));

  // 2. Google Agenda event (never throws)
  await removeOrderEvents([id]);

  // 3. The order and everything linked to it
  await d1Query('DELETE FROM order_items WHERE order_id = ?', [id]);
  await optional('DELETE FROM review_requests WHERE order_id = ?', [id]);
  await d1Query('DELETE FROM orders WHERE id = ?', [id]);

  // 4. The customer, when nothing else refers to them any more
  let customerRemoved = false;
  const customerId = order.customer?.id;
  if (customerId) {
    const others = await d1Query('SELECT COUNT(*) as n FROM orders WHERE customer_id = ?', [customerId]);
    const reminders = await optional('SELECT COUNT(*) as n FROM reminders WHERE customer_id = ?', [customerId]);
    const otherOrders = Number(others.results?.[0]?.n ?? 0);
    const reminderCount = Number(reminders?.results?.[0]?.n ?? 0);
    if (otherOrders === 0 && reminderCount === 0) {
      await d1Query('DELETE FROM customers WHERE id = ?', [customerId]);
      customerRemoved = true;
    }
  }
  return { deleted: true, customerRemoved };
}

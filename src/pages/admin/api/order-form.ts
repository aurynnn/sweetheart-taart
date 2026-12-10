import type { APIRoute } from 'astro';
import { ORDER_FORMS, getOrderForm, saveOrderForm, type OrderForm } from '../../../lib/orderForm';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

export const GET: APIRoute = async () => json({ form: await getOrderForm() });

export const POST: APIRoute = async ({ request }) => {
  const body = await request.json().catch(() => ({}));
  if (!ORDER_FORMS.includes(body?.form)) return json({ success: false, error: 'Onbekend formulier' }, 400);
  await saveOrderForm(body.form as OrderForm);
  return json({ success: true, form: body.form });
};

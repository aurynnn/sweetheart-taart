import type { APIRoute } from 'astro';
import { getAvailability } from '../../lib/availability';

export const GET: APIRoute = async ({ url }) => {
  const startDate = url.searchParams.get('startDate');
  const endDate = url.searchParams.get('endDate');
  const isoDate = /^\d{4}-\d{2}-\d{2}$/;
  if ((startDate && !isoDate.test(startDate)) || (endDate && !isoDate.test(endDate))) {
    return new Response(JSON.stringify({ error: 'Invalid date format' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const result = await getAvailability(startDate, endDate);

  return new Response(JSON.stringify(result), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};

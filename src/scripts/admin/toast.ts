// src/scripts/admin/toast.ts — Small toast notifications for the admin panel
// (uses the #toast-container rendered by AdminLayout).

export function toast(message: string, kind: 'ok' | 'error' = 'ok') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  if (kind === 'error') el.style.background = '#ef4444';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.animation = 'toastOut 0.2s ease forwards';
    setTimeout(() => el.remove(), 200);
  }, 6000);
}

export const STATUS_DONE: Record<string, string> = {
  approved: 'goedgekeurd',
  completed: 'voltooid',
  cancelled: 'geweigerd',
  pending: 'terug op in afwachting',
};

/** Asks for confirmation, then permanently deletes an order. Returns null when not deleted. */
export async function deleteOrderConfirmed(orderId: string, who = ''): Promise<{ customerRemoved: boolean } | null> {
  const label = who ? `${orderId} (${who})` : orderId;
  if (!confirm(`Aanvraag ${label} definitief verwijderen?\n\nDe aanvraag, de producten, voorbeeldfoto's en het agenda-item worden gewist. Dit kan niet ongedaan gemaakt worden.\n\nGebruik dit voor testbestellingen. Een echte bestelling die niet doorgaat zet je beter op "Annuleer".`)) return null;
  try {
    const res = await fetch('/api/orders', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.error || String(res.status));
    toast(`Aanvraag ${orderId} verwijderd${data.customerRemoved ? ' (en de klant, die geen andere aanvragen had)' : ''}`);
    return { customerRemoved: !!data.customerRemoved };
  } catch (e) {
    toast(`Verwijderen van ${orderId} mislukt: ${(e as Error).message}`, 'error');
    return null;
  }
}

/** PATCH a status and toast the result. Returns true on success. */
export async function updateStatus(orderId: string, status: string, { silent = false } = {}): Promise<boolean> {
  try {
    const res = await fetch('/api/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, status }),
    });
    if (!res.ok) throw new Error(String(res.status));
    const { emailed, to, reason, note } = await res.json();
    if (!silent) {
      const mailInfo = emailed ? ` · mail verstuurd naar ${to}` : reason ? ` · geen mail: ${reason}` : note ? ` · ${note}` : '';
      toast(`Aanvraag ${orderId} ${STATUS_DONE[status] ?? status}${mailInfo}`, emailed || !reason ? 'ok' : 'error');
    }
    return true;
  } catch {
    if (!silent) toast(`Bijwerken van ${orderId} mislukt. Probeer opnieuw.`, 'error');
    return false;
  }
}

// src/lib/workSettings.ts — Open weekdays, max orders per day and lead time
// (Admin → Beschikbaarheid → Werkuren). Every change is saved on its own: a save only touches
// the fields it was given, so nothing else can be reset by accident.
// Errors are thrown, never replaced by defaults: the admin must not see (and then save) made-up values.

import { d1Query } from './d1';

export interface WorkSettings {
  /** 0 (zondag) … 6 (zaterdag) */
  availableDays: number[];
  maxOrdersPerDay: number;
  leadTimeDays: number;
}

export interface WorkSettingsPatch {
  /** Only the weekdays to change: { 1: true, 0: false } */
  days?: Record<number, boolean>;
  maxOrdersPerDay?: number;
  leadTimeDays?: number;
}

export const MAX_ORDERS_LIMIT = { min: 1, max: 20 };
export const LEAD_TIME_LIMIT = { min: 0, max: 60 };
const DEFAULT_DAYS = [1, 2, 3, 4, 5, 6];
const DEFAULT_MAX_ORDERS = 3;

export async function getWorkSettings(): Promise<WorkSettings> {
  const [schedule, lead] = await Promise.all([
    d1Query('SELECT day_of_week, enabled, max_orders FROM recurring_schedule ORDER BY day_of_week'),
    d1Query("SELECT value FROM app_settings WHERE key = 'lead_time_days'"),
  ]);
  const rows = schedule.results ?? [];
  const open = rows.filter((r) => Number(r.enabled) === 1);
  return {
    // Same defaults as getAvailability() while nothing was ever saved
    availableDays: rows.length ? open.map((r) => Number(r.day_of_week)) : DEFAULT_DAYS,
    maxOrdersPerDay: Number((open.at(-1) ?? rows[0])?.max_orders) || DEFAULT_MAX_ORDERS,
    leadTimeDays: parseInt(String(lead.results?.[0]?.value ?? '0'), 10) || 0,
  };
}

const isInt = (v: unknown, { min, max }: { min: number; max: number }) =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

/** Checks untrusted input; null when anything in it is invalid or nothing is left to save. */
export function parsePatch(input: any): WorkSettingsPatch | null {
  if (!input || typeof input !== 'object') return null;
  const patch: WorkSettingsPatch = {};
  if (input.days !== undefined) {
    if (!input.days || typeof input.days !== 'object') return null;
    const entries = Object.entries(input.days);
    if (!entries.length || !entries.every(([d, on]) => /^[0-6]$/.test(d) && typeof on === 'boolean')) return null;
    patch.days = input.days;
  }
  if (input.maxOrdersPerDay !== undefined) {
    if (!isInt(input.maxOrdersPerDay, MAX_ORDERS_LIMIT)) return null;
    patch.maxOrdersPerDay = input.maxOrdersPerDay;
  }
  if (input.leadTimeDays !== undefined) {
    if (!isInt(input.leadTimeDays, LEAD_TIME_LIMIT)) return null;
    patch.leadTimeDays = input.leadTimeDays;
  }
  return Object.keys(patch).length ? patch : null;
}

export async function saveWorkSettings(patch: WorkSettingsPatch): Promise<WorkSettings> {
  if (patch.days || patch.maxOrdersPerDay !== undefined) {
    // Make sure all 7 weekdays have a row (existing rows are left alone)
    const current = await getWorkSettings();
    await d1Query(
      `INSERT OR IGNORE INTO recurring_schedule (day_of_week, enabled, max_orders) VALUES ${Array(7).fill('(?, ?, ?)').join(', ')}`,
      [0, 1, 2, 3, 4, 5, 6].flatMap((d) => [d, current.availableDays.includes(d) ? 1 : 0, current.maxOrdersPerDay])
    );
  }
  if (patch.days) {
    for (const on of [true, false]) {
      const days = Object.keys(patch.days).map(Number).filter((d) => patch.days![d] === on);
      if (!days.length) continue;
      await d1Query(
        `UPDATE recurring_schedule SET enabled = ? WHERE day_of_week IN (${days.map(() => '?').join(', ')})`,
        [on ? 1 : 0, ...days]
      );
    }
  }
  if (patch.maxOrdersPerDay !== undefined) {
    await d1Query('UPDATE recurring_schedule SET max_orders = ?', [patch.maxOrdersPerDay]);
  }
  if (patch.leadTimeDays !== undefined) {
    await d1Query("INSERT OR REPLACE INTO app_settings (key, value) VALUES ('lead_time_days', ?)", [String(patch.leadTimeDays)]);
  }
  return getWorkSettings();
}

/**
 * The departures board's rules (views/DeparturesBoard.tsx), kept apart from the page so they can be tested:
 * day labels, the countdown on the flaps and the status of each row.
 */
import type { CalendarEntry } from './items';

export const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const dayDiff = (t: number, now: number) => Math.round((startOfDay(t) - startOfDay(now)) / 864e5);

export function dayLabel(t: number, now: number) {
  const n = dayDiff(t, now);
  const date = new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  if (n <= 0) return ['Today', date];
  if (n === 1) return ['Tomorrow', date];
  if (n < 7) return [new Date(t).toLocaleDateString('en-GB', { weekday: 'long' }), new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })];
  if (n < 14) return ['Next week', date];
  return [`In ${Math.round(n / 7)} weeks`, date];
}

/** Countdown on the flaps: "00:18" (hours:minutes) today, "2D 04H" within a week, "12 DAYS" later. */
export function countdown(e: Pick<CalendarEntry, 't' | 'dateOnly'>, now: number): [string, string] {
  if (e.dateOnly) {
    const n = dayDiff(e.t, now);
    return n <= 0 ? ['TODAY', 'Out today'] : [`${n} ${n === 1 ? 'DAY' : 'DAYS'}`, n === 1 ? 'Out tomorrow' : 'Until it is out'];
  }
  const mins = Math.max(0, Math.round((e.t - now) / 60000));
  if (mins < 24 * 60) return [`${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`, 'Hours : minutes'];
  const d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60);
  return d < 7 ? [`${d}D ${String(h).padStart(2, '0')}H`, 'Days and hours'] : [`${d} DAYS`, 'Until it is out'];
}

export type Status = 'Finale' | 'Premiere' | 'Boarding' | 'On time';
/** Finale (last episode) and Premiere (a season starts) win; otherwise Boarding when it is out today. */
export function status(e: Pick<CalendarEntry, 't' | 'kind' | 'last'>, now: number): Status {
  if (e.kind === 'ep' && e.last) return 'Finale';
  if (e.kind === 'start') return 'Premiere';
  if (dayDiff(e.t, now) <= 0) return 'Boarding';
  return 'On time';
}


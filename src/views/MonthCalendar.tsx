/**
 * Departures as a real month calendar: Monday to Sunday, today ringed, every release and new episode on its
 * day in its room's colour. Tap a day to see what lands then. ‹ › step through the months.
 */
import { useMemo, useState } from 'react';
import { TYPES } from '../data/constants';
import { upcomingText, type CalendarEntry } from '../data/items';
import type { ItemType } from '../data/types';
import { ROOMS } from '../rooms';
import { href } from '../router';
import { cn } from '../ui/kit';

const colorOf = (t: ItemType) => ROOMS.find(r => r.types.includes(t))?.light || 'var(--color-amber)';
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const timeOf = (e: CalendarEntry) => (e.dateOnly ? 'All day' : new Date(e.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }));

export function MonthCalendar({ entries }: { entries: CalendarEntry[] }) {
  const today = new Date();
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [picked, setPicked] = useState<string>(() => dayKey(today));

  const byDay = useMemo(() => {
    const m = new Map<string, CalendarEntry[]>();
    entries.forEach(e => { const k = dayKey(new Date(e.t)); m.set(k, [...(m.get(k) || []), e]); });
    return m;
  }, [entries]);

  // six rows at most, starting on the Monday on or before the 1st
  const first = new Date(month);
  const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Math.ceil((((first.getDay() + 6) % 7) + daysInMonth) / 7) * 7;
  const days = Array.from({ length: cells }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });

  const step = (n: number) => setMonth(m => new Date(m.getFullYear(), m.getMonth() + n, 1));
  const inMonthCount = entries.filter(e => { const d = new Date(e.t); return d.getMonth() === month.getMonth() && d.getFullYear() === month.getFullYear(); }).length;
  const pickedList = byDay.get(picked) || [];
  const pickedDate = days.find(d => dayKey(d) === picked) || today;
  // an empty day shows what comes next after it instead
  const after = new Date(pickedDate.getFullYear(), pickedDate.getMonth(), pickedDate.getDate() + 1).getTime();
  const list = pickedList.length ? pickedList : entries.filter(e => e.t >= after).slice(0, 5);
  const navBtn = 'grid h-10 w-10 cursor-pointer place-items-center rounded-[9px] border border-white/[0.07] bg-white/[0.03] font-mono text-lg text-text hover:bg-white/[0.07] pointer-coarse:h-11 pointer-coarse:w-11';

  return (
    <section aria-label="Calendar">
      <div className="flex items-center gap-2 pb-3">
        <h2 className="m-0 min-w-0 flex-1 font-mono text-[13px] font-bold uppercase tracking-[0.2em] text-amber sm:text-[15px]">
          {month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
          <span className="ml-2 block text-[11px] font-semibold tracking-[0.14em] text-muted sm:inline">{inMonthCount ? `${inMonthCount} coming` : 'nothing yet'}</span>
        </h2>
        <button type="button" className={cn(navBtn, 'w-auto px-3 text-[11px] font-bold uppercase tracking-[0.16em] pointer-coarse:w-auto')} onClick={() => { setMonth(new Date(today.getFullYear(), today.getMonth(), 1)); setPicked(dayKey(today)); }}>Today</button>
        <button type="button" aria-label="Previous month" className={navBtn} onClick={() => step(-1)}>‹</button>
        <button type="button" aria-label="Next month" className={navBtn} onClick={() => step(1)}>›</button>
      </div>

      <div className="grid grid-cols-7 gap-1 pb-1 text-center font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
        {WEEK.map(w => <div key={w} className="py-1">{w}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map(d => {
          const k = dayKey(d), list = byDay.get(k) || [];
          const out = d.getMonth() !== month.getMonth();
          const isToday = k === dayKey(today), isPicked = k === picked;
          return (
            <button key={k} type="button" onClick={() => setPicked(k)} aria-pressed={isPicked}
              aria-label={`${d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}${list.length ? `, ${list.length} coming` : ''}`}
              className={cn('relative flex min-h-[52px] cursor-pointer flex-col items-stretch gap-1 rounded-lg border p-1 text-left align-top sm:min-h-[88px] sm:p-1.5',
                out ? 'border-transparent bg-transparent text-muted/40' : 'border-[#17171d] bg-[#0d0d12] text-text',
                isToday ? 'border-amber shadow-[inset_0_0_0_1px_var(--color-amber)]' : isPicked ? 'border-[#3a3a46] bg-[#14141b]' : 'hover:border-[#2a2a33]')}>
              <span className={cn('self-center font-mono text-[11px] font-bold sm:self-start sm:pl-0.5', isToday ? 'text-amber' : 'text-muted')}>{d.getDate()}</span>
              {/* phone: coloured dots; wider screens: the titles */}
              {list.length > 0 && (
                <span className="flex flex-wrap justify-center gap-0.5 sm:hidden">
                  {list.slice(0, 4).map((e, j) => <span key={j} className="h-1.5 w-1.5 rounded-full" style={{ background: colorOf(e.it.type) }} />)}
                </span>
              )}
              <span className="hidden min-w-0 flex-col gap-0.5 sm:flex">
                {list.slice(0, 3).map((e, j) => (
                  <span key={j} className="truncate border-l-2 pl-1 text-[10.5px] font-medium leading-tight text-text" style={{ borderColor: colorOf(e.it.type) }}>{e.it.title}</span>
                ))}
                {list.length > 3 && <span className="px-1 text-[11px] text-muted">+{list.length - 3} more</span>}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 rounded-[14px] border border-[#1d1d25] bg-[#0d0d12] px-3 py-3 sm:px-4">
        <h3 className="m-0 mb-2 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
          {pickedDate.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}{!pickedList.length && (list.length ? ': nothing, next up' : ': nothing')}
        </h3>
        {list.length ? (
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {list.map((e, i) => (
              <li key={i}>
                <a href={href('item', e.it.id)} className="flex min-h-11 items-center gap-3 rounded-lg px-1 py-1.5 text-text no-underline hover:bg-white/[0.03]">
                  {e.it.cover
                    ? <img src={e.it.cover} alt="" loading="lazy" className="h-12 w-8 shrink-0 rounded-[3px] object-cover" />
                    : <span aria-hidden="true" className="h-12 w-8 shrink-0 rounded-[3px] bg-raised" />}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{e.it.title}</span>
                    <span className="block truncate text-[13px] text-muted">{!pickedList.length && `${new Date(e.t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · `}{upcomingText(e)}</span>
                  </span>
                  <span className="shrink-0 text-right text-[12px] text-muted">
                    <span className="block font-semibold" style={{ color: colorOf(e.it.type) }}>{TYPES[e.it.type].label}</span>{timeOf(e)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        ) : <p className="m-0 text-sm text-muted">Nothing scheduled. Release dates of your movies and games, and new episodes of running shows, land here.</p>}
      </div>
    </section>
  );
}

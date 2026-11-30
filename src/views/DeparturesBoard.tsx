/**
 * The trophy room's Departures tab as one airport board: the next departure with a live countdown,
 * Arrivals (what came out and waits for you: new episodes and chapters) and the Departures board
 * (everything coming, by day, the room as the gate), or the month in the same style.
 * The clock and countdown tick once a minute, only while this tab is open.
 */
import { useEffect, useState } from 'react';
import { newCount, newItems, upcomingEntries, upcomingText, type CalendarEntry } from '../data/items';
import type { Item } from '../data/types';
import { useStoreVersion } from '../data/store';
import { href } from '../router';
import { cn } from '../ui/kit';
import { MonthCalendar } from './MonthCalendar';
import { itemLine } from '../components/ItemCard';

const GATE: Record<Item['type'], { name: string; c: string }> = {
  movie: { name: 'Cinema', c: '#F5B544' }, game: { name: 'Games', c: '#5B8CFF' },
  series: { name: 'Living', c: '#A77BFF' }, anime: { name: 'Living', c: '#A77BFF' }, manga: { name: 'Reading', c: '#FFD66B' },
};
const AMBER = '#F5B544';

/** Split-flap characters (the app's .flap tiles, which flip in when their text changes). */
function Flap({ text, className, color }: { text: string; className?: string; color?: string }) {
  return (
    <span aria-hidden="true" className={cn('inline-flex gap-[2px]', className)}>
      {[...text.toUpperCase()].map((c, i) => (
        <span key={`${i}${c}`} className="flap" style={{ animationDelay: `${i * 35}ms`, color }}>{c === ' ' ? ' ' : c}</span>
      ))}
    </span>
  );
}

/** The time, ticking on the minute while the board is open. */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let t = 0;
    const tick = () => { setNow(Date.now()); t = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50); };
    t = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    return () => clearTimeout(t);
  }, []);
  return now;
}

const hhmm = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const dayDiff = (t: number, now: number) => Math.round((startOfDay(t) - startOfDay(now)) / 864e5);

function dayLabel(t: number, now: number) {
  const n = dayDiff(t, now);
  const date = new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  if (n <= 0) return ['Today', date];
  if (n === 1) return ['Tomorrow', date];
  if (n < 7) return [new Date(t).toLocaleDateString('en-GB', { weekday: 'long' }), new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })];
  if (n < 14) return ['Next week', date];
  return [`In ${Math.round(n / 7)} weeks`, date];
}

/** Countdown on the flaps: "00:18" (hours:minutes) today, "2D 04H" within a week, "12 DAYS" later. */
function countdown(e: CalendarEntry, now: number): [string, string] {
  if (e.dateOnly) {
    const n = dayDiff(e.t, now);
    return n <= 0 ? ['TODAY', 'Out today'] : [`${n} ${n === 1 ? 'DAY' : 'DAYS'}`, n === 1 ? 'Out tomorrow' : 'Until it is out'];
  }
  const mins = Math.max(0, Math.round((e.t - now) / 60000));
  if (mins < 24 * 60) return [`${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`, 'Hours : minutes'];
  const d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60);
  return d < 7 ? [`${d}D ${String(h).padStart(2, '0')}H`, 'Days and hours'] : [`${d} DAYS`, 'Until it is out'];
}

function status(e: CalendarEntry, now: number): { text: string; cls: string } {
  if (e.kind === 'ep' && e.last) return { text: 'Finale', cls: 'text-[#ff7a59]' };
  if (e.kind === 'start') return { text: 'Premiere', cls: 'text-amber' };
  if (dayDiff(e.t, now) <= 0) return { text: 'Boarding', cls: 'text-[#5ee08a] motion-safe:animate-pulse' };
  return { text: 'On time', cls: 'text-muted' };
}

function Cover({ item, className }: { item: Item; className?: string }) {
  const g = GATE[item.type];
  return item.cover
    ? <img src={item.cover} alt="" loading="lazy" className={cn('shrink-0 rounded-md object-cover', className)} />
    : <span aria-hidden="true" className={cn('shrink-0 rounded-md', className)} style={{ background: `linear-gradient(160deg, color-mix(in oklab, ${g.c} 70%, #fff), color-mix(in oklab, ${g.c} 25%, #000))` }} />;
}

function NextDeparture({ e, now }: { e: CalendarEntry; now: number }) {
  const g = GATE[e.it.type];
  const [cd, unit] = countdown(e, now);
  const when = e.dateOnly ? new Date(e.t).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) : `${dayDiff(e.t, now) <= 0 ? 'today' : new Date(e.t).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })} ${hhmm(e.t)}`;
  return (
    <a href={href('item', e.it.id)} className="mt-4 grid grid-cols-[64px_1fr] items-center gap-x-4 gap-y-3 rounded-2xl border p-3.5 text-text no-underline sm:grid-cols-[88px_1fr_auto] sm:p-4"
      style={{ borderColor: `color-mix(in oklab, ${g.c} 35%, #1d1d25)`, background: `linear-gradient(90deg, color-mix(in oklab, ${g.c} 18%, #0d0d12), #0d0d12 65%)` }}>
      <Cover item={e.it} className="aspect-[2/3] w-16 shadow-[0_10px_24px_#000a] sm:w-[88px]" />
      <div className="min-w-0">
        <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.22em]" style={{ color: g.c }}>
          <i aria-hidden="true" className="h-1.5 w-1.5 rounded-full motion-safe:animate-pulse" style={{ background: g.c, boxShadow: `0 0 10px ${g.c}` }} />
          Next departure · Gate {g.name}
        </div>
        <div className="mt-1.5 truncate font-display text-[19px] font-bold sm:text-2xl">{e.it.title}</div>
        <div className="truncate text-[13px] text-muted sm:text-sm">{upcomingText(e)} · {when}</div>
      </div>
      <div className="col-span-2 flex items-center gap-3 sm:col-span-1 sm:block sm:text-right">
        <span className="sr-only">{unit}: {cd}</span>
        <Flap text={cd} className="text-[18px] sm:text-[24px]" />
        <div aria-hidden="true" className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.18em] text-muted sm:mt-1.5">{unit}</div>
      </div>
    </a>
  );
}

function Arrivals({ items }: { items: Item[] }) {
  return (
    <div className="-mx-1 mt-3.5 flex gap-2.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]" role="list" aria-label="Arrivals: new for you">
      {items.map(it => {
        const g = GATE[it.type], n = newCount(it);
        return (
          <a key={it.id} role="listitem" href={href('item', it.id)}
            className="grid w-[230px] shrink-0 grid-cols-[42px_1fr] items-center gap-2.5 rounded-[14px] border border-[#1d1d25] bg-[#0d0d12] p-2.5 text-text no-underline hover:border-[#2d2d38]">
            <Cover item={it} className="aspect-[2/3] w-[42px]" />
            <span className="min-w-0">
              <b className="block truncate text-[13.5px] font-semibold">{it.title}</b>
              <span className="block truncate text-[12px] text-muted">{itemLine(it)}</span>
              <span className="mt-1 inline-block rounded-full px-2 py-px font-mono text-[11px] font-bold tracking-[0.06em] text-[#0b0b10]" style={{ background: g.c }}>
                +{n > 99 ? '99' : n} {it.type === 'manga' ? 'CH' : 'EP'}
              </span>
            </span>
          </a>
        );
      })}
    </div>
  );
}

function Board({ entries, now }: { entries: CalendarEntry[]; now: number }) {
  const days: { key: string; label: string[]; list: CalendarEntry[] }[] = [];
  entries.forEach(e => {
    const key = new Date(e.t).toDateString();
    const last = days[days.length - 1];
    if (last && last.key === key) last.list.push(e); else days.push({ key, label: dayLabel(e.t, now), list: [e] });
  });
  if (!entries.length) return <p className="m-0 mt-6 px-1 text-center text-sm text-muted">Nothing scheduled. Release dates of your movies and games, and new episodes of running shows, land here.</p>;
  return (
    <table className="mt-3 w-full border-collapse">
      <thead className="max-sm:hidden">
        <tr className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-muted">
          <th className="px-2.5 pb-2 text-left font-semibold">Time</th><th className="px-2.5 pb-2 text-left font-semibold">Title</th>
          <th className="px-2.5 pb-2 text-left font-semibold">Gate</th><th className="px-2.5 pb-2 text-right font-semibold">Status</th>
        </tr>
      </thead>
      {days.map(d => (
        <tbody key={d.key}>
          <tr><td colSpan={4} className="px-2.5 pb-1.5 pt-4 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-amber">
            {d.label[0]}<span className="ml-2 text-muted">{d.label[1]}</span>
          </td></tr>
          {d.list.map((e, i) => {
            const g = GATE[e.it.type], st = status(e, now);
            const go = () => { location.hash = href('item', e.it.id); };
            return (
              <tr key={i} onClick={go} className="cursor-pointer border-t border-[#17171d] hover:bg-white/[0.025]">
                <td className="w-0 whitespace-nowrap px-2.5 py-2.5 align-middle">
                  <span className="sr-only">{e.dateOnly ? 'All day' : hhmm(e.t)}</span>
                  <Flap text={e.dateOnly ? '--:--' : hhmm(e.t)} className="text-[12px] sm:text-[13px]" />
                </td>
                <td className="max-w-0 px-2.5 py-2.5 align-middle">
                  <a href={href('item', e.it.id)} onClick={ev => ev.stopPropagation()} className="block min-h-11 py-0.5 text-text no-underline sm:min-h-0">
                    <b className="flex items-center gap-2 truncate font-mono text-[13px] font-bold uppercase tracking-[0.04em] text-[#f3ead2] sm:text-[14px]">
                      <i aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full sm:hidden" style={{ background: g.c, boxShadow: `0 0 8px ${g.c}` }} />
                      <span className="truncate">{e.it.title}</span>
                    </b>
                    <span className="block truncate text-[12.5px] text-muted">{upcomingText(e)}</span>
                  </a>
                </td>
                <td className="w-0 whitespace-nowrap px-2.5 py-2.5 align-middle max-sm:hidden">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: g.c }}>
                    <i aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ background: g.c, boxShadow: `0 0 8px ${g.c}` }} />{g.name}
                  </span>
                </td>
                <td className={cn('w-0 whitespace-nowrap px-2.5 py-2.5 text-right align-middle font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] sm:text-[11px]', st.cls)}>{st.text}</td>
              </tr>
            );
          })}
        </tbody>
      ))}
    </table>
  );
}

export function DeparturesBoard() {
  useStoreVersion();
  const now = useNow();
  const entries = upcomingEntries().filter(e => e.dateOnly ? startOfDay(e.t) >= startOfDay(now) : e.t > now).slice(0, 60);
  const arrived = newItems();
  const [view, setView] = useState<'board' | 'month'>(() => (localStorage.getItem('afterglow.calView') === 'month' ? 'month' : 'board'));
  const pick = (v: 'board' | 'month') => { setView(v); localStorage.setItem('afterglow.calView', v); };
  return (
    <section aria-label="Departures" className="rounded-[22px] border border-[#1c1c22] bg-[#09090c] p-3.5 shadow-[inset_0_1px_0_#ffffff0a,inset_0_0_70px_#000] sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0"><span className="sr-only">Departures</span><Flap text="Departures" className="text-[13px] sm:text-[16px]" color={AMBER} /></h2>
        <div className="flex items-center gap-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
          <span className="max-sm:hidden">{new Date(now).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
          <span className="sr-only">Time {hhmm(now)}</span>
          <Flap text={hhmm(now)} className="text-[13px] sm:text-[15px]" />
        </div>
      </div>

      {entries[0] && <NextDeparture e={entries[0]} now={now} />}

      {arrived.length > 0 && (
        <>
          <h3 className="m-0 mt-5 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-muted">Arrivals<span className="ml-2 text-text">{arrived.length}</span></h3>
          <Arrivals items={arrived} />
        </>
      )}

      <div className="mt-5 flex items-center justify-between gap-3">
        <div role="group" aria-label="View" className="inline-flex rounded-xl border border-white/[0.07] bg-white/[0.03] p-1">
          {([['board', 'Departures'], ['month', 'Month']] as const).map(([v, l]) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => pick(v)}
              className={cn('min-h-9 cursor-pointer rounded-[9px] px-3.5 font-mono text-[11.5px] font-bold uppercase tracking-[0.16em] transition-colors pointer-coarse:min-h-11',
                view === v ? 'bg-amber text-[#1a1206]' : 'text-muted hover:text-text')}>
              {l}{v === 'board' && <span className="ml-1.5 opacity-70">{entries.length}</span>}
            </button>
          ))}
        </div>
      </div>

      {view === 'board' ? <Board entries={entries} now={now} /> : <div className="mt-3"><MonthCalendar entries={entries} /></div>}
    </section>
  );
}

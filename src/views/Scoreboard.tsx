/**
 * The trophy room's scoreboard: one board in one language. Matte black with a faint dot grid, every
 * number in lit 5×7 dot-matrix digits in its room's light colour, this year or all time.
 * Trophy level ring, six stat tiles, the rooms as glowing bars, a most-played leaderboard and the
 * year day by day. Dated history: episode and chapter logs, trophy dates, finish dates.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { allTrophyStats, hoursOf } from '../data/items';
import { dayActivity, dayKey, scoreNumbers, streak, topActivity } from '../data/stats';
import { store, useStoreVersion } from '../data/store';
import { progress } from '../data/trophies';
import type { Item } from '../data/types';
import { href } from '../router';
import { cn, Num } from '../ui/kit';
import { RecapSheet } from './Recap';

const C = { cinema: '#F5B544', games: '#5B8CFF', living: '#E2876A', reading: '#FFD66B', trophies: '#5EEAD4', white: '#E9E4DA' };
const TIER_DOT: Record<string, string> = { platinum: '#bfe9ff', gold: '#f5c451', silver: '#d7dbe0', bronze: '#c98a5a' };

/* ---------- 5×7 dot-matrix digits ---------- */

const FONT: Record<string, string[]> = {
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'], 1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'], 3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'], 5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'], 7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'], 9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
};

/** A number in lit dots (unlit dots faintly behind), sized by height. Screen readers get the plain number. */
function Dots({ value, color, className }: { value: number; color: string; className?: string }) {
  const text = Math.round(value).toLocaleString('en');
  const chars = [...text];
  const width = chars.reduce((a, c) => a + (c === ',' ? 3 : 6), -1);
  const cells: React.ReactElement[] = [];
  let x = 0;
  chars.forEach((ch, ci) => {
    if (ch === ',') {
      cells.push(<circle key={`c${ci}`} cx={x + 1} cy={6.5} r={0.42} fill={color} />);
      x += 3;
      return;
    }
    FONT[ch].forEach((row, y) => [...row].forEach((b, i) => cells.push(
      <circle key={`${ci}-${y}-${i}`} cx={x + i + 0.5} cy={y + 0.5} r={b === '1' ? 0.42 : 0.36} fill={color} opacity={b === '1' ? 1 : 0.08} />,
    )));
    x += 6;
  });
  return (
    <span className={cn('inline-block', className)}>
      <span className="sr-only">{text}</span>
      <svg viewBox={`0 0 ${width} 7`} aria-hidden="true" className="h-full w-auto" style={{ filter: `drop-shadow(0 0 3px ${color}99)` }}>{cells}</svg>
    </span>
  );
}

/* ---------- numbers ---------- */

function useNumbers(year: number | 'all') {
  const n = scoreNumbers(store.all(), year);
  return { ...n, hoursSub: `${n.gamesPlayed} games · all time` };
}

/* ---------- parts ---------- */

function Cell({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('relative overflow-hidden rounded-2xl border border-[#1d1d25] bg-[#0d0d12] p-4', className)}>
      <h3 className="m-0 mb-3 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-muted">{title}</h3>
      {children}
    </section>
  );
}

function Stat({ label, value, color, sub }: { label: string; value: number; color: string; sub: React.ReactNode }) {
  return (
    <div className="rounded-[14px] border border-[#1d1d25] bg-[#0b0b10] px-3.5 py-3">
      <div className="flex items-center gap-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.18em] text-muted">
        <i aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />{label}
      </div>
      <Dots value={value} color={color} className="mt-2.5 h-[30px] sm:h-[34px]" />
      <div className="mt-2 text-[12px] text-muted">{sub}</div>
    </div>
  );
}

const plus = (n: number, color: string, what = 'this month') => n > 0 ? <><b className="font-semibold" style={{ color }}>+{n.toLocaleString('en')}</b> {what}</> : <>Nothing new {what}</>;

function Level() {
  const s = allTrophyStats();
  const r = 50, len = 2 * Math.PI * r;
  const lit = Math.round((s.level.pct / 100) * 20);
  return (
    <Cell title="Trophy level">
      <div className="flex items-center gap-5">
        <svg viewBox="0 0 120 120" className="h-[104px] w-[104px] shrink-0 sm:h-[118px] sm:w-[118px]" aria-hidden="true">
          <circle cx="60" cy="60" r={r} fill="none" stroke="#14231f" strokeWidth="10" />
          <circle cx="60" cy="60" r={r} fill="none" stroke={C.trophies} strokeWidth="10" strokeLinecap="round"
            strokeDasharray={len} strokeDashoffset={len * (1 - s.level.pct / 100)} transform="rotate(-90 60 60)" style={{ filter: `drop-shadow(0 0 6px ${C.trophies}aa)` }} />
        </svg>
        <div className="min-w-0">
          <Dots value={s.level.level} color={C.trophies} className="h-[52px]" />
          <div className="mt-2 text-[13px] text-muted">{s.pts.toLocaleString('en')} points · {(s.level.need - s.level.into).toLocaleString('en')} to level {s.level.level + 1}</div>
        </div>
      </div>
      <div aria-hidden="true" className="mt-3 flex gap-[3px]">
        {Array.from({ length: 20 }, (_, i) => (
          <i key={i} className="h-2 flex-1 rounded-[2px]" style={i < lit ? { background: C.trophies, boxShadow: `0 0 8px ${C.trophies}80` } : { background: '#1a2a27' }} />
        ))}
      </div>
      <div className="mt-3.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-semibold text-muted">
        {(['platinum', 'gold', 'silver', 'bronze'] as const).map(t => (
          <span key={t} className="inline-flex items-center gap-1.5">
            <i aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: TIER_DOT[t], boxShadow: `0 0 6px ${TIER_DOT[t]}` }} />
            <b className="font-semibold text-text">{s.counts[t].toLocaleString('en')}</b> {t}
          </span>
        ))}
      </div>
    </Cell>
  );
}

/** Each room as one glowing bar: finished (full light), in progress (half), planned (dim). */
function Rooms() {
  const by = (types: Item['type'][]) => {
    const list = types.flatMap(t => store.all(t));
    return { done: list.filter(i => i.status === 'done').length, going: list.filter(i => i.status === 'active' || i.status === 'paused').length, later: list.filter(i => i.status === 'planned').length, total: list.length };
  };
  const games = store.all('game');
  const lists = games.filter(g => g.trophies?.length);
  const trophies = {
    done: lists.filter(g => g.trophies!.some(t => t.tier === 'platinum' && t.done)).length,
    going: lists.filter(g => { const p = progress(g.trophies); return p.done > 0 && p.done < p.total; }).length,
    later: lists.filter(g => progress(g.trophies).done === 0).length,
    total: lists.length,
  };
  const rows = [
    { id: 'cinema', name: 'Cinema', c: C.cinema, ...by(['movie']) },
    { id: 'games', name: 'Games', c: C.games, ...by(['game']) },
    { id: 'living', name: 'Living', c: C.living, ...by(['series', 'anime']) },
    { id: 'reading', name: 'Books', c: C.reading, ...by(['manga']) },
    { id: 'trophies', name: 'Trophies', c: C.trophies, ...trophies },
  ];
  const max = Math.max(1, ...rows.map(r => r.done + r.going + r.later));
  const h = (n: number) => `${(n / max) * 100}%`;
  return (
    <Cell title="Your rooms">
      <div className="grid h-[180px] grid-cols-5 gap-2.5">
        {rows.map(r => (
          <a key={r.id} href={href(r.id)} className="group flex min-w-0 flex-col justify-end gap-1.5 text-text no-underline"
            aria-label={`${r.name}: ${r.total} in total, ${r.done} finished, ${r.going} in progress, ${r.later} planned`}>
            <div className="flex min-h-0 flex-1 flex-col justify-end">
              <div className="flex flex-col-reverse gap-[2px] overflow-hidden rounded-md transition-[filter] group-hover:brightness-125" style={{ height: h(r.done + r.going + r.later) }}>
                {r.done > 0 && <i className="block" style={{ flexGrow: r.done, background: r.c, boxShadow: `0 0 10px ${r.c}80` }} />}
                {r.going > 0 && <i className="block opacity-55" style={{ flexGrow: r.going, background: r.c }} />}
                {r.later > 0 && <i className="block opacity-20" style={{ flexGrow: r.later, background: r.c }} />}
              </div>
            </div>
            <div className="text-center text-[13px] font-semibold tabular-nums">{r.total.toLocaleString('en')}</div>
            <div className="truncate text-center text-[11px] text-muted">{r.name}</div>
          </a>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-muted">
        {([['Finished', 1], ['In progress', 0.55], ['Planned', 0.2]] as const).map(([l, o]) => (
          <span key={l} className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="h-1.5 w-2.5 rounded-[2px] bg-[#e9e4da]" style={{ opacity: o }} />{l}</span>
        ))}
      </div>
    </Cell>
  );
}

function MostPlayed() {
  const top = store.all('game').filter(g => (hoursOf(g) || 0) > 0).sort((a, b) => hoursOf(b)! - hoursOf(a)!).slice(0, 5);
  const max = top.length ? hoursOf(top[0])! : 1;
  return (
    <Cell title="Most played">
      {top.length ? (
        <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
          {top.map((g, i) => (
            <li key={g.id}>
              <a href={href('item', g.id)} className="grid grid-cols-[22px_1fr_auto] items-center gap-x-2.5 gap-y-1 rounded-lg text-text no-underline hover:bg-white/[0.03] pointer-coarse:py-1">
                <Dots value={i + 1} color={C.games} className="h-4" />
                <span className="truncate text-[13.5px] font-semibold">{g.title}</span>
                <span className="font-mono text-[12px] font-semibold" style={{ color: C.games }}>{Math.round(hoursOf(g)!).toLocaleString('en')} h</span>
                <span aria-hidden="true" className="col-start-2 col-end-4 h-1.5 overflow-hidden rounded-full bg-[#141a2a]">
                  <i className="block h-full rounded-full" style={{ width: `${(hoursOf(g)! / max) * 100}%`, background: `linear-gradient(90deg, #2d4fb8, ${C.games})`, boxShadow: `0 0 10px ${C.games}80` }} />
                </span>
              </a>
            </li>
          ))}
        </ol>
      ) : <p className="m-0 text-sm text-muted">Playtime comes from Steam and PlayStation, or enter it on a game.</p>}
    </Cell>
  );
}

/** Days in a row with something logged: a small flame that burns brighter the longer it runs. */
function Streak({ days }: { days: number }) {
  const hot = days >= 7;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ff8a3d55] bg-[#ff8a3d14] py-1 pl-2 pr-2.5 font-semibold text-[#ffb27a]"
      style={hot ? { boxShadow: '0 0 14px #ff8a3d44' } : undefined} title="Days in a row with an episode, chapter, trophy or movie">
      <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" style={{ filter: `drop-shadow(0 0 ${hot ? 5 : 3}px #ff8a3d)` }}>
        <path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2.5 1.2-4 2.5-5 .2 2 1 3 2 3.2C11 8.5 11 5 12 2z" fill="#ff8a3d" />
        <path d="M12 21a2.6 2.6 0 0 1-2.6-2.6c0-1.6 1.3-2.6 2.6-4.4 1.3 1.8 2.6 2.8 2.6 4.4A2.6 2.6 0 0 1 12 21z" fill="#ffd66b" />
      </svg>
      <Num value={days} /> {days === 1 ? 'day' : 'days'} in a row
    </span>
  );
}

/** One square per day, lit in the colour of what you did most that day. */
function YearGrid({ year }: { year: number | 'all' }) {
  const v = useStoreVersion();
  const days = useMemo(() => {
    const end = year === 'all' ? new Date() : new Date(year, 11, 31);
    const start = year === 'all' ? new Date(end.getFullYear(), end.getMonth(), end.getDate() - 364) : new Date(year, 0, 1);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); // weeks start on Monday
    const acts = dayActivity(store.all());
    const key = dayKey;
    const out: { date: Date; act?: { watched: number; read: number; trophies: number; movies: number }; future: boolean; outside: boolean }[] = [];
    const today = new Date();
    for (const d = new Date(start); d <= end || out.length % 7; d.setDate(d.getDate() + 1)) {
      out.push({ date: new Date(d), act: acts.get(key(d)), future: d > today, outside: year !== 'all' && d.getFullYear() !== year });
    }
    return out;
  }, [year, v]);
  const colour = { watched: C.living, read: C.reading, trophies: C.games, movies: C.cinema };
  const total = (a?: { watched: number; read: number; trophies: number; movies: number }) => (a ? a.watched + a.read + a.trophies + a.movies : 0);
  const peak = Math.max(1, ...days.map(d => total(d.act)));
  const active = days.filter(d => total(d.act) > 0 && !d.outside).length;
  const run = useMemo(() => streak(dayActivity(store.all())), [v]);
  // phones scroll the grid: open it at the newest weeks
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = scroller.current; if (el) el.scrollLeft = el.scrollWidth; }, [year]);
  return (
    <Cell title="Your year, day by day" className="mt-3.5">
      <div ref={scroller} className="-mx-1 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
        <div className="grid w-max grid-flow-col grid-rows-[repeat(7,11px)] gap-[3px] sm:w-full sm:auto-cols-fr sm:grid-rows-[repeat(7,auto)]" role="img"
          aria-label={`${active} active days ${year === 'all' ? 'in the last year' : `in ${year}`}`}>
          {days.map(d => {
            const n = total(d.act);
            let style: React.CSSProperties | undefined;
            if (n > 0 && !d.outside) {
              const top = topActivity(d.act!);
              const k = Math.min(1, 0.3 + (n / peak) * 0.9);
              style = { background: colour[top], opacity: k, boxShadow: n >= peak * 0.7 ? `0 0 6px ${colour[top]}` : undefined };
            }
            return <i key={d.date.toISOString()} className={cn('block h-[11px] w-[11px] rounded-[3px] sm:aspect-square sm:h-auto sm:w-full sm:max-w-4', !style && (d.outside || d.future ? 'bg-transparent' : 'bg-[#15151c]'))} style={style}
              title={n && !d.outside ? `${d.date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: ${[d.act!.watched && `${d.act!.watched} ep.`, d.act!.read && `${d.act!.read} ch.`, d.act!.trophies && `${d.act!.trophies} trophies`, d.act!.movies && 'a movie'].filter(Boolean).join(', ')}` : undefined} />;
          })}
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-muted">
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          {run.current > 0 && <Streak days={run.current} />}
          <span>{active ? `${active} active day${active === 1 ? '' : 's'}` : 'Episodes, chapters, trophies and movies light up their day as you log them.'}{run.best > 1 && ` · best run ${run.best} days`}</span>
        </span>
        <span className="flex flex-wrap gap-3">
          {([['Watched', colour.watched], ['Read', colour.read], ['Trophies', colour.trophies], ['Movies', colour.movies]] as const).map(([l, c]) => (
            <span key={l} className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="h-2 w-2 rounded-[2px]" style={{ background: c }} />{l}</span>
          ))}
        </span>
      </div>
    </Cell>
  );
}

export function Scoreboard() {
  useStoreVersion();
  const now = new Date().getFullYear();
  const [year, setYear] = useState<number | 'all'>(now);
  const n = useNumbers(year);
  const when = year === 'all' ? 'all time' : `in ${year}`;
  // the recap is for the year that is ending; in January still the one just ended
  const recapYear = new Date().getMonth() === 0 ? now - 1 : now;
  const [recap, setRecap] = useState(false);
  return (
    <section aria-label="Scoreboard" className="rounded-[22px] border border-[#1b1b22] bg-[#08080b] bg-[radial-gradient(#ffffff08_1px,transparent_1.2px)] bg-[length:14px_14px] p-3.5 shadow-[inset_0_1px_0_#ffffff0a,inset_0_0_60px_#000] sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="m-0 flex items-center gap-2.5 font-mono text-[12px] font-semibold uppercase tracking-[0.32em] text-[#e9e4da]">
          <i aria-hidden="true" className="h-2 w-2 rounded-full bg-[#ff4d4d] shadow-[0_0_10px_#ff4d4d] motion-safe:animate-pulse" />Scoreboard
        </h2>
        <div className="flex flex-wrap items-center justify-end gap-2">
        <button type="button" onClick={() => setRecap(true)}
          className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-[#e2876a55] bg-[linear-gradient(135deg,#e2876a2a,#f5b5441f)] px-3.5 text-[12.5px] font-semibold text-[#fbeee7] shadow-[0_0_18px_#e2876a22] transition-[transform,border-color] duration-150 hover:border-[#e2876aaa] active:scale-[0.97] pointer-coarse:min-h-11">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l2.2 5.6L20 9l-4.5 3.8L17 19l-5-3.2L7 19l1.5-6.2L4 9l5.8-.4z" /></svg>
          Your {recapYear}
        </button>
        <div role="group" aria-label="Period" className="inline-flex rounded-xl border border-white/[0.07] bg-white/[0.03] p-1">
          {([now, 'all'] as const).map(y => (
            <button key={y} type="button" aria-pressed={year === y} onClick={() => setYear(y)}
              className={cn('min-h-9 cursor-pointer rounded-[9px] px-3 text-[12px] font-semibold transition-colors pointer-coarse:min-h-11', year === y ? 'bg-[#e9e4da] text-ink' : 'text-muted hover:text-text')}>
              {y === 'all' ? 'All time' : y}
            </button>
          ))}
        </div>
        </div>
      </div>
      <RecapSheet open={recap} onClose={() => setRecap(false)} year={recapYear} />

      <div className="grid gap-3.5 lg:grid-cols-[1.1fr_2fr]">
        <Level />
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <Stat label="Hours played" value={n.hours} color={C.games} sub={n.hoursSub} />
          <Stat label="Episodes" value={n.episodes} color={C.living} sub={plus(n.episodesMonth, C.living)} />
          <Stat label="Chapters" value={n.chapters} color={C.reading} sub={plus(n.chaptersMonth, C.reading)} />
          <Stat label="Movies seen" value={n.movies} color={C.cinema} sub={plus(n.moviesMonth, C.cinema)} />
          <Stat label="Platinum" value={n.platinum} color={C.trophies} sub={plus(n.platinumMonth, C.trophies)} />
          <Stat label="Finished" value={n.finished} color={C.white} sub={`${n.finished.toLocaleString('en')} ${n.finished === 1 ? 'thing' : 'things'} ${when}`} />
        </div>
      </div>

      <div className="mt-3.5 grid gap-3.5 md:grid-cols-2">
        <Rooms />
        <MostPlayed />
      </div>

      <YearGrid year={year} />
    </section>
  );
}

/**
 * The display case without 3D (after Nightshelf's vitrine): platinum cups on lit glass shelves, the game's
 * cover as the medal on each base, a plaque that names the cup you touch. Phones get this by default (no
 * WebGL running, so no battery drain); devices without WebGL get it too. Tap a cup once to light it, twice
 * to open the game. More than two shelves fold away behind "Show the whole case".
 */
import { useLayoutEffect, useRef, useState } from 'react';
import type { Item } from '../data/types';
import { href } from '../router';
import { cn } from '../ui/kit';

const ROWS = 2;
const touch = () => matchMedia('(hover: none)').matches;
const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function Cup({ id }: { id: number }) {
  return (
    <svg className="block h-full w-full" viewBox="0 0 64 80" aria-hidden="true">
      <defs>
        <linearGradient id={`fcm${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#7fb7c4" /><stop offset=".28" stopColor="#f2fbff" /><stop offset=".5" stopColor="#a9d2dc" /><stop offset=".78" stopColor="#e4fbff" /><stop offset="1" stopColor="#6e9fae" />
        </linearGradient>
        <linearGradient id={`fcb${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#1d1712" /><stop offset=".5" stopColor="#3a2c22" /><stop offset="1" stopColor="#18120e" />
        </linearGradient>
      </defs>
      <path d="M15 4h34v12a17 17 0 0 1 -34 0z" fill={`url(#fcm${id})`} />
      <path d="M15 7H8a6.5 6.5 0 0 0 8.5 10.5M49 7h7a6.5 6.5 0 0 1 -8.5 10.5" fill="none" stroke={`url(#fcm${id})`} strokeWidth="3" strokeLinecap="round" />
      <path d="M28.5 32h7l2 9h-11z" fill={`url(#fcm${id})`} />
      <rect x="18" y="41" width="28" height="6" rx="2.5" fill={`url(#fcm${id})`} />
      <rect x="8" y="48" width="48" height="31" rx="4" fill={`url(#fcb${id})`} />
      <path d="M20 6h5v10a9 9 0 0 0 3 6.5" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export interface FlatCup { item: Item; at?: string | null }

/** `idle`: what the plaque shows while no cup is lit (the "View in 3D" switch); without it, a hint to point at a cup. */
export function FlatCase({ cups, footer, idle }: { cups: FlatCup[]; footer?: React.ReactNode; idle?: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false), [many, setMany] = useState(false), [clamp, setClamp] = useState(0);
  const [lit, setLit] = useState<number | null>(null), [hover, setHover] = useState<number | null>(null);

  useLayoutEffect(() => {
    const fit = () => {
      const el = box.current, first = el?.firstElementChild as HTMLElement | null;
      if (!el || !first) return;
      const rowH = first.offsetHeight + parseFloat(getComputedStyle(el).rowGap || '0');
      setMany(new Set([...el.children].map(x => (x as HTMLElement).offsetTop)).size > ROWS);
      setClamp(ROWS * rowH);
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [cups.length]);
  useLayoutEffect(() => { setLit(null); setOpen(false); }, [cups]);

  const fresh = Date.now() - 14 * 864e5;
  const shown = hover ?? lit;
  const say = shown != null ? cups[shown] : null;

  return (
    <section aria-label="Display case" className="fcase relative overflow-hidden rounded-xl border border-line px-3 pb-4 pt-6 sm:px-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-[12%] top-0 h-[3px] rounded-b bg-[linear-gradient(90deg,transparent,#bff5ec,transparent)] shadow-[0_0_22px_6px_rgba(94,234,212,.3)]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[4] bg-[linear-gradient(115deg,transparent_18%,rgba(255,255,255,.05)_24%,transparent_30%,transparent_62%,rgba(255,255,255,.035)_66%,transparent_70%)]" />

      <div aria-live="polite" className={cn('relative z-[5] mx-auto mb-4 flex min-h-9 w-fit max-w-full items-center justify-center gap-2.5 rounded-lg border bg-[linear-gradient(180deg,#2a2018,#18120d)] px-4 py-1.5 text-center text-[12.5px] text-muted shadow-[inset_0_1px_0_rgba(255,255,255,.06),0_8px_20px_rgba(0,0,0,.35)] transition-colors',
        say ? 'border-room-trophies/50' : 'border-line')}>
        {say ? (
          <span key={say.item.id} className="fcase-say flex min-w-0 items-center gap-2.5">
            <b className="truncate font-display text-[13.5px] font-semibold text-text">{say.item.title}</b>
            {say.at && <span className="shrink-0 text-[11.5px] text-room-trophies">Platinum {day(say.at)}</span>}
          </span>
        ) : cups.length ? (idle ?? (touch() ? 'Tap a cup' : 'Point at a cup')) : 'No platinum here yet. The case is waiting.'}
      </div>

      <div ref={box} onMouseLeave={() => setHover(null)}
        className={cn('fcase-items relative grid justify-center gap-x-1.5', many && !open && 'fcase-clamped')}
        style={{ '--clamp': `${clamp}px` } as React.CSSProperties}>
        {cups.map(({ item, at }, i) => (
          <a key={item.id} href={href('item', item.id)} aria-label={item.title} style={{ '--i': Math.min(i, 30) } as React.CSSProperties}
            className={cn('fcase-cup relative flex flex-col items-center justify-end text-inherit no-underline outline-none', at && Date.parse(at) > fresh && 'fresh', lit === i && 'lit')}
            onMouseOver={() => { if (!touch()) setHover(i); }} onFocus={() => setHover(i)}
            onClick={e => { if (touch() && lit !== i) { e.preventDefault(); setLit(i); try { navigator.vibrate?.(8); } catch { /* no vibration */ } } }}>
            <span aria-hidden="true" className="fcase-spot" />
            <span className="fcase-trophy relative mb-1 block">
              <Cup id={i} />
              <span className="fcase-medal absolute left-1/2 -translate-x-1/2 overflow-hidden rounded-md bg-raised">{item.cover && <img src={item.cover} alt="" loading="lazy" draggable={false} className="absolute inset-0 h-full w-full object-cover" />}</span>
            </span>
          </a>
        ))}
      </div>

      {many && (
        <button type="button" onClick={e => { const sec = e.currentTarget.closest('section'); setOpen(o => { if (o) sec?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return !o; }); }}
          className="relative z-[5] mx-auto mt-3.5 block min-h-10 cursor-pointer rounded-full border border-line bg-surface/90 px-4 text-[13px] font-semibold text-room-trophies hover:bg-raised">
          {open ? 'Show less' : `Show the whole case (${cups.length})`}
        </button>
      )}
      {footer}
    </section>
  );
}

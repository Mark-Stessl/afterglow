import { useEffect, useRef, useState } from 'react';
import { allTrophyStats } from '../data/items';
import { store, useStoreVersion } from '../data/store';
import type { Item } from '../data/types';
import { ROOMS, type Room } from '../rooms';
import { href } from '../router';
import { cn } from '../ui/kit';
import { itemLine } from './ItemCard';
import { ROOM_SCENE } from './RoomScenes';

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;

/** What a room's card says: how much is in it, and what you are on right now. */
function roomInfo(room: Room): { count: string; now: { title: string; line: string; cover?: string } | null } {
  if (room.id === 'trophies') {
    const s = allTrophyStats();
    return {
      count: plural(s.counts.platinum, 'platinum', 'platinum'),
      now: s.earned ? { title: `Level ${s.level.level}`, line: `${(s.level.need - s.level.into).toLocaleString('en')} to level ${s.level.level + 1}` } : null,
    };
  }
  const items = room.types.flatMap(t => store.all(t));
  const count = room.id === 'cinema' ? plural(items.length, 'movie', 'movies')
    : room.id === 'games' ? plural(items.length, 'game', 'games')
    : room.id === 'living' ? plural(items.length, 'show', 'shows')
    : plural(items.length, 'manga', 'manga');
  const pick = (list: Item[]) => list.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))[0];
  const it = pick(items.filter(i => i.status === 'active')) || pick(items.filter(i => i.status === 'planned'));
  return { count, now: it ? { title: it.title, line: itemLine(it), cover: it.cover } : null };
}

function RoomCard({ room }: { room: Room }) {
  const Scene = ROOM_SCENE[room.id];
  const info = roomInfo(room);
  return (
    <a href={href(room.id)} style={{ ['--c' as string]: room.light }}
      className="group relative block overflow-hidden rounded-[18px] border bg-[#0e0d14] text-text no-underline transition-[transform,border-color] duration-300 ease-[cubic-bezier(.23,1,.32,1)] [border-color:color-mix(in_oklab,var(--c)_22%,#1e1d27)] hover:-translate-y-1 hover:[border-color:color-mix(in_oklab,var(--c)_55%,#1e1d27)]">
      <div className="relative aspect-[4/5] overflow-hidden [background:radial-gradient(120%_70%_at_50%_100%,color-mix(in_oklab,var(--c)_26%,#0e0d14)_0%,#0e0d14_70%)]">
        <div className="absolute inset-0 transition-transform duration-500 ease-[cubic-bezier(.23,1,.32,1)] group-hover:scale-[1.04]"><Scene /></div>
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[42%] bg-[linear-gradient(transparent,#0e0d14_92%)]" />
        <span className="absolute left-3.5 top-3.5 rounded-full px-2.5 py-1 text-[12px] font-semibold text-[#0e0d14]" style={{ background: 'var(--c)' }}>{info.count}</span>
      </div>
      <div className="relative -mt-16 px-4 pb-4">
        <div className="flex items-center gap-2 font-display text-[19px] font-semibold">
          <i aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: 'var(--c)', boxShadow: '0 0 10px var(--c)' }} />
          {room.name}
        </div>
        <div className="mt-0.5 text-[13px] text-muted">{room.holds}</div>
        <div className="mt-3 flex min-h-[54px] items-center gap-2.5 rounded-xl border border-white/[0.05] bg-white/[0.03] p-2">
          {info.now ? (
            <>
              {info.now.cover
                ? <img src={info.now.cover} alt="" loading="lazy" className="h-9 w-[26px] shrink-0 rounded object-cover" />
                : <span aria-hidden="true" className="h-9 w-[26px] shrink-0 rounded" style={{ background: 'linear-gradient(160deg, color-mix(in oklab, var(--c) 70%, #fff), color-mix(in oklab, var(--c) 30%, #000))' }} />}
              <div className="min-w-0">
                <b className="block truncate text-[12.5px] font-medium text-text">{info.now.title}</b>
                <span className="block truncate text-[11.5px] text-muted">{info.now.line}</span>
              </div>
            </>
          ) : <span className="px-1 text-[12px] text-muted">Nothing going on yet</span>}
        </div>
      </div>
    </a>
  );
}

/**
 * Flat overview: one illustrated card per room, with how much is inside and what you are on.
 * Wide screens: five in a row. Phones and tablets: one card at a time with the next one peeking;
 * swipe (snapping one by one) or tap. Also the fallback while the 3D house loads.
 */
export function Building() {
  useStoreVersion();
  const row = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);
  // phones: every card follows the finger. The nearer it is to the middle, the bigger, brighter and sharper;
  // worked out per frame from the scroll position (no transitions, so it never lags behind the swipe).
  const frame = useRef(0);
  const paint = () => {
    frame.current = 0;
    const el = row.current;
    if (!el) return;
    const wide = matchMedia('(min-width: 1024px)').matches;
    const mid = el.scrollLeft + el.clientWidth / 2;
    let best = 0, bestD = Infinity;
    [...el.children].forEach((node, i) => {
      const li = node as HTMLElement;
      if (wide) { li.style.transform = li.style.opacity = li.style.filter = ''; return; }
      const d = Math.abs(li.offsetLeft + li.offsetWidth / 2 - mid) / (li.offsetWidth + 16);
      if (d < bestD) { bestD = d; best = i; }
      const k = Math.min(1, d);
      li.style.transform = `scale(${1 - 0.1 * k})`;
      li.style.opacity = String(1 - 0.5 * k);
      li.style.filter = k > 0.02 ? `blur(${(3 * k).toFixed(2)}px)` : '';
    });
    setActive(a => (a === best ? a : best));
  };
  const onScroll = () => { if (!frame.current) frame.current = requestAnimationFrame(paint); };
  useEffect(() => {
    paint();
    addEventListener('resize', onScroll);
    return () => { removeEventListener('resize', onScroll); cancelAnimationFrame(frame.current); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (i: number) => {
    const el = row.current, card = el?.children[i] as HTMLElement | undefined;
    if (el && card) el.scrollTo({ left: card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2, behavior: 'smooth' });
  };
  // Taps on phones: right after a swipe the row is still gliding, and a phone spends the first tap on
  // stopping it, so no click arrives. Read the tap from the finger instead, so it always counts.
  // A side card glides to the middle; the card in the middle opens its room.
  const tap = useRef<{ x: number; y: number; t: number } | null>(null);
  const handled = useRef(false);
  const narrow = () => !matchMedia('(min-width: 1024px)').matches;
  const choose = (i: number) => {
    if (i === active) location.hash = href(ROOMS[i].id);
    else go(i);
  };
  return (
    <nav aria-label="Rooms" className="mx-auto w-full max-w-6xl">
      <ul ref={row} onScroll={onScroll}
        className="-mx-5 m-0 flex list-none snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-[calc((100vw-min(76vw,340px))/2)] py-2 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
        {ROOMS.map((room, i) => (
          // phones: the card in the middle is sharp, the ones beside it sit back, smaller and blurred
          <li key={room.id} className="w-[76vw] max-w-[340px] shrink-0 snap-center snap-always will-change-transform lg:w-auto lg:max-w-none lg:will-change-auto"
            onPointerDown={e => { if (e.pointerType !== 'mouse') tap.current = { x: e.clientX, y: e.clientY, t: performance.now() }; }}
            onPointerUp={e => {
              const t = tap.current; tap.current = null;
              if (!t || !narrow() || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 10 || performance.now() - t.t > 600) return;
              handled.current = true;
              choose(i);
            }}
            onClickCapture={e => {
              // the tap was already handled from the finger; on phones a side card glides in instead of opening
              if (handled.current) { handled.current = false; e.preventDefault(); return; }
              if (narrow() && i !== active) { e.preventDefault(); go(i); }
            }}>
            <RoomCard room={room} />
          </li>
        ))}
      </ul>
      {/* where you are in the row (phones and tablets) */}
      <div className="mt-3 flex justify-center lg:hidden" role="group" aria-label="Choose a room">
        {ROOMS.map((r, i) => (
          <button key={r.id} type="button" onClick={() => go(i)} aria-label={r.name} aria-current={i === active ? 'true' : undefined}
            className="flex h-11 w-9 cursor-pointer items-center justify-center">
            <span className={cn('block h-1.5 rounded-full transition-all duration-300', i === active ? 'w-5' : 'w-1.5')}
              style={{ background: i === active ? r.light : 'var(--color-line)' }} />
          </button>
        ))}
      </div>
    </nav>
  );
}

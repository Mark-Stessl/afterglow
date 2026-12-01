/**
 * Home: the house at night with our five rooms behind its windows (three/House.tsx). Click a
 * window, its label or the room bar to walk in. Phones drag sideways along the house. The flat
 * building shows until the 3D is ready, and stays without WebGL, with data saver, or after "Show flat".
 */
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ROOMS, type RoomId } from '../rooms';
import { href } from '../router';
import type { HouseNav } from '../three/House';
import { Building } from './Building';

const House = lazy(() => import('../three/House'));

/** Line icons for the room labels on the windows. */
const ICON: Record<RoomId, ReactNode> = {
  cinema: <path d="M4 9h16v10H4zM4 9l2-4h3l-2 4M10 9l2-4h3l-2 4M16 9l2-4h2" />,
  games: <><path d="M7 9h10a4 4 0 0 1 3.8 5.2l-.6 2a2.5 2.5 0 0 1-4.3.8L14.5 15h-5l-1.4 2a2.5 2.5 0 0 1-4.3-.8l-.6-2A4 4 0 0 1 7 9z" /><path d="M8 11v3M6.5 12.5h3" /></>,
  living: <path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M3 12a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3zM5 17v2M19 17v2" />,
  reading: <path d="M12 7c-2-1.5-5-2-8-1.5v12c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-12c-3-.5-6 0-8 1.5zM12 7v12" />,
  trophies: <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6M10 17h4" />,
};

const PREF = 'afterglow.view';

/** WebGL, no data saver, not a very weak device, and the user has not chosen the flat view. */
export function canDo3D() {
  try { return localStorage.getItem(PREF) !== 'flat' && deviceCan3D(); } catch { return false; }
}

/** The flat view was chosen for Home ("Show flat"). */
export const prefersFlat = () => { try { return localStorage.getItem(PREF) === 'flat'; } catch { return false; } };

/** The device itself: WebGL, no data saver, not a very weak device (whatever was chosen for Home). */
export function deviceCan3D() {
  try {
    const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
    if (nav.connection?.saveData) return false;
    if ((nav.hardwareConcurrency || 4) <= 2 || (nav.deviceMemory ?? 4) < 2) return false;
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

/** Where the house was panned to on a phone, kept while the app is open. */
let lastX = 0;

export function Overview() {
  const [want3D, setWant3D] = useState(canDo3D);
  const [ready, setReady] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const nav = useMemo<HouseNav>(() => ({
    x: lastX, target: lastX, dragging: false, entering: null,
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, labels: [],
  }), []);
  const moved = useRef(false);

  useEffect(() => { if (!want3D) setReady(false); }, [want3D]);
  useEffect(() => () => { lastX = nav.target; }, [nav]);

  /** Walk into a room: the camera flies to its window, then the room opens. */
  const enter = (i: number) => {
    if (moved.current || nav.entering != null) return;
    const to = () => { location.hash = href(ROOMS[i].id); };
    if (nav.reduced || !ready) { to(); return; }
    nav.entering = i;
    nav.invalidate?.();
    setTimeout(to, 750);
  };

  // phones: the house is wider than the screen, drag sideways to look along it
  const drag = useRef<{ x: number; y: number; start: number; id: number; axis?: 'x' | 'y' } | null>(null);
  const metresPerPx = () => 17 / Math.max(1, box.current?.clientHeight || 1); // the portrait view shows about 17 m of height
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    moved.current = false;
    drag.current = { x: e.clientX, y: e.clientY, start: nav.x, id: e.pointerId };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.axis && Math.hypot(dx, dy) > 8) {
      d.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (d.axis === 'x') { moved.current = true; nav.dragging = true; box.current!.setPointerCapture(d.id); box.current!.dataset.dragging = ''; }
    }
    if (d.axis !== 'x') return;
    nav.x = nav.target = d.start - dx * metresPerPx();
    nav.invalidate?.();
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.axis !== 'x') return;
    delete box.current!.dataset.dragging;
    nav.dragging = false;
    nav.invalidate?.();
    setTimeout(() => { moved.current = false; }, 0);
  };

  const toggle = () => {
    const next = !want3D;
    try { localStorage.setItem(PREF, next ? '3d' : 'flat'); } catch { /* private mode */ }
    setWant3D(next);
  };

  const show3D = want3D && ready;

  return (
    <div className="w-full">
      <div className="relative">
        {!show3D && (
          <div className="flex min-h-[calc(100dvh-3.5rem)] flex-col justify-center px-5 pt-4 pb-24 md:pb-6">
            <Building />
            {!want3D && (
              <div className="mt-1 flex justify-center">
                <button type="button" onClick={toggle} className="min-h-11 cursor-pointer rounded-lg px-3 text-xs text-muted hover:text-text">Show 3D</button>
              </div>
            )}
          </div>
        )}
        {want3D && (
          <div
            ref={box}
            className="house relative w-full touch-pan-y select-none overflow-hidden transition-opacity duration-700"
            style={{ opacity: ready ? 1 : 0, position: ready ? 'relative' : 'absolute', inset: ready ? undefined : 0 }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <Suspense fallback={null}>
              <House nav={nav} onReady={() => setReady(true)} onPick={enter} />
            </Suspense>
            {/* glass labels over the windows; the 3D camera moves them (three/House.tsx) */}
            {ROOMS.map((r, i) => (
              <button key={r.id} ref={el => { nav.labels[i] = el; }} type="button" onClick={() => enter(i)} aria-label={`Enter the ${r.name.toLowerCase()}`}
                className="absolute left-0 top-0 flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-2xl border border-white/15 bg-black/45 px-3.5 py-2 text-[clamp(12px,1.05vw,16px)] font-medium text-white opacity-0 shadow-[0_8px_24px_rgba(0,0,0,.45),inset_0_1px_0_rgba(255,255,255,.12)] backdrop-blur-md transition-[background-color,opacity] duration-300 hover:bg-black/65">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICON[r.id]}</svg>
                {r.name}
                <span aria-hidden="true" className="text-white/70">›</span>
              </button>
            ))}
            {show3D && (
              <>
                <button type="button" onClick={toggle}
                  className="absolute right-3 top-3 min-h-9 cursor-pointer rounded-xl border border-white/15 bg-black/45 px-3 text-xs font-medium text-white/85 backdrop-blur-md hover:bg-black/65 hover:text-white md:right-5 md:top-4">
                  Show flat
                </button>
                <div className="pointer-events-none absolute bottom-5 left-6 hidden max-w-[34%] lg:block">
                  <p className="m-0 font-display text-[clamp(20px,1.8vw,30px)] italic text-[#f3e6cc] [text-shadow:0_2px_12px_rgba(0,0,0,.6)]">Welcome home</p>
                  <p className="m-0 mt-1 text-sm text-white/80 [text-shadow:0_1px_8px_rgba(0,0,0,.7)]">Pick a room, or step closer to a window.</p>
                </div>
                {/* the rooms as a glass bar along the bottom (wide screens; phones have the bottom nav) */}
                <nav aria-label="Rooms" className="absolute bottom-4 left-1/2 hidden -translate-x-1/2 items-stretch gap-1 rounded-2xl border border-white/15 bg-black/45 p-1.5 shadow-[0_10px_30px_rgba(0,0,0,.5),inset_0_1px_0_rgba(255,255,255,.1)] backdrop-blur-md md:flex lg:left-auto lg:right-6 lg:translate-x-0 xl:left-1/2 xl:right-auto xl:-translate-x-1/2">
                  {ROOMS.map((r, i) => (
                    <a key={r.id} href={href(r.id)} onClick={e => { e.preventDefault(); enter(i); }}
                      className="flex min-w-[96px] flex-col items-center gap-1 rounded-xl px-3 py-2 text-[13px] pointer-coarse:min-h-11 pointer-coarse:justify-center text-white/85 no-underline transition-colors hover:bg-white/10 hover:text-white">
                      <span aria-hidden="true" className="h-1.5 w-6 rounded-full" style={{ background: r.light }} />
                      {r.name}
                    </a>
                  ))}
                </nav>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * The trophy room: display case (trophies, 3D when the device can) with the hall below it (TrophyHall),
 * the scoreboard (stats) and the departures board (calendar). Everything also works without the 3D.
 */
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { store, useStoreVersion } from '../data/store';
import { deviceCan3D, prefersFlat } from '../components/Overview';
import { RoomArt } from '../components/RoomArt';
import type { Room } from '../rooms';
import { href } from '../router';
import { BackLink, PillTrack, btn, cn } from '../ui/kit';
import { DeparturesBoard } from './DeparturesBoard';
import { TrophyHall } from './TrophyHall';
import { Scoreboard } from './Scoreboard';
import { FlatCase, type FlatCup } from '../components/FlatCase';

type Tab = 'trophies' | 'stats' | 'calendar';
const TABS: [Tab, string][] = [['trophies', 'Display case'], ['stats', 'Scoreboard'], ['calendar', 'Departures']];
const Vitrine = lazy(() => import('../three/Vitrine'));
/** + / − for the case's zoom: the 3D chunk loads lazily, so the buttons reach it through its event target. */
const zoomCase = async (k: number) => { const m = await import('../three/Vitrine'); m.vitrineZoom.dispatchEvent(new CustomEvent('zoom', { detail: k })); };

/** The glass case in 3D. Nothing shows when the device cannot do 3D: the panels below carry everything. */
const CASE_KEY = 'afterglow.case';
/** Phones get the flat case (easy on the battery) unless 3D was asked for; no WebGL: always flat. "Show flat" on Home only sets the default here: the case keeps its own choice and its "View in 3D" button. */
const caseMode = (): 'flat' | '3d' => {
  if (!deviceCan3D()) return 'flat';
  const saved = localStorage.getItem(CASE_KEY);
  if (saved === 'flat' || saved === '3d') return saved;
  return prefersFlat() || matchMedia('(max-width: 767px)').matches ? 'flat' : '3d';
};

function CaseStage({ cups }: { cups: FlatCup[] }) {
  const games = cups.map(c => c.item);
  const [mode, setMode] = useState(caseMode);
  const [ready, setReady] = useState(false);
  // The 3D case (three.js, about 1.2 MB) starts loading only once the page has settled, so the tabs and
  // everything else answer at once when you arrive. Leave the tab before that and it never loads.
  const [start, setStart] = useState(false);
  useEffect(() => {
    if (mode !== '3d') return;
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void });
    let idle = 0;
    const t = window.setTimeout(() => { idle = ric.requestIdleCallback ? ric.requestIdleCallback(() => setStart(true), { timeout: 1500 }) : window.setTimeout(() => setStart(true), 200); }, 450);
    return () => { clearTimeout(t); if (idle) (ric.cancelIdleCallback ? ric.cancelIdleCallback(idle) : clearTimeout(idle)); };
  }, [mode]);
  // the case must not swallow the page's scrolling: only Ctrl/⌘ + wheel (trackpad pinch sends that too) reaches the 3D zoom
  const wheelBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = wheelBox.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => { if (!e.ctrlKey && !e.metaKey) e.stopPropagation(); };
    el.addEventListener('wheel', onWheel, { capture: true });
    return () => el.removeEventListener('wheel', onWheel, { capture: true });
  }, [mode]);
  const pick = (m: 'flat' | '3d') => { localStorage.setItem(CASE_KEY, m); setMode(m); };
  const switcher = deviceCan3D() && (
    <button type="button" onClick={() => pick(mode === 'flat' ? '3d' : 'flat')}
      className="relative z-[5] mx-auto mt-3 block min-h-10 cursor-pointer rounded-full px-4 text-[13px] text-muted underline-offset-2 hover:text-text hover:underline">
      {mode === 'flat' ? 'View in 3D' : 'Flat case'}
    </button>
  );
  if (mode === 'flat') {
    // the plaque on top of the case is the way into 3D (it names a cup while you point at one)
    const into3d = deviceCan3D() && (
      <button type="button" onClick={() => pick('3d')}
        className="-mx-4 -my-1.5 flex min-h-9 cursor-pointer items-center gap-2 px-4 py-1.5 font-semibold text-room-trophies hover:text-text">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z M4 7.5l8 4.5 8-4.5 M12 12v9" />
        </svg>
        View in 3D
      </button>
    );
    return <FlatCase cups={cups} idle={into3d || undefined} footer={cups.length ? undefined : switcher} />;
  }
  return (
    <div>
    <section aria-label="Display case" className="relative overflow-hidden rounded-xl border border-line bg-[radial-gradient(70%_80%_at_50%_35%,#2a2018,#120d09_70%,#0a0806)]">
      <div aria-hidden="true" className="absolute inset-x-[20%] top-0 h-[2px] bg-[#bff5ec] opacity-70 shadow-[0_0_30px_8px_rgba(94,234,212,.25)]" />
      <div ref={wheelBox} className={cn('h-[min(92vw,58vh,520px)] min-h-[280px] cursor-grab transition-opacity duration-700 active:cursor-grabbing', ready ? 'opacity-100' : 'opacity-0')}>
        {start && (
          <Suspense fallback={null}>
            <Vitrine cups={games.map(item => ({ item }))} onReady={() => setReady(true)} onPick={id => { location.hash = href('item', id); }} />
          </Suspense>
        )}
      </div>
      {games.length > 0 && ready && (
        <div role="group" aria-label="Zoom" className="absolute right-3 top-3 flex flex-col gap-1.5">
          <button type="button" aria-label="Zoom in" onClick={() => zoomCase(0.75)} className={cn(btn.secondary, 'min-h-10 w-10 px-0 text-lg')}>+</button>
          <button type="button" aria-label="Zoom out" onClick={() => zoomCase(1 / 0.75)} className={cn(btn.secondary, 'min-h-10 w-10 px-0 text-lg')}>−</button>
        </div>
      )}
      <p className="pointer-events-none absolute inset-x-0 bottom-3 m-0 px-4 text-center text-[13px] text-muted">
        {games.length ? `${games.length} platinum · drag to look, pinch or Ctrl + scroll to zoom, click a cup for its trophies` : 'No platinum here yet. The case is waiting.'}
      </p>
    </section>
    {switcher}
    </div>
  );
}


function Display({ light }: { light: string }) {
  const games = store.all('game');
  // the case shows one year at a time, this year first; back three years, or all of them
  const now = new Date().getFullYear();
  const [year, setYear] = useState<number | 'all'>(now);
  const years: (number | 'all')[] = [now, now - 1, now - 2, now - 3, 'all'];
  const allPlats = games
    .map(g => ({ g, p: (g.trophies || []).find(t => t.tier === 'platinum' && t.done) }))
    .filter(x => x.p)
    .sort((a, b) => (b.p!.doneAt || '').localeCompare(a.p!.doneAt || ''));
  const plats = year === 'all' ? allPlats : allPlats.filter(x => x.p!.doneAt && new Date(x.p!.doneAt).getFullYear() === year);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <PillTrack label="Year" color={light} active={String(year)} className="max-w-full overflow-x-auto [scrollbar-width:none]">
          {years.map(y => (
            <button key={y} type="button" data-pill={String(y)} aria-pressed={year === y} onClick={() => setYear(y)}
              className={cn('min-h-9 shrink-0 cursor-pointer rounded-lg px-3 text-sm font-semibold tabular-nums transition-colors duration-200', year === y ? 'text-ink' : 'text-muted hover:text-text')}>
              {y === 'all' ? 'All years' : y}
            </button>
          ))}
        </PillTrack>
        <span className="text-sm text-muted">{plats.length ? `${plats.length} platinum` : year === 'all' ? 'No platinum yet' : `No platinum in ${year}${year === now ? " yet" : ""}`}</span>
      </div>
      <CaseStage key={String(year)} cups={plats.map(x => ({ item: x.g, at: x.p!.doneAt }))} />
      <TrophyHall plats={plats} year={year} hasAny={allPlats.length > 0} />
    </div>
  );
}


export function TrophyRoom({ room, tab = 'trophies' }: { room: Room; tab?: string }) {
  useStoreVersion();
  const active: Tab = (TABS.find(([k]) => k === tab)?.[0]) || 'trophies';
  return (
    <section data-room="trophies" className="room-page relative mx-auto w-full max-w-5xl px-5 pt-6 pb-28 md:pb-24">
      <div aria-hidden="true" className="room-backdrop" />
      <BackLink to={href()}>Home</BackLink>
      <header className="mt-3 flex items-end gap-4">
        <span aria-hidden="true" className="relative hidden h-12 w-20 shrink-0 sm:block" style={{ color: room.light }}><RoomArt id={room.id} /></span>
        <div>
          <h1 className="room-title m-0 text-3xl font-bold">{room.name}</h1>
          <p className="m-0 mt-1 text-muted">{room.holds}</p>
        </div>
      </header>
      <PillTrack as="nav" label="Trophy room" color={room.light} active={active} className="mt-6">
        {TABS.map(([k, l]) => (
          <a key={k} href={href(room.id, k)} data-pill={k} aria-current={active === k ? 'page' : undefined}
            className={cn('inline-flex min-h-10 items-center whitespace-nowrap rounded-lg px-3 text-sm font-semibold no-underline transition-colors duration-200 sm:px-4', active === k ? 'text-ink' : 'text-muted hover:text-text')}>
            {l}
          </a>
        ))}
      </PillTrack>
      <div className="mt-6">{active === 'trophies' ? <Display light={room.light} /> : active === 'stats' ? <Scoreboard /> : <DeparturesBoard />}</div>
    </section>
  );
}

import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { startEdgeBack } from './ui/gestures';
import { ROOMS, roomById } from './rooms';
import { href, useRoute } from './router';
import { Building } from './components/Building';
import { Library } from './views/Library';
import { SearchIcon, Toaster, cn } from './ui/kit';
import { OPEN_EVENT, openCommandMenu } from './components/commandBus';

const CommandMenu = lazy(() => import('./components/CommandMenu'));
// pages opened less often load on demand, so the app starts faster
const DataPage = lazy(() => import('./views/DataPage').then(m => ({ default: m.DataPage })));
const Detail = lazy(() => import('./views/Detail').then(m => ({ default: m.Detail })));
const TrophyRoom = lazy(() => import('./views/TrophyRoom').then(m => ({ default: m.TrophyRoom })));
// fetch those pages quietly once the app is idle, so the first tap on them opens at once
const warm = () => { void import('./views/Detail'); void import('./views/TrophyRoom'); void import('./views/DataPage'); };
if (typeof window !== 'undefined') {
  const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  window.addEventListener('load', () => (ric ? ric(warm, { timeout: 4000 }) : setTimeout(warm, 2500)), { once: true });
}
/**
 * While a page loads: soft shapes where its parts will be (no spinner). They fade in only after a short
 * moment, so a page that is already fetched (the idle warm-up) never flashes them.
 */
function PageLoading({ kind }: { kind: 'item' | 'trophies' | 'settings' }) {
  const b = (cls: string) => <div className={cn('skel', cls)} />;
  return (
    <div aria-busy="true" aria-label="Loading" className="skel-page mx-auto w-full max-w-4xl px-5 pt-6">
      {b('h-10 w-32 rounded-full')}
      {kind === 'item' && (<>
        {b('mt-4 h-[min(52vw,300px)] rounded-xl')}
        <div className="mt-5 grid gap-6 sm:grid-cols-[200px_1fr] sm:gap-8">
          {b('aspect-[2/3] rounded-lg max-sm:hidden')}
          <div>{b('h-9 w-3/4 rounded-lg')}{b('mt-3 h-4 w-40 rounded')}<div className="mt-5 flex gap-2">{b('h-9 w-24 rounded-full')}{b('h-9 w-20 rounded-full')}{b('h-9 w-20 rounded-full')}</div></div>
        </div>
      </>)}
      {kind === 'trophies' && (<>
        {b('mt-4 h-9 w-56 rounded-lg')}{b('mt-2 h-4 w-44 rounded')}
        {b('mt-6 h-11 w-72 max-w-full rounded-xl')}
        {b('mt-6 h-[min(70vw,420px)] rounded-xl')}
      </>)}
      {kind === 'settings' && (<div className="mx-auto max-w-2xl">
        {b('mt-2 h-9 w-40 rounded-lg')}{b('mt-2 h-4 w-72 max-w-full rounded')}
        {b('mt-5 h-[74px] rounded-[18px]')}
        {b('mt-8 h-[180px] rounded-[18px]')}{b('mt-8 h-[180px] rounded-[18px]')}
      </div>)}
    </div>
  );
}

/** Loads the command menu the first time it is asked for (Ctrl/⌘K or the search button). */
function CommandMenuLoader() {
  const [wanted, setWanted] = useState(false);
  useEffect(() => {
    if (wanted) return;
    const want = () => setWanted(true);
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); want(); } };
    window.addEventListener('keydown', onKey);
    window.addEventListener(OPEN_EVENT, want);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener(OPEN_EVENT, want); };
  }, [wanted]);
  return wanted ? <Suspense fallback={null}><CommandMenu /></Suspense> : null;
}
import { store } from './data/store';
import * as Sync from './data/sync';

/** Sync at a glance next to Settings: green when synced, amber while syncing, red on an error, nothing when off. */
function SyncDot() {
  const [s, set] = useState(() => Sync.syncStatus());
  const [on, setOn] = useState(Sync.enabled);
  useEffect(() => {
    const off = Sync.onSyncChange(() => { set(Sync.syncStatus()); setOn(Sync.enabled()); });
    const t = window.setInterval(() => setOn(Sync.enabled()), 5000); // turned on/off in Settings
    return () => { off(); clearInterval(t); };
  }, []);
  if (!on) return null;
  const busy = s.status === 'syncing' || s.status === 'pending';
  const [c, label] = s.status === 'error' ? ['#ff5a5f', 'Sync error'] : busy ? ['var(--color-amber)', 'Syncing'] : ['#4ade80', 'Synced'];
  return (
    <span role="img" aria-label={label} title={s.status === 'error' && s.error ? `Sync error: ${s.error}` : label}
      className={cn('h-2 w-2 shrink-0 rounded-full', busy && 'motion-safe:animate-pulse')} style={{ background: c, boxShadow: `0 0 8px ${c}` }} />
  );
}

/**
 * The bar at the top: a wide search (¾ of the bar, opens the command menu) and Settings. It takes the colour of
 * the room you are in, a little darker (the room's ink); the rooms themselves are in the bar at the bottom.
 */
function TopBar({ active }: { active?: string }) {
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
  return (
    <header data-room={active === 'data' ? 'settings' : active} className="sticky top-0 z-10 border-b border-line/60 bg-ink pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4 sm:px-5">
        <button type="button" onClick={openCommandMenu} aria-label={`Search (${mac ? '⌘' : 'Ctrl+'}K)`}
          className="flex h-10 w-3/4 min-w-0 cursor-pointer items-center gap-2.5 rounded-xl bg-white/[0.06] px-3.5 text-left text-[14px] text-muted shadow-[inset_0_0_0_1px_rgba(255,255,255,.09)] transition-colors hover:bg-white/[0.09] hover:text-text pointer-coarse:h-11">
          <SearchIcon />
          <span className="min-w-0 flex-1 truncate">Search</span>
          <kbd className="hidden rounded-md px-1.5 py-0.5 font-mono text-[11px] shadow-[inset_0_0_0_1px_rgba(255,255,255,.14)] md:inline">{mac ? '⌘K' : 'Ctrl K'}</kbd>
        </button>
        <a
          href={href('data')}
          aria-current={active === 'data' ? 'page' : undefined}
          className="ml-auto flex min-h-11 shrink-0 items-center gap-2 rounded-md px-2 text-sm text-muted no-underline hover:text-text aria-[current=page]:text-text"
        >
          <SyncDot />
          Settings
        </a>
      </div>
    </header>
  );
}

/** Quick jump between rooms, at the bottom on every screen (on a computer as a centred bar; the home screen has its own). */
function BottomNav({ active, home }: { active?: string; home?: boolean }) {
  return (
    <nav
      aria-label="Rooms"
      className={cn('fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface/95 backdrop-blur pb-[env(safe-area-inset-bottom)] md:left-1/2 md:right-auto md:w-[560px] md:-translate-x-1/2 md:rounded-t-2xl md:border-x', home && 'md:hidden')}
    >
      <ul className="m-0 grid list-none grid-cols-5 p-0">
        {ROOMS.map(r => (
          <li key={r.id}>
            <a
              href={href(r.id)}
              aria-current={active === r.id ? 'page' : undefined}
              className="flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] text-muted no-underline aria-[current=page]:text-text"
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-5 rounded-full"
                style={{ background: r.light, opacity: active === r.id ? 1 : 0.4 }}
              />
              {r.name.replace(' room', '').replace('Bookshelf', 'Manga')}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function App() {
  const [first, second] = useRoute();
  const isItem = first === 'item' && !!second;
  const item = isItem ? store.get(second) : undefined;
  const room = first ? roomById(first) ?? (item ? ROOMS.find(r => r.types.includes(item.type)) : undefined) : undefined;
  const isData = first === 'data';

  // room → room (the bottom bar): which way to slide, by the rooms' order in the bar
  const prev = useRef<string | null>(null);
  const roomPage = room && !isItem ? room.id : null;
  const from = prev.current ? ROOMS.findIndex(r => r.id === prev.current) : -1;
  const to = roomPage ? ROOMS.findIndex(r => r.id === roomPage) : -1;
  const dir = from >= 0 && to >= 0 && from !== to ? (to > from ? 1 : -1) : 0;
  useLayoutEffect(() => {
    prev.current = roomPage;
    if (!dir) return;
    // set while the new room mounts, cleared once its slide is done (a later page must not slide in too)
    const html = document.documentElement;
    html.dataset.roomDir = String(dir); html.style.setProperty('--dir', String(dir));
    setTimeout(() => { if (html.dataset.roomDir === String(dir)) { delete html.dataset.roomDir; html.style.removeProperty('--dir'); } }, 400);
  });

  // home-screen app: edge swipe goes up one level, like the back buttons
  const upRef = useRef<() => string | null>(() => null);
  upRef.current = () => (isItem && room ? href(room.id) : first ? href() : null);
  useEffect(() => startEdgeBack(() => upRef.current()), []);

  useEffect(() => {
    if (!isItem) document.title = room ? `${room.name} · Afterglow` : isData ? 'Settings · Afterglow' : 'Afterglow';
    window.scrollTo(0, 0);
  }, [room, isData, isItem, second]);

  return (
    <div className="min-h-dvh">
      {/* keyboard users jump past the top bar (a plain #main link would change the hash route) */}
      <a href="#main" className="skip-link" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
      <TopBar active={isData ? 'data' : room?.id} />
      <main id="main" tabIndex={-1} className="outline-none">
        {isData ? (
          <Suspense fallback={<PageLoading kind="settings" />}><DataPage /></Suspense>
        ) : isItem ? (
          <Suspense fallback={<PageLoading kind="item" />}><Detail id={second} /></Suspense>
        ) : room?.id === 'trophies' ? (
          <Suspense fallback={<PageLoading kind="trophies" />}><TrophyRoom room={room} tab={second} /></Suspense>
        ) : room ? (
          <Library key={room.id} room={room} />
        ) : (
          <section>
            <h1 className="sr-only">Afterglow</h1>
            <div className="flex min-h-[calc(100dvh-3.5rem)] flex-col justify-center px-5 pt-4 pb-24 md:pb-6"><Building /></div>
          </section>
        )}
      </main>
      {dir !== 0 && room && <div key={room.id} aria-hidden="true" className="room-wash" style={{ '--wash': room.light } as React.CSSProperties} />}
      <BottomNav active={room?.id} home={!room && !isData && !isItem} />
      <Toaster />
      <CommandMenuLoader />
    </div>
  );
}

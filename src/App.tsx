import { Suspense, lazy, useEffect, useState } from 'react';
import { ROOMS, roomById } from './rooms';
import { href, useRoute } from './router';
import { Overview } from './components/Overview';
import { Library } from './views/Library';
import { SearchIcon, Toaster } from './ui/kit';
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
/** While a page loads: an empty space the size of a page, no spinner (it takes a moment at most). */
const PageLoading = () => <div className="min-h-[60dvh]" aria-busy="true" />;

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

function TopBar({ active }: { active?: string }) {
  return (
    <header className="sticky top-0 z-10 border-b border-line/60 bg-ink/85 backdrop-blur pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-5">
        <a href={href()} className="flex min-h-11 items-center gap-2.5 text-text no-underline">
          <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="h-7 w-7" />
          <span className="font-display text-[17px] font-semibold">Afterglow</span>
        </a>
        <div className="flex items-center gap-1">
        <nav aria-label="Rooms" className="hidden gap-1 md:flex">
          {ROOMS.map(r => (
            <a
              key={r.id}
              href={href(r.id)}
              aria-current={active === r.id ? 'page' : undefined}
              className="rounded-md px-3 py-2 text-sm text-muted no-underline hover:text-text aria-[current=page]:text-text"
              style={active === r.id ? { boxShadow: `inset 0 -2px 0 ${r.light}` } : undefined}
            >
              {r.name}
            </a>
          ))}
        </nav>
          <button type="button" onClick={openCommandMenu} aria-label="Search (Ctrl+K)" title="Search (Ctrl+K)"
            className="grid h-11 w-11 cursor-pointer place-items-center rounded-md text-muted transition-colors hover:text-text md:ml-1">
            <SearchIcon />
          </button>
          <a
            href={href('data')}
            aria-current={active === 'data' ? 'page' : undefined}
            className="flex min-h-11 items-center rounded-md px-3 text-sm text-muted no-underline hover:text-text aria-[current=page]:text-text md:ml-2 md:border-l md:border-line md:pl-4"
          >
            Settings
          </a>
        </div>
      </div>
    </header>
  );
}

/** Phone: quick jump between rooms, like the concept says. */
function BottomNav({ active }: { active?: string }) {
  return (
    <nav
      aria-label="Rooms"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface/95 backdrop-blur pb-[env(safe-area-inset-bottom)] md:hidden"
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

  useEffect(() => {
    if (!isItem) document.title = room ? `${room.name} · Afterglow` : isData ? 'Settings · Afterglow' : 'Afterglow';
    window.scrollTo(0, 0);
  }, [room, isData, isItem, second]);

  return (
    <div className="min-h-dvh">
      <TopBar active={isData ? 'data' : room?.id} />
      <main>
        {isData ? (
          <Suspense fallback={<PageLoading />}><DataPage /></Suspense>
        ) : isItem ? (
          <Suspense fallback={<PageLoading />}><Detail id={second} /></Suspense>
        ) : room?.id === 'trophies' ? (
          <Suspense fallback={<PageLoading />}><TrophyRoom room={room} tab={second} /></Suspense>
        ) : room ? (
          <Library key={room.id} room={room} />
        ) : (
          <section>
            <h1 className="sr-only">Afterglow</h1>
            <Overview />
          </section>
        )}
      </main>
      <BottomNav active={room?.id} />
      <Toaster />
      <CommandMenuLoader />
    </div>
  );
}

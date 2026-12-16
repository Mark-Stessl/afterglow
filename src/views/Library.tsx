import { HallOfFame } from '../components/HallOfFame';
import { useQuickMenu } from '../components/QuickMenu';
import { EmptyArt } from '../components/EmptyArt';
import { useEffect, useRef, useState } from 'react';
import { PLATFORM_GROUPS, STATUS, TYPES, countOf, familyOf } from '../data/constants';
import { hoursOf, newCount, showsNew } from '../data/items';
import { store, useStoreVersion } from '../data/store';
import { progress } from '../data/trophies';
import type { Item, ItemType, Status } from '../data/types';
import { CinemaScreen } from '../components/CinemaScreen';
import { LivingRoom } from '../components/LivingTv';
import { Shelf } from '../components/ReadingNook';
import { CONSOLE_KEYS, ConsoleBoard, consoleOf, type ConsoleKey } from '../components/GameRoom';
import { ItemCard } from '../components/ItemCard';
import { RoomArt } from '../components/RoomArt';
import type { Room } from '../rooms';
import { href } from '../router';
import { checkNow } from '../news';
import { BackLink, Chip, PillTrack, Plus, Segmented, SearchIcon, Sheet, btn, cn, input, useRandomPick, useSettled } from '../ui/kit';
import { AddSheet } from './AddSheet';
import { ADD_EVENT } from '../components/commandBus';

type Sort = 'added' | 'title' | 'titleDesc' | 'rating' | 'progress' | 'playtime';
interface LibState { type: ItemType; status: Status | 'all' | 'new' | 'fame'; q: string; sort: Sort; family: string; view?: 'shelf' | 'grid'; /** game room: one exact console (PS3, Switch 2 …) inside the board's pick */ platform?: string }

/** Filters survive leaving the room and coming back (until reload). */
const memory = new Map<string, LibState>();

// short names: they share one row of equal tiles in the View sheet
const SORTS: [Sort, string][] = [['added', 'Recent'], ['title', 'A–Z'], ['titleDesc', 'Z–A'], ['rating', 'Rating']];
const GAME_SORTS: [Sort, string][] = [['progress', 'Trophies'], ['playtime', 'Playtime']];

const EMPTY: Record<ItemType, [string, string]> = {
  movie: ['The cinema is empty', 'Add the movies you have seen or want to see, with a rating.'],
  game: ['No games on the shelf yet', 'Add a game and tick off its trophies, or sync PlayStation and Steam in Settings.'],
  series: ['No series yet', 'Add a series; seasons and episodes come in automatically from TVmaze.'],
  anime: ['No anime yet', 'Add an anime; all its seasons and movies come in from AniList.'],
  manga: ['No manga yet', 'Add a manga; the latest chapter count comes from MangaDex.'],
};

function sorter(sort: Sort) {
  const hrs = (i: Item) => (hoursOf(i) || 0) > 0 ? hoursOf(i)! : null;
  const prog = (i: Item) => { const p = progress(i.trophies); return p.total ? p.done / p.total : -1; };
  const fns: Record<Sort, (a: Item, b: Item) => number> = {
    added: (a, b) => (b.addedAt || '').localeCompare(a.addedAt || ''),
    title: (a, b) => a.title.localeCompare(b.title, 'en'),
    titleDesc: (a, b) => b.title.localeCompare(a.title, 'en'),
    rating: (a, b) => (b.rating || 0) - (a.rating || 0),
    progress: (a, b) => prog(b) - prog(a),
    playtime: (a, b) => Number(hrs(a) == null) - Number(hrs(b) == null) || (hrs(b) || 0) - (hrs(a) || 0),
  };
  return fns[sort];
}

/** Cinema: the screen above the list plays the movie touched last. */
function NowShowing({ items }: { items: Item[] }) {
  const pick = useRandomPick(items);
  return (
    <div className="mt-6">
      {pick ? (
        <a href={href('item', pick.id)} aria-label={`Now showing: ${pick.title}`} className="block rounded-xl no-underline">
          <CinemaScreen item={pick} compact caption={<>Now showing · <span className="text-text">{pick.title}</span></>} />
        </a>
      ) : (
        <CinemaScreen compact caption="Nothing showing yet" />
      )}
    </div>
  );
}

/** A small round refresh button next to Add: look for new episodes or chapters now (it spins while it looks). */
function CheckNew({ what }: { what: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" aria-label={'Check for new ' + what} title={'Check for new ' + what} disabled={busy}
      onClick={async () => { setBusy(true); try { await checkNow(); } finally { setBusy(false); } }}
      className={cn(btn.secondary, 'h-12 w-12 shrink-0 rounded-2xl px-0! disabled:opacity-100')}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={busy ? 'animate-spin' : undefined}>
        <path d="M20 12a8 8 0 1 1-2.34-5.66" /><path d="M20 4v5h-5" />
      </svg>
    </button>
  );
}

export function Library({ room }: { room: Room }) {
  useStoreVersion();
  const [s, setS] = useState<LibState>(() => memory.get(room.id) || { type: room.types[0], status: 'all', q: '', sort: 'added', family: 'all' });
  const set = (p: Partial<LibState>) => setS(prev => { const next = { ...prev, ...p }; memory.set(room.id, next); return next; });
  const [adding, setAdding] = useState(false);
  const [viewing, setViewing] = useState(false);
  const quick = useQuickMenu(room.id);
  const settled = useSettled();
  // "Add …" from the command menu
  useEffect(() => {
    const on = (e: Event) => {
      const t = (e as CustomEvent<ItemType>).detail;
      if (!room.types.includes(t)) return;
      set({ type: t });
      setAdding(true);
    };
    window.addEventListener(ADD_EVENT, on);
    return () => window.removeEventListener(ADD_EVENT, on);
  }, [room.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // on a new filter only the cards you can see step in; the rest just stand there (nothing is rebuilt)
  const gridRef = useRef<HTMLUListElement>(null);
  const first = useRef(true);
  useEffect(() => {
    // not on arrival: the page slides in as a whole then
    if (first.current) { first.current = false; return; }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    Array.from(gridRef.current?.children || []).slice(0, 6).forEach((el, i) => el.animate(
      [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }],
      { duration: 240, delay: i * 30, easing: 'cubic-bezier(.23, 1, .32, 1)', fill: 'backwards' },
    ));
  }, [s.type, s.status, s.family, s.platform, s.sort]);
  const type = room.types.includes(s.type) ? s.type : room.types[0];
  const items = store.all(type);
  // game room: the consoles on the board pick the platform (kept in `family`)
  const consoleKey: ConsoleKey = type === 'game' && (CONSOLE_KEYS as string[]).includes(s.family) ? s.family as ConsoleKey : 'all';
  const families = type === 'game' ? [] : PLATFORM_GROUPS.map(([g]) => g).filter(g => items.some(i => familyOf(i.platform) === g));
  const family = families.includes(s.family) ? s.family : 'all';
  // the exact consoles you have games for inside the board's pick, in the usual platform order
  const inPick = items.filter(i => consoleKey === 'all' || consoleOf(i) === consoleKey);
  const order = PLATFORM_GROUPS.flatMap(([, ps]) => ps);
  const platforms = type === 'game' && consoleKey !== 'all'
    ? [...new Set(inPick.map(i => i.platform || '').filter(Boolean))].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99))
    : [];
  const platform = s.platform && platforms.includes(s.platform) ? s.platform : 'all';
  const statuses = Object.entries(STATUS[type]) as [Status, string][];
  const newOnes = items.filter(showsNew);

  const list = items
    .filter(i => s.status === 'all' || (s.status === 'new' ? showsNew(i) : s.status === 'fame' ? i.status === 'done' : i.status === s.status))
    .filter(i => family === 'all' || familyOf(i.platform) === family)
    .filter(i => consoleKey === 'all' || consoleOf(i) === consoleKey)
    .filter(i => platform === 'all' || i.platform === platform)
    .filter(i => !s.q || i.title.toLowerCase().includes(s.q.trim().toLowerCase()))
    .sort(sorter(type !== 'game' && (s.sort === 'progress' || s.sort === 'playtime') ? 'added' : s.sort));
  // a screenful first, the rest once the page has arrived
  const shown = settled ? list : list.slice(0, 12);

  return (
    <section data-room={room.id} {...quick.handlers} className="room-page relative mx-auto w-full max-w-6xl px-5 pt-6 pb-28 md:pb-24">
      {quick.menu}
      {/* the room's own material behind the whole page (index.css: .room-backdrop) */}
      <div aria-hidden="true" className="room-backdrop" />
      <BackLink to={href()}>Home</BackLink>

      <header className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-end gap-4">
          <span aria-hidden="true" className="relative hidden h-12 w-20 shrink-0 sm:block" style={{ color: room.light }}><RoomArt id={room.id} /></span>
          <div>
            <h1 className="room-title m-0 text-3xl font-bold">{room.name}</h1>
            <p className="m-0 mt-1 text-muted">
              {room.types.map(t => countOf(store.all(t).length, t)).join(' · ')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {(type === 'anime' || type === 'series' || type === 'manga') && <CheckNew what={type === 'manga' ? 'chapters' : 'episodes'} />}
          <button type="button" className={btn.primary} onClick={() => setAdding(true)}><Plus /> Add {TYPES[type].label.toLowerCase()}</button>
        </div>
      </header>

      {room.id === 'cinema' && <NowShowing items={items} />}
      {room.id === 'games' && <ConsoleBoard items={items} value={consoleKey} onPick={k => set({ family: k, platform: undefined })} />}
      {platforms.length > 1 && (
        <div role="group" aria-label="Console" className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] *:grow *:justify-center">
          <Chip on={platform === 'all'} onClick={() => set({ platform: undefined })} count={inPick.length}>All</Chip>
          {platforms.map(p => (
            <Chip key={p} on={platform === p} onClick={() => set({ platform: platform === p ? undefined : p })} count={inPick.filter(i => i.platform === p).length}>{p === 'Steam' ? 'PC' : p}</Chip>
          ))}
        </div>
      )}

      {room.id === 'living' && (
        <LivingRoom types={room.types} type={type} items={items} onType={t => set({ type: t, status: 'all' })}
          newBy={Object.fromEntries(room.types.map(t => [t, store.all(t).filter(showsNew).reduce((a, i) => a + newCount(i), 0)]))} />
      )}

      {room.types.length > 1 && room.id !== 'living' && (
        <div role="tablist" aria-label="Channel" className="mt-6 inline-flex rounded-xl border border-line bg-surface p-1">
          {room.types.map(t => (
            <button key={t} type="button" role="tab" aria-selected={t === type}
              onClick={() => set({ type: t, status: 'all' })}
              className={cn('min-h-10 cursor-pointer rounded-lg px-5 text-sm font-semibold transition-colors', t === type ? 'text-ink' : 'text-muted hover:text-text')}
              style={t === type ? { background: room.light } : undefined}>
              {TYPES[t].plural}
            </button>
          ))}
        </div>
      )}

      {items.length > 0 && (
        <div className="mt-6 flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="field-wrap relative min-w-0 flex-1 basis-56">
              <span className="sr-only">Search {TYPES[type].plural}</span>
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"><SearchIcon /></span>
              <input type="search" value={s.q} onChange={e => set({ q: e.target.value })} placeholder={`Search ${TYPES[type].plural.toLowerCase()}`} className={cn(input, 'pl-13')} />
            </label>
            <button type="button" aria-label="Sort and view" title="Sort and view" onClick={() => setViewing(true)} className={cn(btn.secondary, 'h-12 w-12 shrink-0 rounded-2xl px-0!')}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4" /></svg>
            </button>
          </div>
          <Sheet open={viewing} onClose={() => setViewing(false)} title="View">
            <span className="text-xs text-muted">Sort by</span>
            <div className="mt-2">
              <Segmented label="Sort by" color={room.light} value={s.sort} onChange={v => set({ sort: v })} cols={type === 'game' ? 3 : 4}
                options={type === 'game' ? [...SORTS, ...GAME_SORTS] : SORTS} />
            </div>
            <span className="mt-5 block text-xs text-muted">Show as</span>
            <div className="mt-2">
              <Segmented label="Show as" color={room.light} value={s.view || (room.id === 'reading' ? 'shelf' : 'grid')} onChange={v => set({ view: v })}
                options={[['grid', 'Covers'], ['shelf', 'Shelf']] as const} />
            </div>
            <button type="button" className={cn(btn.primary, 'mt-6 min-h-13 w-full text-[15px]')}
              // let the key travel down before the sheet leaves, so the press is felt
              onClick={() => setTimeout(() => setViewing(false), 160)}>Done</button>
          </Sheet>
          {/* one track per question, the marker glides to your pick; it scrolls sideways when it does not fit */}
          <div className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none]">
            <PillTrack label="Status" active={s.status} color={s.status === 'fame' ? 'linear-gradient(180deg,#f3d99a,#c9963c)' : room.light} className="min-w-full">
              {([['all', 'All', items.length], ...(newOnes.length ? [['new', 'New', newOnes.reduce((a, i) => a + newCount(i), 0)]] : []),
                ...statuses.map(([k, l]) => [k, l, items.filter(i => i.status === k).length]).filter(x => x[2]),
                ...(items.some(i => i.status === 'done') ? [['fame', '★ Fame', 0]] : [])] as [LibState['status'], string, number][]).map(([k, l, c]) => (
                <button key={k} type="button" data-pill={k} aria-pressed={s.status === k} onClick={() => set({ status: k })}
                  className={cn('tap min-h-11 grow cursor-pointer whitespace-nowrap rounded-xl px-3.5 text-[13px] font-semibold transition-[color,transform] duration-200 active:scale-95', s.status === k ? 'text-ink' : 'text-muted hover:text-text')}>
                  {l}{c ? <span className="ml-1.5 tabular-nums opacity-70">{c}</span> : null}
                </button>
              ))}
            </PillTrack>
          </div>
          {families.length > 1 && (
            <div className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none]">
              <PillTrack label="Platform" active={family} color={room.light} className="min-w-full">
                {['all', ...families].map(f => (
                  <button key={f} type="button" data-pill={f} aria-pressed={family === f} onClick={() => set({ family: f })}
                    className={cn('tap min-h-11 grow cursor-pointer whitespace-nowrap rounded-xl px-3.5 text-[13px] font-semibold transition-[color,transform] duration-200 active:scale-95', family === f ? 'text-ink' : 'text-muted hover:text-text')}>{f === 'all' ? 'Everywhere' : f}</button>
                ))}
              </PillTrack>
            </div>
          )}
        </div>
      )}

      {!items.length ? (
        <div className="mt-10 rounded-2xl border border-line bg-surface/60 px-6 py-12 text-center shadow-[inset_0_1px_0_#ffffff08]">
          <span style={{ color: room.light }}><EmptyArt room={room.id} /></span>
          <p className="room-title m-0 font-display text-xl text-text">{EMPTY[type][0]}</p>
          <p className="m-0 mx-auto mt-2 max-w-sm text-sm text-muted">{EMPTY[type][1]}</p>
          <button type="button" className={cn(btn.primary, 'mt-5')} onClick={() => setAdding(true)}><Plus /> Add {TYPES[type].label.toLowerCase()}</button>
        </div>
      ) : !list.length ? (
        <p className="mt-10 text-center text-sm text-muted">
          Nothing here{s.q ? ` for “${s.q}”` : ''}.{' '}
          <button type="button" className="cursor-pointer text-amber underline-offset-2 hover:underline" onClick={() => set({ q: '', status: 'all', family: 'all', platform: undefined })}>Clear filters</button>
        </p>
      ) : s.status === 'fame' ? (
        <HallOfFame items={shown} />
      ) : (s.view || (room.id === 'reading' ? 'shelf' : 'grid')) === 'shelf' ? (
        <Shelf items={shown} />
      ) : (
        <ul ref={gridRef} className="m-0 mt-6 grid list-none grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-x-4 gap-y-6 p-0 sm:grid-cols-[repeat(auto-fill,minmax(184px,1fr))] sm:gap-x-6">
          {shown.map(it => <li key={it.id} className="min-w-0"><ItemCard item={it} light={room.light} /></li>)}
        </ul>
      )}

      <AddSheet open={adding} type={type} onClose={() => setAdding(false)} />
    </section>
  );
}


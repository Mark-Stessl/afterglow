/**
 * The trophy room: display case (one cup per platinum) with the hall below it (TrophyHall),
 * the scoreboard (stats) and the departures board (calendar).
 */
import { useState } from 'react';
import { store, useStoreVersion } from '../data/store';
import { RoomArt } from '../components/RoomArt';
import type { Room } from '../rooms';
import { href } from '../router';
import { BackLink, PillTrack, cn, useSettled } from '../ui/kit';
import { DeparturesBoard } from './DeparturesBoard';
import { TrophyHall } from './TrophyHall';
import { Scoreboard } from './Scoreboard';
import { FlatCase } from '../components/FlatCase';

type Tab = 'trophies' | 'stats' | 'calendar';
const TABS: [Tab, string][] = [['trophies', 'Display case'], ['stats', 'Scoreboard'], ['calendar', 'Departures']];
function Display({ light }: { light: string }) {
  const games = store.all('game');
  const settled = useSettled();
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
      <FlatCase key={String(year)} cups={plats.map(x => ({ item: x.g, at: x.p!.doneAt }))} />
      {settled && <TrophyHall plats={plats} year={year} hasAny={allPlats.length > 0} />}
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

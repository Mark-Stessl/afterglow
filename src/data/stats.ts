/**
 * Numbers for the scoreboard (views/Scoreboard.tsx), kept apart from the page so they can be tested.
 * Dated history: episode and chapter logs, trophy dates, finish dates. Playtime has no dates.
 */
import { hoursOf, seasonsOf } from './items';
import type { Item } from './types';

const inYear = (iso: string | null | undefined, y: number) => !!iso && new Date(iso).getFullYear() === y;
const inMonthOf = (now: Date) => (iso: string | null | undefined) => {
  if (!iso) return false;
  const d = new Date(iso);
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
};
const logSum = (items: Item[], key: 'watchLog' | 'readLog', test: (at: string) => boolean) =>
  items.reduce((a, i) => a + (i[key] || []).reduce((b, e) => b + (test(e.at) ? e.n : 0), 0), 0);

export interface ScoreNumbers {
  hours: number; gamesPlayed: number;
  episodes: number; episodesMonth: number;
  chapters: number; chaptersMonth: number;
  movies: number; moviesMonth: number;
  platinum: number; platinumMonth: number;
  finished: number;
}

/** The six tiles, for one year or all time. "Month" means the current month of `now`. */
export function scoreNumbers(all: Item[], year: number | 'all', now = new Date()): ScoreNumbers {
  const shows = all.filter(i => i.type === 'anime' || i.type === 'series');
  const manga = all.filter(i => i.type === 'manga');
  const movies = all.filter(i => i.type === 'movie' && i.status === 'done');
  const games = all.filter(i => i.type === 'game');
  const plats = games.flatMap(g => (g.trophies || []).filter(t => t.tier === 'platinum' && t.done));
  const inMonth = inMonthOf(now);
  const t = (iso?: string | null) => year === 'all' || inYear(iso, year);
  return {
    hours: games.reduce((a, g) => a + (hoursOf(g) || 0), 0),
    gamesPlayed: games.filter(g => (hoursOf(g) || 0) > 0).length,
    // all time: the counters, or the log when it holds more (the log only starts once Afterglow keeps it)
    episodes: year === 'all'
      ? Math.max(shows.reduce((a, i) => a + seasonsOf(i).reduce((b, s) => b + (s.seen || 0), 0), 0), logSum(shows, 'watchLog', () => true))
      : logSum(shows, 'watchLog', t),
    episodesMonth: logSum(shows, 'watchLog', inMonth),
    chapters: year === 'all'
      ? Math.max(manga.reduce((a, i) => a + Math.floor(i.chaptersRead || 0), 0), logSum(manga, 'readLog', () => true))
      : logSum(manga, 'readLog', t),
    chaptersMonth: logSum(manga, 'readLog', inMonth),
    movies: movies.filter(m => t(m.finishedAt)).length,
    moviesMonth: movies.filter(m => inMonth(m.finishedAt)).length,
    platinum: plats.filter(p => t(p.doneAt)).length,
    platinumMonth: plats.filter(p => inMonth(p.doneAt)).length,
    finished: all.filter(i => i.status === 'done' && t(i.finishedAt)).length,
  };
}

export interface DayActivity { watched: number; read: number; trophies: number; movies: number }
export const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** What happened on each day (local time): episodes, chapters, trophies, movies (a movie counts as 3). */
export function dayActivity(all: Item[]): Map<string, DayActivity> {
  const acts = new Map<string, DayActivity>();
  const add = (iso: string | null | undefined, k: keyof DayActivity, n = 1) => {
    if (!iso) return;
    const id = dayKey(new Date(iso));
    const a = acts.get(id) || { watched: 0, read: 0, trophies: 0, movies: 0 };
    a[k] += n;
    acts.set(id, a);
  };
  all.forEach(i => {
    (i.watchLog || []).forEach(e => add(e.at, 'watched', e.n));
    (i.readLog || []).forEach(e => add(e.at, 'read', e.n));
    (i.trophies || []).forEach(t => { if (t.done) add(t.doneAt, 'trophies'); });
    if (i.type === 'movie' && i.status === 'done') add(i.finishedAt, 'movies', 3);
  });
  return acts;
}

/** The kind of activity a day had most of (its colour in the year grid). */
export const topActivity = (a: DayActivity) => (Object.entries(a) as [keyof DayActivity, number][]).sort((x, y) => y[1] - x[1])[0][0];

/**
 * Days in a row with something logged. The current streak still counts while today is empty (you have
 * until midnight); it ends once a whole day passed without anything. `best` is the longest run ever.
 */
export function streak(acts: Map<string, unknown>, now = new Date()): { current: number; best: number } {
  const day = (d: Date, back: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
  let current = 0;
  for (let back = acts.has(dayKey(now)) ? 0 : 1; acts.has(dayKey(day(now, back))); back++) current++;
  // best: walk the logged days in date order
  const dates = [...acts.keys()].map(k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m, d).getTime(); }).sort((a, b) => a - b);
  let best = 0, run = 0, prev = 0;
  for (const t of dates) {
    run = prev && Math.round((t - prev) / 864e5) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  }
  return { current, best: Math.max(best, current) };
}

export interface Recap {
  year: number;
  episodes: number; chapters: number; movies: number; platinum: number; trophies: number; finished: number;
  /** most episodes / chapters logged this year, at most three each */
  topShows: { id: string; title: string; n: number }[];
  topManga: { id: string; title: string; n: number }[];
  /** the month with the most logged activity (0–11), or null */
  busiest: { month: number; n: number } | null;
  activeDays: number;
  /** longest run of days in a row inside the year */
  bestRun: number;
}

/** "Your year": everything the year's dated history can tell. */
export function yearRecap(all: Item[], year: number): Recap {
  const n = scoreNumbers(all, year);
  const top = (type: Item['type'][], key: 'watchLog' | 'readLog') => all
    .filter(i => type.includes(i.type))
    .map(i => ({ id: i.id, title: i.title, n: (i[key] || []).reduce((a, e) => a + (inYear(e.at, year) ? e.n : 0), 0) }))
    .filter(x => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 3);
  const acts = dayActivity(all);
  const months = new Array(12).fill(0);
  const yearDays = new Map<string, true>();
  acts.forEach((a, k) => {
    const [y, m] = k.split('-').map(Number);
    if (y !== year) return;
    months[m] += a.watched + a.read + a.trophies + a.movies;
    yearDays.set(k, true);
  });
  const max = Math.max(...months);
  const trophies = all.filter(i => i.type === 'game').reduce((a, g) => a + (g.trophies || []).filter(t => t.done && inYear(t.doneAt, year)).length, 0);
  return {
    year, episodes: n.episodes, chapters: n.chapters, movies: n.movies, platinum: n.platinum, trophies, finished: n.finished,
    topShows: top(['series', 'anime'], 'watchLog'), topManga: top(['manga'], 'readLog'),
    busiest: max > 0 ? { month: months.indexOf(max), n: max } : null,
    activeDays: yearDays.size,
    bestRun: streak(yearDays, new Date(year, 0, 0)).best,
  };
}

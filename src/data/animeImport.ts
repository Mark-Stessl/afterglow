/**
 * Import a whole anime list: from AniList (a public username) or from a MyAnimeList export file
 * (Profile → Export → anime list, .xml or .xml.gz). AniList is the source for everything: one request
 * brings the list with each entry's relations, MAL entries are looked up by their MAL id.
 * Entries are grouped into shows the way Afterglow keeps them: one item per series, its seasons (and
 * movies) inside, linked by prequel/sequel. Anything already in the library is left alone.
 */
import { findAnimeFor, relabel, seasonTotals } from './items';
import { anilist } from './lookup';
import { uid } from './store';
import type { Item, Season, Status } from './types';

type J = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export interface ListEntry {
  anilistId: number;
  title: string;
  format: string;
  episodes: number | null;
  progress: number;
  /** 0–5 stars. */
  score: number;
  status: Status;
  year: number | null;
  start: string | null;
  cover: string;
  genres: string[];
  /** Related AniList ids that make the same show (prequels, sequels, and a movie's parent). */
  links: number[];
}

const MEDIA = `id idMal title { romaji english } format episodes genres startDate { year month day } coverImage { extraLarge large }
  relations { edges { relationType node { id type format } } }`;
const SHOW_LINKS = ['PREQUEL', 'SEQUEL', 'PARENT', 'SIDE_STORY'];
const SEASON_FORMATS = ['TV', 'TV_SHORT', 'ONA', 'MOVIE'];

const ANILIST_STATUS: Record<string, Status> = { CURRENT: 'active', REPEATING: 'active', COMPLETED: 'done', PAUSED: 'paused', DROPPED: 'dropped', PLANNING: 'planned' };
const MAL_STATUS: Record<string, Status> = { watching: 'active', completed: 'done', 'on-hold': 'paused', dropped: 'dropped', 'plan to watch': 'planned' };

const dateOf = (d: J | null | undefined) => (d?.year ? `${d.year}-${String(d.month || 1).padStart(2, '0')}-${String(d.day || 1).padStart(2, '0')}` : null);

function toEntry(m: J, status: Status, progress: number, score: number): ListEntry {
  return {
    anilistId: m.id,
    title: m.title?.english || m.title?.romaji || 'Untitled',
    format: m.format || 'TV',
    episodes: m.episodes ?? null,
    progress: Math.max(0, progress || 0),
    score: Math.max(0, Math.min(5, Math.round(score || 0))),
    status,
    year: m.startDate?.year ?? null,
    start: dateOf(m.startDate),
    cover: m.coverImage?.extraLarge || m.coverImage?.large || '',
    genres: m.genres || [],
    links: (m.relations?.edges || [])
      .filter((e: J) => e.node?.type === 'ANIME' && SHOW_LINKS.includes(e.relationType) && SEASON_FORMATS.includes(e.node.format))
      .map((e: J) => e.node.id),
  };
}

/** A public AniList list, by username. */
export async function fromAniList(userName: string): Promise<ListEntry[]> {
  const q = `query($name: String) { MediaListCollection(userName: $name, type: ANIME) { lists { entries {
    status progress score(format: POINT_5) media { ${MEDIA} } } } } }`;
  let d: J;
  try { d = await anilist(q, { name: userName.trim() }); } catch { throw new Error('AniList has no public list for that name.'); }
  // an unknown or private name comes back as an empty collection, not as an error
  if (!d?.MediaListCollection) throw new Error('AniList has no public list for that name.');
  const entries: ListEntry[] = [];
  (d?.MediaListCollection?.lists || []).forEach((l: J) => (l.entries || []).forEach((e: J) => {
    if (e.media && SEASON_FORMATS.includes(e.media.format)) entries.push(toEntry(e.media, ANILIST_STATUS[e.status] || 'planned', e.progress, e.score));
  }));
  // the same media can sit in two custom lists
  return [...new Map(entries.map(e => [e.anilistId, e])).values()];
}

/** The text of a MyAnimeList export (.xml, or .xml.gz unpacked here). */
export async function readMalFile(file: File): Promise<string> {
  if (/\.gz$/i.test(file.name) && 'DecompressionStream' in window) {
    const stream = file.stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).text();
  }
  return file.text();
}

export interface MalRow { idMal: number; title: string; status: Status; progress: number; score: number }
/** The anime rows of a MyAnimeList export. */
export function parseMal(xml: string): MalRow[] {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const text = (el: Element, tag: string) => el.getElementsByTagName(tag)[0]?.textContent?.trim() || '';
  return [...doc.getElementsByTagName('anime')].map(a => ({
    idMal: Number(text(a, 'series_animedb_id')),
    title: text(a, 'series_title'),
    status: MAL_STATUS[text(a, 'my_status').toLowerCase()] || 'planned',
    progress: Number(text(a, 'my_watched_episodes')) || 0,
    score: Math.round((Number(text(a, 'my_score')) || 0) / 2),
  })).filter(r => r.idMal > 0);
}

/** MyAnimeList rows looked up on AniList (50 at a time, gently). Rows AniList does not know are returned apart. */
export async function fromMal(rows: MalRow[], onProgress?: (done: number, total: number) => void): Promise<{ entries: ListEntry[]; unknown: string[] }> {
  const entries: ListEntry[] = [];
  const found = new Set<number>();
  for (let i = 0; i < rows.length; i += 50) {
    const part = rows.slice(i, i + 50);
    const d = await anilist(`query($ids: [Int]) { Page(perPage: 50) { media(idMal_in: $ids, type: ANIME) { ${MEDIA} } } }`, { ids: part.map(r => r.idMal) });
    (d?.Page?.media || []).forEach((m: J) => {
      const r = part.find(x => x.idMal === m.idMal);
      if (!r || !SEASON_FORMATS.includes(m.format)) return;
      found.add(r.idMal);
      entries.push(toEntry(m, r.status, r.progress, r.score));
    });
    onProgress?.(Math.min(rows.length, i + 50), rows.length);
    if (i + 50 < rows.length) await new Promise(res => setTimeout(res, 700));
  }
  return { entries, unknown: rows.filter(r => !found.has(r.idMal)).map(r => r.title) };
}

/** Entries joined into shows by their links (only links between entries of this list count). */
export function groupShows(entries: ListEntry[]): ListEntry[][] {
  const byId = new Map(entries.map(e => [e.anilistId, e]));
  const parent = new Map(entries.map(e => [e.anilistId, e.anilistId]));
  const find = (id: number): number => { let r = id; while (parent.get(r) !== r) r = parent.get(r)!; parent.set(id, r); return r; };
  entries.forEach(e => e.links.forEach(l => { if (byId.has(l)) { const a = find(e.anilistId), b = find(l); if (a !== b) parent.set(a, b); } }));
  const groups = new Map<number, ListEntry[]>();
  entries.forEach(e => { const r = find(e.anilistId); groups.set(r, [...(groups.get(r) || []), e]); });
  return [...groups.values()].map(g => g.sort((a, b) => (a.start || '9999').localeCompare(b.start || '9999')));
}

/** The show's status from its seasons: watching wins, then paused; all finished is finished; all planned is planned. */
export function showStatus(g: ListEntry[]): Status {
  const s = g.map(e => e.status);
  if (s.includes('active')) return 'active';
  if (s.includes('paused')) return 'paused';
  if (s.every(x => x === 'dropped')) return 'dropped';
  const kept = s.filter(x => x !== 'dropped');
  if (kept.every(x => x === 'done')) return 'done';
  if (kept.every(x => x === 'planned')) return 'planned';
  return 'active'; // some seasons finished, more planned: you are in the middle of it
}

/** One library item for a show: named after its first TV season, every entry a season inside. */
export function showItem(g: ListEntry[], now = new Date().toISOString()): Item {
  const first = g.find(e => e.format !== 'MOVIE') || g[0];
  const seasonList: Season[] = relabel(g.map(e => ({
    id: uid(), title: e.title, format: e.format, episodes: e.episodes, seen: e.episodes ? Math.min(e.progress, e.episodes) : e.progress,
    complete: e.status === 'done', year: e.year, cover: e.cover, anilistId: e.anilistId, start: e.start,
  })));
  const status = showStatus(g);
  const totals = seasonTotals(seasonList);
  return {
    id: uid(), type: 'anime', title: first.title, status, rating: Math.max(0, ...g.map(e => e.score)), notes: '',
    cover: first.cover, year: first.year, genres: first.genres, anilistId: first.anilistId, external: `anilist:${first.anilistId}`,
    seasonList, seasons: seasonList.filter(s => s.format !== 'MOVIE').length || 1,
    episodes: totals.episodes, episodesSeen: totals.episodesSeen,
    addedAt: now, updatedAt: now, ...(status === 'done' ? { finishedAt: now } : {}),
  } as Item;
}

/** What an import would do: new shows to add, and how many are already in the library. */
export function planImport(entries: ListEntry[]) {
  const groups = groupShows(entries);
  const fresh: ListEntry[][] = [], known: ListEntry[][] = [];
  // any season of the show already in the library (its own id, a related season or the same name): leave it alone
  groups.forEach(g => (g.some(e => findAnimeFor({ anilistId: e.anilistId, relatedIds: e.links, title: e.title })) ? known : fresh).push(g));
  return { fresh, known };
}

/**
 * Covers found in the background.
 * - Games: better (portrait) covers, Steam store art first, then Wikipedia box art (`queueCover`).
 * - Every type: items that have no cover at all get one quiet lookup (`startMissingCovers`), retried after 30 days.
 */
import * as Lookup from './lookup';
import * as Steam from './steam';
import { store } from './store';
import type { Item, ItemType } from './types';
import { enabled as syncEnabled } from './sync';
import { lsJSON, workerFetch } from './worker';

/** Version of the cover search: older items get one retry with the newer search. */
export const COVER_V = 2;
const queue: string[] = [];
let busy = false;
const norm = (t?: string) => (t || '').toLowerCase().replace(/[-–]?\s*troph(ä|ae)en$/i, '').replace(/[™®©]/g, '').replace(/[^a-z0-9]+/g, '');
const ratio = (src: string) => new Promise<number | null>(res => {
  const i = new Image();
  i.onload = () => res(i.naturalWidth / i.naturalHeight);
  i.onerror = () => res(null);
  i.src = src;
});
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

export function queueCover(id: string) {
  const it = store.get(id);
  if (it && it.type === 'game' && !it.coverCustom && (it.coverV || 0) < COVER_V && !queue.includes(id)) { queue.push(id); run(); }
}

/** A portrait cover for a game: Steam (needs the worker key), then Wikipedia. Null when none fits. */
async function gameCover(it: Item): Promise<string | null> {
  const q = it.title.replace(/[-–]?\s*Troph(ä|ae)en$/i, '').replace(/[™®©]/g, '').trim();
  if (syncEnabled()) { // the Steam search needs the worker key
    try {
      const hit = it.steamAppId ? { appid: it.steamAppId } : await Steam.find(q);
      if (hit) { const c = await Steam.cover(hit.appid); const r = c.portrait ? await ratio(c.portrait) : null; if (r && r < 0.85) return c.portrait!; }
    } catch { /* try Wikipedia */ }
  }
  try {
    const want = norm(q), short = norm(q.split(':')[0]);
    const hits = await Lookup.search('game', q);
    const hit = hits.find(h => h.cover && norm(h.title) === want) || hits.find(h => h.cover && norm(h.title.split(':')[0]) === short && short.length >= 4);
    if (hit) { const r = await ratio(hit.cover); if (r && r < 0.85) return hit.cover; }
  } catch { /* keep the current cover */ }
  return null;
}

async function run() {
  if (busy) return;
  busy = true;
  while (queue.length) {
    const id = queue.shift()!, it = store.get(id);
    if (!it || (it.coverV || 0) >= COVER_V) continue;
    const better = await gameCover(it);
    store.update(id, better ? { cover: better, coverTried: true, coverV: COVER_V } : { coverTried: true, coverV: COVER_V });
    await sleep(300);
  }
  busy = false;
}

/* ---------- Missing covers ---------- */

/** id → ISO date of the last lookup for an item without a cover. */
export const TRIED_KEY = 'afterglow.coverTried';
export const RETRY_DAYS = 30;
const DAY = 86400000;

/** True when an item last tried at `at` may be looked up again (never tried, unreadable date, or 30+ days ago). */
export function dueForRetry(at: string | undefined, now = Date.now()) {
  const t = at ? Date.parse(at) : NaN;
  return Number.isNaN(t) || now - t >= RETRY_DAYS * DAY;
}

/** Which types can be looked up right now: manga needs the sync key, movies a TMDB key. */
export type CanLook = Record<ItemType, boolean>;

/** Items without a cover (and none chosen by hand) whose type can be looked up and that are due for a try. */
export function needsCover(items: Item[], tried: Record<string, string>, can: CanLook, now = Date.now()): Item[] {
  return items.filter(it => !it.cover && !it.coverCustom && !!it.title?.trim() && can[it.type] && dueForRetry(tried[it.id], now));
}

/** The search hit that is clearly this item: same title (ignoring case and punctuation), and same year when both have one. */
export function pickHit<H extends { title: string; year: number | null; cover: string }>(
  hits: H[], title: string, year?: number | null, alt: (h: H) => string[] = () => [],
): H | null {
  const want = norm(title);
  if (!want) return null;
  return hits.find(h => h.cover && [h.title, ...alt(h)].some(t => norm(t) === want) && (!year || !h.year || h.year === year)) || null;
}

/** The id in an `external` like "tvmaze:123", or null. */
export const externalId = (ext: string | undefined, source: string) => {
  const [src, id] = (ext || '').split(':');
  return src === source && id ? id : null;
};
/** A season's own cover, when the item has none (no request needed). */
const seasonCover = (it: Item) => it.seasonList?.find(s => s.cover)?.cover || null;

/** One lookup. Null when nothing fits; throws when the service could not be asked (then it is not counted as tried). */
async function findCover(it: Item): Promise<string | null> {
  const own = seasonCover(it);
  if (own) return own;
  switch (it.type) {
    case 'anime': {
      const id = it.anilistId || it.seasonList?.find(s => s.anilistId)?.anilistId || Number(externalId(it.external, 'anilist')) || 0;
      if (id) {
        const d = await Lookup.anilist('query($id: Int) { Media(id: $id, type: ANIME) { coverImage { extraLarge large } } }', { id });
        return d?.Media?.coverImage?.extraLarge || d?.Media?.coverImage?.large || null;
      }
      const hits = await Lookup.search('anime', it.title);
      return pickHit(hits, it.title, it.year, h => [h.raw?.title?.romaji, h.raw?.title?.english].filter(Boolean))?.cover || null;
    }
    case 'series': {
      const id = externalId(it.external, 'tvmaze');
      if (id) {
        const r = await fetch(`https://api.tvmaze.com/shows/${encodeURIComponent(id)}`);
        if (r.status === 404) return null;
        if (!r.ok) throw new Error('http');
        const show = await r.json();
        return show.image?.original || show.image?.medium || null;
      }
      return pickHit(await Lookup.search('series', it.title), it.title, it.year)?.cover || null;
    }
    case 'manga': {
      if (it.mangadexId) {
        const d = await workerFetch<{ cover?: string }>(`/manga/series?id=${encodeURIComponent(it.mangadexId)}`);
        return d.cover || null;
      }
      return pickHit(await Lookup.search('manga', it.title), it.title, it.year)?.cover || null;
    }
    case 'movie':
      return pickHit(await Lookup.search('movie', it.title), it.title, it.year)?.cover || null;
    case 'game':
      return gameCover(it);
  }
  return null;
}

const BATCH = 8;
const GAP = 1100; // about one request a second (AniList allows 90 a minute, TVmaze 20 per 10 s)
const BATCH_GAP = 15_000;
let missingBusy = false;
const awake = () => document.visibilityState === 'visible' && navigator.onLine;

const readTried = () => lsJSON<Record<string, string>>(TRIED_KEY) as Record<string, string>;
function markTried(id: string) {
  const all = { ...readTried(), [id]: new Date().toISOString() };
  try { localStorage.setItem(TRIED_KEY, JSON.stringify(all)); } catch { /* storage full or blocked */ }
}

async function fillMissing() {
  if (missingBusy || !awake()) return;
  missingBusy = true;
  try {
    const can: CanLook = { anime: true, series: true, game: true, manga: syncEnabled(), movie: Lookup.hasKey('movie') };
    let asked = 0;
    for (const it0 of needsCover(store.all(), readTried(), can)) {
      if (!can[it0.type]) continue;
      if (asked && asked % BATCH === 0) await sleep(BATCH_GAP);
      if (!awake()) return; // picks up again when the tab comes back or goes online
      const it = store.get(it0.id);
      if (!it || it.cover || it.coverCustom) continue;
      asked++;
      let cover: string | null;
      try { cover = await findCover(it); } catch (e) {
        // a bad TMDB key or the server refusing the sync key: leave that type for this run
        if ((e as Error).message === 'key' || (e as { code?: string }).code) can[it.type] = false;
        await sleep(GAP);
        continue; // not counted as tried: next run asks again
      }
      markTried(it.id);
      const fresh = store.get(it.id);
      if (cover && fresh && !fresh.cover && !fresh.coverCustom) store.update(it.id, { cover });
      await sleep(GAP);
    }
  } finally { missingBusy = false; }
}

/** Look up covers for items that have none, a few seconds after start and when the app comes back. Call once. */
export function startMissingCovers() {
  const later = () => { setTimeout(() => { void fillMissing(); }, 6000); };
  later();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') later(); });
  window.addEventListener('online', later);
}

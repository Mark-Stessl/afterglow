/**
 * Landscape pictures for console screens (the Switch, PSP, Vita, 3DS in a game's stage). Looked up in the
 * background the first time a game is opened, in this order:
 *  1. Steam: the library hero (wide key art without the logo), else the store header. Needs the app id, or
 *     the sync key to search Steam through the worker.
 *  2. PlayStation: the trophy title banner (PS3, PS4 and Vita banners are landscape).
 *  3. Wikipedia: a landscape screenshot or artwork from the game's article (no key).
 * Nothing found: the screen shows the cover whole over a blurred copy of itself (see ScreenArt).
 */
import * as Steam from './steam';
import { store } from './store';
import { enabled as syncEnabled } from './sync';

export const WIDE_V = 1;
const queue: string[] = [];
let busy = false;
const WIKI = 'https://en.wikipedia.org/w/api.php?format=json&origin=*';
const norm = (t?: string) => (t || '').toLowerCase().replace(/[-–]?\s*troph(ä|ae)en$/i, '').replace(/[™®©]/g, '').replace(/[^a-z0-9]+/g, '');

const ratio = (src: string) => new Promise<number | null>(res => {
  const i = new Image();
  i.onload = () => res(i.naturalWidth >= 300 ? i.naturalWidth / i.naturalHeight : null);
  i.onerror = () => res(null);
  i.src = src;
});
const wideEnough = async (src?: string) => !!src && ((await ratio(src)) || 0) >= 1.3;

export function queueWide(id: string) {
  const it = store.get(id);
  if (it && it.type === 'game' && !it.wideCustom && (it.wideV || 0) < WIDE_V && !queue.includes(id)) { queue.push(id); void run(); }
}

async function fromSteam(appid: number) {
  const base = `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appid}`;
  for (const f of ['library_hero.jpg', 'header.jpg']) if (await wideEnough(`${base}/${f}`)) return `${base}/${f}`;
  return null;
}

/** The game's Wikipedia article: from the stored Wikidata id, else by searching the title. */
async function articleOf(title: string, external?: string): Promise<number | null> {
  const qid = /^wikidata:(Q\d+)$/.exec(external || '')?.[1];
  if (qid) {
    const d = await fetch(`https://www.wikidata.org/w/api.php?format=json&origin=*&action=wbgetentities&ids=${qid}&props=sitelinks&sitefilter=enwiki`).then(r => r.json()).catch(() => null);
    const t = d?.entities?.[qid]?.sitelinks?.enwiki?.title;
    if (t) {
      const p = await fetch(`${WIKI}&action=query&titles=${encodeURIComponent(t)}`).then(r => r.json()).catch(() => null);
      const id = Object.keys(p?.query?.pages || {})[0];
      if (id && +id > 0) return +id;
    }
  }
  const s = await fetch(`${WIKI}&action=query&list=search&srlimit=5&srsearch=${encodeURIComponent(title + ' video game')}`).then(r => r.json()).catch(() => null);
  const want = norm(title);
  const hit = (s?.query?.search || []).find((x: { title: string }) => norm(x.title.replace(/\s*\(.*\)$/, '')) === want);
  return hit ? hit.pageid : null;
}

async function fromWikipedia(title: string, external?: string) {
  const id = await articleOf(title, external);
  if (!id) return null;
  const d = await fetch(`${WIKI}&action=query&pageids=${id}&generator=images&gimlimit=30&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=960`).then(r => r.json()).catch(() => null);
  const imgs = Object.values(d?.query?.pages || {}) as { title: string; imageinfo?: { width: number; height: number; mime: string; thumburl?: string; url: string }[] }[];
  const pick = imgs
    .map(p => ({ name: p.title, ii: p.imageinfo?.[0] }))
    // only the article's own uploads (screenshots, key art): Commons files there are photos of events and people
    .filter(x => x.ii && /\/wikipedia\/en\//.test(x.ii.url) && /jpeg|png|webp/.test(x.ii.mime) && x.ii.width >= 400 && x.ii.width / x.ii.height >= 1.3 && x.ii.width / x.ii.height <= 2.4)
    .filter(x => !/logo|icon|cover|box ?art|boxart|map|flag|signature|award|portrait|chart|diagram|commons-|wiki/i.test(x.name))
    .sort((a, b) => Number(/screenshot|gameplay|screen/i.test(b.name)) - Number(/screenshot|gameplay|screen/i.test(a.name)))[0];
  return pick ? (pick.ii!.thumburl || pick.ii!.url) : null;
}

async function run() {
  if (busy) return;
  busy = true;
  while (queue.length) {
    const id = queue.shift()!, it = store.get(id);
    if (!it || it.wideCustom || (it.wideV || 0) >= WIDE_V) continue;
    const q = it.title.replace(/[-–]?\s*Troph(ä|ae)en$/i, '').replace(/[™®©]/g, '').trim();
    let wide: string | null = null;
    try {
      const appid = it.steamAppId || (syncEnabled() ? (await Steam.find(q).catch(() => null))?.appid : undefined);
      if (appid) wide = await fromSteam(appid);
    } catch { /* next source */ }
    if (!wide && await wideEnough(it.psnIcon)) wide = it.psnIcon!;
    if (!wide && await wideEnough(it.cover)) wide = it.cover!; // the cover itself may already be landscape
    if (!wide) wide = await fromWikipedia(q, it.external).catch(() => null);
    store.update(id, { wide: wide || undefined, wideV: WIDE_V });
    await new Promise(r => setTimeout(r, 300));
  }
  busy = false;
}

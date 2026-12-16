import { useEffect, useRef, useState } from 'react';
import { PLATFORM_GROUPS, STATUS, TYPES } from '../data/constants';
import * as Lookup from '../data/lookup';
import { store, uid } from '../data/store';
import { queueCover } from '../data/covers';
import type { Item, ItemType, NewItem, Status } from '../data/types';
import { Cover } from '../components/Cover';
import { ROOMS, ROOM_ICONS } from '../rooms';
import { href } from '../router';
import { checkNewItem } from '../news';
import { SearchIcon, Segmented, Sheet, btn, cn, input, toast } from '../ui/kit';

type Draft = NewItem & { platforms?: string[] };

const DEFAULT_STATUS: Record<ItemType, Status> = { movie: 'done', game: 'active', series: 'active', anime: 'active', manga: 'active' };

function blank(type: ItemType, title: string): Draft {
  return { type, title: title.trim(), status: DEFAULT_STATUS[type], rating: 0, notes: '', cover: '', year: null, ...(type === 'game' ? { platform: 'PS5', genre: 'other' } : {}) };
}

/** Search the right source for the type, pick a result, check the details, add. */
/** The maker first, then only its consoles: a short pick instead of one long list. */
function PlatformPick({ value, owned, onChange }: { value: string; owned?: string[]; onChange: (p: string) => void }) {
  const familyOf = (p: string) => PLATFORM_GROUPS.find(([, list]) => (list as readonly string[]).includes(p))?.[0];
  const [family, setFamily] = useState(familyOf(value) || PLATFORM_GROUPS[0][0]);
  const list = (PLATFORM_GROUPS.find(([g]) => g === family)?.[1] || []).filter(p => p !== 'Andere');
  const makers = PLATFORM_GROUPS.filter(([, l]) => l.some(p => p !== 'Andere')).map(([g]) => [g, g] as const);
  return (
    <div>
      <span className="text-xs text-muted">Platform</span>
      <div className="mt-1.5"><Segmented label="Maker" color="var(--color-amber)" value={family} onChange={setFamily} options={makers} cols={2} /></div>
      {list.length > 0 && (
        <div className="mt-2">
          <Segmented key={family} label={family} color="var(--color-amber)" cols={3} value={value} onChange={onChange}
            options={list.map(p => [p, owned?.includes(p) ? p + ' ·' : p] as const)} />
        </div>
      )}
    </div>
  );
}

export function AddSheet({ open, type, onClose }: { open: boolean; type: ItemType; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Lookup.Hit[]>([]);
  const [state, setState] = useState<'idle' | 'searching' | 'error' | 'nokey' | 'loading'>('idle');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [allPlatforms, setAllPlatforms] = useState(false);
  const seq = useRef(0);

  useEffect(() => { if (!open) { setQ(''); setHits([]); setDraft(null); setState('idle'); } }, [open]);

  useEffect(() => {
    if (!open || draft) return;
    const term = q.trim();
    if (term.length < 2) { setHits([]); setState('idle'); return; }
    if (!Lookup.hasKey(type)) { setState('nokey'); return; }
    const n = ++seq.current;
    setState('searching');
    const t = setTimeout(async () => {
      try {
        const r = await Lookup.search(type, term);
        if (n === seq.current) { setHits(r); setState('idle'); }
      } catch { if (n === seq.current) { setHits([]); setState('error'); } }
    }, 350);
    return () => clearTimeout(t);
  }, [q, type, open, draft]);

  async function pick(hit: Lookup.Hit) {
    setState('loading');
    const d = blank(type, hit.title);
    try {
      const det = await Lookup.detail(type, hit);
      const { latest, completed: _c, platforms, ...rest } = det;
      Object.assign(d, Object.fromEntries(Object.entries(rest).filter(([, v]) => v != null && v !== '')));
      if (type === 'game' && platforms?.length) { d.platforms = platforms; d.platform = platforms.includes('PS5') ? 'PS5' : platforms[0]; }
      if (type === 'manga') { d.chapters = latest || null; d.chaptersRead = 0; }
      if (type === 'anime' && det.anilistId) {
        try {
          const seasons = await Lookup.animeSeasons(det.anilistId);
          if (seasons.length) d.seasonList = seasons.map(x => ({ ...x, id: uid(), seen: 0 }));
        } catch { /* one season is fine */ }
      }
    } catch {
      toast('Details could not be loaded', 'Added with what the search found');
    }
    if (!d.cover) d.cover = hit.cover;
    if (!d.year) d.year = hit.year;
    setAllPlatforms(false);
    setDraft(d);
    setState('idle');
  }

  function add() {
    if (!draft) return;
    const { platforms: _p, ...data } = draft;
    const it = store.add(data as Item);
    if (it.type === 'game') queueCover(it.id);
    if (it.type === 'anime' || it.type === 'series') checkNewItem(it.id);
    onClose();
    toast(`${it.title} added`, TYPES[it.type].label);
    location.hash = href('item', it.id);
  }

  const status = draft ? (Object.entries(STATUS[type]) as [Status, string][]) : [];

  return (
    <Sheet open={open} onClose={onClose} title={draft ? `Add ${TYPES[type].label.toLowerCase()}` : `Find ${/^[aeiou]/i.test(TYPES[type].label) ? 'an' : 'a'} ${TYPES[type].label.toLowerCase()}`}>
      {!draft ? (
        <div>
          <label className="field-wrap relative block">
            <span className="sr-only">Title</span>
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"><SearchIcon /></span>
            <input data-autofocus type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={`Which ${TYPES[type].label.toLowerCase()}?`} className={cn(input, 'min-h-16 pl-13 font-display text-lg font-semibold')} />
          </label>

          <div className="mt-4 min-h-56" aria-live="polite">
            {state === 'nokey' && (
              <p className="m-0 rounded-2xl border border-line p-4 text-sm text-muted">
                Movie search needs a free TMDB key. Add it under <a className="text-amber" href={href('data')} onClick={onClose}>Settings</a>, or add the movie by hand below.
              </p>
            )}
            {state === 'error' && <p className="m-0 p-2 text-center text-sm text-muted">The search is not reachable right now. You can add it by hand.</p>}
            {(state === 'loading' || (state === 'searching' && !hits.length)) && (
              <div role="status" aria-label={state === 'loading' ? 'Loading details' : 'Searching'} className="grid grid-cols-3 gap-3">
                {[0, 1, 2].map(n => <div key={n} className="skel aspect-[2/3] rounded-xl" />)}
              </div>
            )}
            {state !== 'loading' && hits.length > 0 && (
              <ul className="m-0 grid list-none grid-cols-3 gap-x-3 gap-y-4 p-0">
                {hits.map((h, n) => (
                  <li key={String(h.id)} className="rise min-w-0" style={{ '--i': n } as React.CSSProperties}>
                    <button type="button" onClick={() => pick(h)} className="tap group block w-full cursor-pointer text-left transition-transform duration-200 active:scale-95">
                      <span className="block aspect-[2/3] overflow-hidden rounded-xl bg-raised shadow-[0_10px_22px_-10px_#000,inset_0_0_0_1px_#ffffff14] ring-amber transition-[transform,box-shadow] duration-300 ease-[var(--ease-spring)] group-hover:-translate-y-1 group-hover:ring-2">
                        {h.thumb ? <img src={h.thumb} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center p-2 text-center font-display text-sm font-semibold text-muted">{h.title}</span>}
                      </span>
                      <span className="mt-1.5 line-clamp-2 text-[13px] font-semibold leading-tight text-text">{h.title}</span>
                      <span className="block truncate text-[12px] text-muted">{h.sub}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {state === 'idle' && q.trim().length >= 2 && !hits.length && <p className="m-0 p-2 text-center text-sm text-muted">Nothing found.</p>}
            {state === 'idle' && q.trim().length < 2 && (
              <div className="grid min-h-56 place-items-center text-center text-sm text-muted">
                <div>
                  <svg width="72" height="72" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="rise mx-auto text-amber"><path d={ROOM_ICONS[ROOMS.find(r => r.types.includes(type))!.id]} /></svg>
                  <p className="m-0 mt-3">Type a title and pick its cover.</p>
                </div>
              </div>
            )}
          </div>

          {q.trim().length >= 1 && state !== 'loading' && (
            <button type="button" className={cn(btn.secondary, 'mt-3 w-full')} onClick={() => setDraft(blank(type, q))}>
              Add “{q.trim()}” by hand
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="flex gap-4">
            <div className="w-24 shrink-0"><Cover item={{ ...(draft as Item), id: 'draft', addedAt: '', updatedAt: '' }} /></div>
            <div className="min-w-0 flex-1">
              <label className="block text-xs text-muted" htmlFor="add-title">Title</label>
              <input id="add-title" value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} className={cn(input, 'mt-1')} />
              <p className="m-0 mt-2 text-[13px] text-muted">
                {[draft.year, draft.genres?.slice(0, 3).join(', '), draft.seasonList?.length ? `${draft.seasonList.length} seasons and movies` : '', draft.chapters ? `${draft.chapters} chapters` : ''].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>

          {type === 'game' && (draft.platforms?.length && !allPlatforms ? (
            // only the platforms the game really came out on (from its Wikidata entry)
            <div>
              <span className="text-xs text-muted">Platform</span>
              <div className="mt-1.5">
                <Segmented label="Platform" color="var(--color-amber)" cols={3} value={draft.platform || ''} onChange={platform => setDraft({ ...draft, platform })}
                  options={draft.platforms.map(x => [x, x] as const)} />
              </div>
              <button type="button" className="tap mt-1 min-h-9 cursor-pointer px-1 text-[13px] text-muted underline-offset-2 hover:text-text hover:underline" onClick={() => setAllPlatforms(true)}>
                Other platform
              </button>
            </div>
          ) : (
            <PlatformPick value={draft.platform || ''} owned={draft.platforms} onChange={platform => setDraft({ ...draft, platform })} />
          ))}

          <div>
            <span className="text-xs text-muted">Status</span>
            <div className="mt-1.5">
              <Segmented label="Status" color="var(--color-amber)" value={draft.status} onChange={k => setDraft({ ...draft, status: k })} options={status} cols={status.length > 4 ? 3 : status.length} />
            </div>
          </div>

          <div className="flex gap-3">
            <button type="button" className={cn(btn.ghost, 'flex-1')} onClick={() => setDraft(null)}>Back</button>
            <button type="button" className={cn(btn.primary, 'flex-[2]')} disabled={!draft.title.trim()} onClick={add}>Add</button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

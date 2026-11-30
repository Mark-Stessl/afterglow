import { useEffect, useState } from 'react';
import { STATUS, TYPES } from '../data/constants';
import {
  catchUp, currentSeason, epTotal, mangaBehind, hoursOf, materialize, parseHours, plusOne, plusOneLabel, released, releaseInfo, releaseWords, saveManga, saveSeasons, seasonDone, seasonsOf,
} from '../data/items';
import { store, useStoreVersion } from '../data/store';
import type { Item, Season, Status } from '../data/types';
import { CinemaScreen } from '../components/CinemaScreen';
import { Cover } from '../components/Cover';
import { GameStage } from '../components/GameRoom';
import { LivingScene, Sideboard, Tv } from '../components/LivingTv';
import { OpenBook } from '../components/ReadingNook';
import { ROOMS } from '../rooms';
import { href } from '../router';
import { Chip, HoldButton, Num, Sheet, Stars, ask, btn, cn, input, toast } from '../ui/kit';
import { TrophySection } from './Trophies';
import { useCoverTint } from '../ui/coverTint';

const roomOf = (it: Item) => ROOMS.find(r => r.types.includes(it.type))!;
const fmtDate = (d: string) => new Date(d.length === 10 ? d + 'T00:00:00' : d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

const stepBtn = 'grid h-9 w-9 shrink-0 cursor-pointer touch-none select-none place-items-center rounded-full bg-raised text-lg leading-none text-text shadow-[inset_0_1px_0_#ffffff14] transition-[background-color,transform,opacity] duration-150 hover:bg-line active:scale-90 disabled:cursor-default disabled:bg-transparent disabled:text-muted disabled:opacity-40 disabled:shadow-none pointer-coarse:h-11 pointer-coarse:w-11';

/** − value + ; hold either button to keep counting. `get` reads the live value so held repeats never use a stale one. */
function Stepper({ value, max, onChange, label, get }: { value: number; max?: number | null; onChange: (n: number) => void; label: string; get: () => number }) {
  const step = (d: number) => { const n = get() + d; if (n < 0 || (max && n > max)) return; onChange(n); };
  return (
    <div className="inline-flex items-center rounded-full border border-line bg-ink/60 p-1 shadow-[inset_0_1px_3px_#0006]" role="group" aria-label={label}>
      <HoldButton className={stepBtn} label={`One less (${label})`} disabled={value <= 0} onStep={() => step(-1)}>−</HoldButton>
      <span className="min-w-[4.25rem] text-center text-[15px] font-semibold tabular-nums"><Num value={value} />{max ? <span className="font-normal text-muted"> / {max}</span> : null}</span>
      <HoldButton className={stepBtn} label={`One more (${label})`} disabled={!!max && value >= max} onStep={() => step(1)}>+</HoldButton>
    </div>
  );
}

function Seasons({ item, light }: { item: Item; light: string }) {
  const list = seasonsOf(item);
  const edit = (i: number, patch: Partial<Season>) => {
    const fresh = store.get(item.id)!;
    const next = materialize(fresh);
    Object.assign(next[i], patch);
    saveSeasons(fresh, next);
  };
  const behind = list.some(x => x.format !== 'MOVIE' && released(x) > (x.seen || 0));
  // the season you are on is "On now" in the guide
  const now = list.every(seasonDone) ? null : currentSeason(item)?.id;
  const shows = list.filter(x => x.format !== 'MOVIE');
  const movies = list.filter(x => x.format === 'MOVIE');
  return (
    <section className="mt-10">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="m-0 text-xl font-semibold">TV guide</h2>
        <span className="flex items-center gap-3 text-[13px] text-muted">
          {item.type === 'anime' ? 'Seasons and movies' : 'Seasons'}
          {behind && <button type="button" className={cn(btn.secondary, btn.small)} onClick={() => catchUp(store.get(item.id)!)}>Mark all watched</button>}
        </span>
      </div>
      <ul className="m-0 mt-3 list-none overflow-hidden rounded-xl border border-line bg-surface p-0">
        {list.map((x, i) => {
          const done = seasonDone(x);
          const max = epTotal(x);
          const out = released(x);
          const behind = x.aired != null && max && out < max ? `${out} out` : '';
          const on = x.id === now;
          const slot = x.format === 'MOVIE' ? `M${movies.length > 1 ? movies.indexOf(x) + 1 : ''}` : `S${shows.indexOf(x) + 1}`;
          return (
            <li key={x.id} className={cn('grid grid-cols-[3.25rem_1fr] border-t border-line first:border-t-0 sm:grid-cols-[4rem_1fr]', on && 'bg-raised')}>
              <div className="flex items-center justify-center border-r border-line font-display text-lg font-semibold tabular-nums"
                style={{ color: on || done ? light : 'var(--color-muted)', boxShadow: on ? `inset 3px 0 0 ${light}` : undefined }}>{slot}</div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <div className="min-w-0 flex-1 basis-44">
                <div className="flex items-center gap-2 font-semibold">
                  {x.label}
                  {on && <span className="rounded px-1.5 py-0.5 text-[11px] font-semibold text-ink" style={{ background: light }}>On now</span>}
                  {done && <span className="sr-only">(seen)</span>}
                  {x.airing === 'RELEASING' && <span className="rounded bg-raised px-1.5 py-0.5 text-[11px] font-semibold text-muted">Airing</span>}
                </div>
                {(x.title && x.title !== item.title) || x.year || behind ? (
                  <div className="truncate text-[13px] text-muted">{[x.title !== item.title ? x.title : '', x.year, behind].filter(Boolean).join(' · ')}</div>
                ) : null}
              </div>
              {x.format === 'MOVIE' || (!max && item.type === 'series' && !item.seasonList?.length) ? (
                <Chip on={done} onClick={() => edit(i, { complete: !done, seen: !done ? (x.episodes || 1) : 0 })}>{done ? 'Seen' : 'Mark seen'}</Chip>
              ) : (
                <Stepper label={`${x.label} episodes`} value={x.seen || 0} max={max} get={() => seasonsOf(store.get(item.id)!)[i]?.seen || 0} onChange={n => edit(i, { seen: n, complete: !!max && n >= max })} />
              )}
            </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Manga({ item }: { item: Item }) {
  const read = Math.floor(item.chaptersRead || 0);
  return (
    <section className="mt-10">
      <h2 className="m-0 text-xl font-semibold">Chapters</h2>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface px-4 py-3">
        <div className="text-sm text-muted">
          {item.chapters ? `${mangaBehind(item)} left` : 'Total unknown'}
          {item.mdStatus && ` · ${item.mdStatus}`}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {!!item.chapters && read < Math.floor(item.chapters) && (
            <button type="button" className={cn(btn.secondary, btn.small)} onClick={() => catchUp(store.get(item.id)!)}>Mark all read</button>
          )}
          <Stepper label="Chapters read" value={read} max={item.chapters ? Math.floor(item.chapters) : null}
            get={() => Math.floor(store.get(item.id)?.chaptersRead || 0)} onChange={n => saveManga(store.get(item.id)!, { chaptersRead: n })} />
        </div>
      </div>
    </section>
  );
}

function Playtime({ item }: { item: Item }) {
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState('');
  const h = hoursOf(item);
  const src = item.playH != null ? 'Entered by you' : item.playSrc === 'steam' ? 'From Steam' : item.playSrc === 'psn' ? 'From PlayStation' : '';
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3">
      <div>
        <div className="font-display text-2xl font-semibold tabular-nums">{h != null ? (h < 1 && h > 0 ? `${Math.max(1, Math.round(h * 60))} min` : `${Math.round(h).toLocaleString('en')} h`) : '—'}</div>
        <div className="text-[13px] text-muted">{h != null ? src : 'No playtime yet'}</div>
      </div>
      <div className="flex gap-2">
        {h != null && <button type="button" className={cn(btn.secondary, btn.small)} onClick={() => store.update(item.id, { playH: Math.round(((item.playH ?? Math.round(h)) + 1) * 10) / 10 })}>+1 h</button>}
        <button type="button" className={cn(btn.secondary, btn.small)} onClick={() => { setVal(h != null ? String(Math.round(h * 10) / 10) : ''); setOpen(true); }}>{h != null ? 'Change' : 'Enter'}</button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Playtime">
        <form onSubmit={e => {
          e.preventDefault();
          const n = parseHours(val);
          if (n === undefined) { toast('That is not a number of hours'); return; }
          store.update(item.id, { playH: n });
          setOpen(false);
        }}>
          <label className="block"><span className="text-xs text-muted">Hours (empty: use the automatic value)</span>
            <input data-autofocus inputMode="decimal" value={val} onChange={e => setVal(e.target.value)} className={cn(input, 'mt-1')} placeholder="e.g. 42.5" /></label>
          <button type="submit" className={cn(btn.primary, 'mt-4 w-full')}>Save</button>
        </form>
      </Sheet>
    </div>
  );
}

/** Shrink a picked image to a small JPEG data URL, so it fits in localStorage and sync. */
function shrinkImage(file: File, max = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const r = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * r);
      c.height = Math.round(img.height * r);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
    img.src = url;
  });
}

/** Set the cover by hand: an image link, or a picture from this device. Marked custom so automatic cover searches leave it alone. */
function CoverEditor({ item }: { item: Item }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [preview, setPreview] = useState('');
  const missing = !item.cover;
  const save = (cover: string) => {
    store.update(item.id, { cover, coverCustom: !!cover });
    setOpen(false);
    toast(cover ? 'Cover saved' : 'Cover removed');
  };
  return (
    <>
      <button type="button" aria-label={missing ? 'Add a cover' : 'Change the cover'}
        className={cn(missing ? btn.primary : btn.ghost, btn.small, 'gap-1.5')}
        onClick={() => { setUrl(item.cover && !item.cover.startsWith('data:') ? item.cover : ''); setPreview(item.cover || ''); setOpen(true); }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2" /><path d="m4 16 4.5-4.5a1.5 1.5 0 0 1 2.1 0L16 17M14 13l1.5-1.5a1.5 1.5 0 0 1 2.1 0L20 14" /><circle cx="9" cy="8" r="1.5" /></svg>
        {missing ? 'Add cover' : 'Cover'}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={missing ? 'Add a cover' : 'Change the cover'}>
        <div className="grid gap-5 sm:grid-cols-[140px_1fr]">
          <div className="mx-auto w-32 sm:w-full">
            {preview
              ? <img src={preview} alt="New cover" className="aspect-[2/3] w-full rounded-md border border-line object-cover" onError={() => setPreview('')} />
              : <div className="grid aspect-[2/3] w-full place-items-center rounded-md border border-dashed border-line px-3 text-center text-[13px] text-muted">No cover yet</div>}
          </div>
          <div className="flex flex-col gap-4">
            <label className="block"><span className="text-xs text-muted">Image link</span>
              <input data-autofocus inputMode="url" value={url} placeholder="https://…" className={cn(input, 'mt-1')}
                onChange={e => { setUrl(e.target.value); setPreview(e.target.value.trim()); }} /></label>
            <label className={cn(btn.secondary, 'cursor-pointer')}>
              Choose a picture
              <input type="file" accept="image/*" className="sr-only" onChange={async e => {
                const f = e.target.files?.[0];
                if (!f) return;
                try { const d = await shrinkImage(f); setPreview(d); setUrl(''); } catch { toast('That picture could not be read'); }
              }} />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btn.primary} disabled={!preview} onClick={() => save(preview)}>Save cover</button>
              {!missing && <button type="button" className={btn.ghost} onClick={() => save('')}>Remove</button>}
            </div>
          </div>
        </div>
      </Sheet>
    </>
  );
}

export function Detail({ id }: { id: string }) {
  useStoreVersion();
  const item = store.get(id);
  const [notes, setNotes] = useState(item?.notes || '');
  useEffect(() => { setNotes(store.get(id)?.notes || ''); }, [id]);
  useEffect(() => { document.title = item ? `${item.title} · Afterglow` : 'Not found · Afterglow'; }, [item]);

  if (!item) {
    return (
      <section className="mx-auto max-w-3xl px-5 py-16 text-center">
        <h1 className="m-0 font-display text-lg font-semibold">This item is gone</h1>
        <p className="m-0 mt-1 text-sm text-muted">It was deleted, or the link is from another device that has not synced yet.</p>
        <a href={href()} className={cn(btn.secondary, 'mt-4 no-underline')}>Back home</a>
      </section>
    );
  }

  const room = roomOf(item);
  const plus = plusOneLabel(item);
  const tint = useCoverTint(item.cover);
  const rel = releaseInfo(item);
  const meta = [TYPES[item.type].label, item.platform, item.year, item.runtime ? `${item.runtime} min` : '', item.kind && item.type === 'manga' ? item.kind : ''].filter(Boolean);
  const del = async () => {
    if (!(await ask(`Delete ${item.title}?`, { text: 'You can undo it right after.', ok: 'Delete', danger: true }))) return;
    const copy = JSON.parse(JSON.stringify(item)) as Item;
    store.remove(item.id);
    location.hash = href(room.id);
    toast(`${copy.title} deleted`, undefined, { label: 'Undo', run: () => { store.add(copy); } });
  };

  return (
    <article data-room={room.id} className="room-page relative mx-auto w-full max-w-4xl px-5 pt-6 pb-28 md:pb-12">
      {/* the room's own material behind the page, as in its library (index.css: .room-backdrop) */}
      <div aria-hidden="true" className="room-backdrop" />
      {/* top row: back to the room, and the cover (it belongs to the picture, not to the rating and +1 below) */}
      <div className="flex items-center justify-between gap-3">
        <a href={href(room.id)} className="inline-flex min-h-11 items-center gap-2 text-sm text-muted no-underline hover:text-text">
          <span aria-hidden="true">←</span> {room.name}
        </a>
        <CoverEditor item={item} />
      </div>

      {item.type === 'movie' && <CinemaScreen key={item.id} item={item} className="mt-4" />}
      {item.type === 'game' && <GameStage key={item.id} item={item} className="mt-4" />}
      {item.type === 'manga' && <OpenBook key={item.id} item={item} className="mt-4" />}
      {(item.type === 'series' || item.type === 'anime') && (
        <LivingScene className="mt-4">
          <Tv key={item.id} item={item} type={item.type} className="mx-auto w-full max-w-[560px] sm:w-[66%]" />
          <Sideboard />
          <div aria-hidden="true" className="-mx-4 h-5 bg-[linear-gradient(180deg,#4a3b2f,#2c2219)] sm:-mx-8" />
        </LivingScene>
      )}

      <header className="relative mt-4 grid gap-6 sm:grid-cols-[200px_1fr] sm:gap-8">
        {/* the cover's own colour, a soft light behind cover and title */}
        <div aria-hidden="true" className={cn('cover-glow', tint && 'is-on')} style={tint ? { '--tint': tint } as React.CSSProperties : undefined} />
        <div className="mx-auto w-44 max-sm:hidden sm:mx-0 sm:w-full"><div className="card-frame relative"><Cover item={item} /></div></div>
        <div className="min-w-0">
          <h1 className="item-title m-0 text-3xl font-bold leading-tight text-balance sm:text-4xl">{item.title}</h1>
          <p className="m-0 mt-2 text-muted">{meta.join(' · ')}</p>
          {item.genres?.length ? <p className="m-0 mt-1 text-[13px] text-muted/80">{item.genres.slice(0, 4).join(', ')}</p> : null}
          {rel && (() => {
            const w = releaseWords(rel);
            return (
              <div role="note" className="mt-3 flex items-center gap-3 rounded-xl border border-amber/50 bg-amber/10 px-4 py-3">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-amber" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>
                <div className="min-w-0">
                  <div className="font-display text-[15px] font-semibold text-amber">Not out yet</div>
                  <div className="text-[14px] text-text">{rel.date ? <>Comes out {w.long}{w.inDays && <span className="text-muted"> · {w.inDays}</span>}</> : <>Comes out {w.long}</>}</div>
                </div>
              </div>
            );
          })()}

          <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Status">
            {(Object.entries(STATUS[item.type]) as [Status, string][]).map(([k, l]) => (
              <Chip key={k} on={item.status === k} onClick={() => store.update(item.id, { status: k })}>{l}</Chip>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <Stars value={item.rating || 0} onChange={n => store.update(item.id, { rating: n })} />
            {plus && (
              <HoldButton className={cn(btn.primary, 'touch-none select-none')} onStep={() => { const it = store.get(item.id); if (it) plusOne(it); }}>
                +1 {plus.toLowerCase()}
              </HoldButton>
            )}
          </div>
          {item.type === 'game' && <Playtime item={item} />}
        </div>
      </header>

      {(item.type === 'anime' || item.type === 'series') && <Seasons item={item} light={room.light} />}
      {item.type === 'manga' && <Manga item={item} />}
      {item.type === 'game' && <TrophySection item={item} />}

      <section className="mt-10">
        <label htmlFor="notes" className="text-xl font-semibold font-display">Notes</label>
        <textarea id="notes" rows={3} value={notes} onChange={e => setNotes(e.target.value)}
          onBlur={() => { if (notes !== (item.notes || '')) store.update(item.id, { notes }); }}
          placeholder="Anything you want to remember" className={cn(input, 'mt-3 py-2.5')} />
      </section>

      {item.summary && (
        <section className="mt-8">
          <h2 className="m-0 text-xl font-semibold">About</h2>
          <p className="m-0 mt-2 max-w-[70ch] text-[15px] leading-relaxed text-muted">{item.summary}</p>
        </section>
      )}

      <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-[13px] text-muted">
        <span>Added {fmtDate(item.addedAt)}{item.finishedAt ? ` · finished ${fmtDate(item.finishedAt)}` : ''}</span>
        <button type="button" className={cn(btn.danger, btn.small)} onClick={del}>Delete</button>
      </footer>
    </article>
  );
}

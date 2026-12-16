import { tick } from '../ui/sound';
import { useEffect, useRef, useState } from 'react';
import { STATUS, TYPES } from '../data/constants';
import {
  catchUp, currentSeason, finishCurrent, watchTime, epTotal, mangaBehind, hoursOf, materialize, parseHours, plusOne, plusOneLabel, released, releaseInfo, releaseWords, saveManga, saveSeasons, seasonDone, seasonsOf,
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
import { BackLink, Chip, HoldButton, PressHold, Num, Segmented, Sheet, Stars, Panel, ask, btn, cn, input, toast } from '../ui/kit';
import { TrophySection } from './Trophies';
import { progress } from '../data/trophies';
import { useCoverTint } from '../ui/coverTint';

const roomOf = (it: Item) => ROOMS.find(r => r.types.includes(it.type))!;
const fmtDate = (d: string) => new Date(d.length === 10 ? d + 'T00:00:00' : d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

const stepBtn = 'grid h-9 w-9 shrink-0 cursor-pointer touch-none select-none place-items-center rounded-full bg-raised text-lg leading-none text-text shadow-[inset_0_1px_0_#ffffff14] transition-[background-color,transform,opacity] duration-150 hover:bg-line active:scale-90 disabled:cursor-default disabled:bg-transparent disabled:text-muted disabled:opacity-40 disabled:shadow-none pointer-coarse:h-11 pointer-coarse:w-11';

/**
 * − value + . Hold − to count down; with `hold`, holding + fills up and then takes the big step (the whole
 * season, every chapter), otherwise holding + keeps counting. `get` reads the live value for held repeats.
 */
function Stepper({ value, max, onChange, label, get, hold }: { value: number; max?: number | null; onChange: (n: number) => void; label: string; get: () => number; hold?: () => void }) {
  const step = (d: number) => { const n = get() + d; if (n < 0 || (max && n > max)) return; tick(); onChange(n); };
  return (
    <div className="inline-flex items-center rounded-full border border-line bg-ink/60 p-1 shadow-[inset_0_1px_3px_#0006]" role="group" aria-label={label}>
      <HoldButton className={stepBtn} label={`One less (${label})`} disabled={value <= 0} onStep={() => step(-1)}>−</HoldButton>
      <span className="min-w-[4.25rem] text-center text-[15px] font-semibold tabular-nums"><Num value={value} />{max ? <span className="font-normal text-muted"> / {max}</span> : null}</span>
      {hold
        ? <PressHold className={cn(stepBtn, 'p-0')} label={`One more, hold for all (${label})`} onTap={() => step(1)} onHold={hold}>+</PressHold>
        : <HoldButton className={stepBtn} label={`One more (${label})`} disabled={!!max && value >= max} onStep={() => step(1)}>+</HoldButton>}
    </div>
  );
}

/** Hold +: run a big step, buzz, and offer Undo with the item as it was. */
function bigStep(id: string, run: (it: Item) => number, title: string, unit: [string, string]) {
  const it = store.get(id); if (!it) return;
  const before = JSON.parse(JSON.stringify(it)) as Item;
  const n = run(it);
  if (!n) return;
  tick(); navigator.vibrate?.(12);
  toast(title, `${n} ${n === 1 ? unit[0] : unit[1]} marked`, { label: 'Undo', run: () => store.restore(before) });
}

/** The picked season's own cover, fading in when you switch seasons; gone if it does not load. */
function SeasonCover({ src }: { src: string }) {
  const [state, setState] = useState<'loading' | 'ok' | 'failed'>('loading');
  if (state === 'failed') return null;
  return (
    <img src={src} alt="" loading="lazy" onLoad={() => setState('ok')} onError={() => setState('failed')}
      className={cn('aspect-[2/3] w-[64px] shrink-0 rounded-md object-cover shadow-[0_6px_16px_#000a,0_0_0_1px_#ffffff14] transition-opacity duration-300 sm:w-[76px]', state === 'ok' ? 'opacity-100' : 'opacity-0')} />
  );
}

function Seasons({ item, light, onCover }: { item: Item; light: string; onCover?: (url: string | undefined) => void }) {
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
  const nowAt = list.findIndex(x => x.id === now);
  // the picked season (its episodes are counted below the tiles): the one you are on to start with
  const [sel, setSel] = useState(Math.max(0, nowAt));
  const cur = list[Math.min(sel, list.length - 1)];
  // the page's big cover shows the picked season too
  useEffect(() => { onCover?.(cur?.cover || undefined); }, [cur?.cover]); // eslint-disable-line react-hooks/exhaustive-deps
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setSel(Math.max(0, nowAt));
    const el = rail.current, tile = el?.children[Math.max(0, nowAt)] as HTMLElement | undefined;
    if (el && tile && nowAt > 0) el.scrollLeft = tile.offsetLeft - el.offsetLeft - (el.clientWidth - tile.offsetWidth) / 2;
  }, [item.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="mt-10">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="m-0 text-xl font-semibold">TV guide</h2>
        <span className="flex items-center gap-3 text-[13px] text-muted">
          <span className="max-sm:hidden">{item.type === 'anime' ? 'Seasons and movies' : 'Seasons'}</span>
          {behind && <button type="button" className={cn(btn.secondary, btn.small)} onClick={() => catchUp(store.get(item.id)!)}>Mark all watched</button>}
        </span>
      </div>
      {/* the seasons side by side as small tiles; tap one to count its episodes in the panel below */}
      <div ref={rail} role="group" aria-label="Seasons" className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
        {list.map((x, i) => {
          const done = seasonDone(x);
          const max = epTotal(x);
          const movie = x.format === 'MOVIE';
          const slot = movie ? `M${movies.length > 1 ? movies.indexOf(x) + 1 : ''}` : `S${shows.indexOf(x) + 1}`;
          const seen = x.seen || 0;
          const share = movie ? (done ? 1 : 0) : max ? Math.min(1, seen / max) : 0;
          const picked = i === sel;
          return (
            <button key={x.id} type="button" aria-pressed={picked} aria-label={`${x.label}${done ? ', seen' : ''}`} onClick={() => setSel(i)}
              className={cn('relative w-[92px] shrink-0 cursor-pointer rounded-xl border bg-surface px-2.5 pb-2.5 pt-2 text-left transition-colors pointer-coarse:w-[100px]',
                picked ? 'bg-raised' : 'border-line hover:border-muted')}
              style={picked ? { borderColor: light, boxShadow: `0 0 0 1px ${light}, 0 0 18px color-mix(in oklab, ${light} 25%, transparent)` } : undefined}>
              <span className="flex items-center justify-between font-display text-[15px] font-semibold" style={{ color: done || x.id === now ? light : undefined }}>
                {slot}
                {done ? <span aria-label="seen" className="text-[12px]">✓</span> : x.id === now ? <i aria-label="on now" className="h-2 w-2 rounded-full" style={{ background: light, boxShadow: `0 0 8px ${light}` }} /> : null}
              </span>
              <span className="block text-[12px] tabular-nums text-muted">{movie ? (done ? 'Seen' : 'Movie') : `${seen}${max ? ` / ${max}` : ''}`}</span>
              <span aria-hidden="true" className="mt-1.5 block h-1 overflow-hidden rounded-full bg-ink/70"><span className="block h-full rounded-full" style={{ width: `${share * 100}%`, background: light }} /></span>
            </button>
          );
        })}
      </div>

      {cur && (() => {
        const x = cur, i = sel;
        const done = seasonDone(x);
        const max = epTotal(x);
        const out = released(x);
        const behindHere = x.aired != null && max && out < max ? `${out} out` : '';
        const movie = x.format === 'MOVIE';
        return (
          <div role="region" aria-label={x.label} className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-xl border border-line bg-surface px-4 py-3">
            {x.cover && <SeasonCover key={x.id} src={x.cover} />}
            <div className="min-w-0 flex-1 basis-40">
              <div className="flex items-center gap-2 font-semibold">
                {x.label}
                {x.id === now && <span className="rounded px-1.5 py-0.5 text-[11px] font-semibold text-ink" style={{ background: light }}>On now</span>}
                {x.airing === 'RELEASING' && <span className="rounded bg-raised px-1.5 py-0.5 text-[11px] font-semibold text-muted">Airing</span>}
              </div>
              {(x.title && x.title !== item.title) || x.year || behindHere ? (
                <div className="truncate text-[13px] text-muted">{[x.title !== item.title ? x.title : '', x.year, behindHere].filter(Boolean).join(' · ')}</div>
              ) : null}
            </div>
            {movie || (!max && item.type === 'series' && !item.seasonList?.length) ? (
              <Chip on={done} onClick={() => edit(i, { complete: !done, seen: !done ? (x.episodes || 1) : 0 })}>{done ? 'Seen' : 'Mark seen'}</Chip>
            ) : (
              <div className="flex flex-col items-end gap-1">
                <Stepper label={`${x.label} episodes`} value={x.seen || 0} max={max} get={() => seasonsOf(store.get(item.id)!)[i]?.seen || 0} onChange={n => edit(i, { seen: n, complete: !!max && n >= max })}
                  hold={out - (x.seen || 0) > 1 ? () => bigStep(item.id, () => { const n = out - (seasonsOf(store.get(item.id)!)[i]?.seen || 0); if (n > 0) edit(i, { seen: out, complete: !!x.episodes && out >= x.episodes }); return Math.max(0, n); }, `${x.label} caught up`, ['episode', 'episodes']) : undefined} />
                {out - (x.seen || 0) > 1 && <span className="text-[11px] text-muted">Hold + for the whole season</span>}
              </div>
            )}
          </div>
        );
      })()}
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
          {!!item.chapters && Math.floor(item.chapters) - read > 1 && <span className="text-[11px] text-muted">Hold + for all chapters</span>}
          <Stepper label="Chapters read" value={read} max={item.chapters ? Math.floor(item.chapters) : null}
            hold={item.chapters && Math.floor(item.chapters) - read > 1 ? () => bigStep(item.id, it => finishCurrent(it).n, 'All caught up', ['chapter', 'chapters']) : undefined}
            get={() => Math.floor(store.get(item.id)?.chaptersRead || 0)} onChange={n => saveManga(store.get(item.id)!, { chaptersRead: n })} />
        </div>
      </div>
    </section>
  );
}

/** A tile on the item page: a glance at one thing; tapping it opens the whole of it. */
function Tile({ title, icon, onOpen, wide, order, extra, children }: { title: string; icon: string; onOpen: () => void; wide?: boolean; order: number; extra?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className={cn('key rise relative flex min-w-0 flex-col justify-between gap-2.5 rounded-[20px] border border-line bg-surface px-4 py-3', wide ? 'col-span-2' : 'min-h-[118px]')} style={{ '--i': order } as React.CSSProperties}>
      <button type="button" aria-label={title} onClick={onOpen} className="tap absolute inset-0 cursor-pointer rounded-[20px]" />
      <div className="pointer-events-none flex items-center justify-between text-[12px] font-bold uppercase tracking-[0.08em] text-muted">
        {title}
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-amber"><path d={icon} /></svg>
      </div>
      <div className="pointer-events-none min-w-0">{children}</div>
      {extra}
    </div>
  );
}

const TILE_ICONS = {
  clock: 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17ZM12 7.5V12l3 2',
  cup: 'M8 4h8v5a4 4 0 0 1-8 0ZM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 13v4M8 21h8M9.5 17h5',
  pen: 'M4 20l4-1L19 8a2.1 2.1 0 0 0-3-3L5 16ZM14 7l3 3',
  info: 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17ZM12 11v5M12 8h.01',
};
/** Letters never get into the field: up to 6 digits, then one comma or dot with one digit. */
const onlyHours = (v: string) => v.replace(/[^\d.,]/g, '').match(/^\d{0,6}([.,]\d?)?/)![0];
const big = 'font-display text-[28px] font-bold leading-none tabular-nums';

function Playtime({ item }: { item: Item }) {
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState('');
  const h = hoursOf(item);
  const edit = () => { setVal(h != null ? String(Math.round(h * 10) / 10) : ''); setOpen(true); };
  return (
    <>
      <Tile title="Playtime" icon={TILE_ICONS.clock} order={0} onOpen={edit}
        extra={h != null ? <button type="button" className={cn(btn.secondary, btn.small, 'relative self-start')} onClick={() => { tick(); store.update(item.id, { playH: Math.round(((item.playH ?? Math.round(h)) + 1) * 10) / 10 }); }}>+1 h</button> : null}>
        {h == null ? <span className="text-sm text-muted">Tap to enter</span>
          : h < 1 && h > 0 ? <span className={big}>{Math.max(1, Math.round(h * 60))} min</span>
            : <span className={big}><Num value={Math.round(h)} /> h</span>}
      </Tile>
      <Sheet open={open} onClose={() => setOpen(false)} title="Playtime">
        <form onSubmit={e => {
          e.preventDefault();
          const n = parseHours(val);
          if (n === undefined) { toast('That is not a number of hours'); return; }
          store.update(item.id, { playH: n });
          setOpen(false);
        }}>
          <label className="block"><span className="text-xs text-muted">Hours played</span>
            <input data-autofocus inputMode="decimal" value={val} onChange={e => setVal(onlyHours(e.target.value))} className={cn(input, 'mt-1')} placeholder="e.g. 42.5" /></label>
          <button type="submit" className={cn(btn.primary, 'mt-4 w-full')}>Save</button>
        </form>
      </Sheet>
    </>
  );
}

function Trophies({ item, room }: { item: Item; room: string }) {
  const [open, setOpen] = useState(false);
  const p = progress(item.trophies || []);
  return (
    <>
      <Tile title="Trophies" icon={TILE_ICONS.cup} order={1} onOpen={() => setOpen(true)}>
        {p.total ? (
          <>
            <span className={big}><Num value={p.done} />/{p.total}</span>
            <span className="mt-2 block h-[7px] overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-room-trophies transition-[width] duration-500 ease-[var(--ease-out-quint)]" style={{ width: `${p.pct}%` }} /></span>
          </>
        ) : <span className="text-sm text-muted">No list yet</span>}
      </Tile>
      <Panel open={open} onClose={() => setOpen(false)} title="Trophies" room={room}>
        <TrophySection item={item} />
      </Panel>
    </>
  );
}

/** What you write and what you read about it: two wide tiles that show a little and open for the rest. */
function NotesAndAbout({ item }: { item: Item }) {
  const [open, setOpen] = useState<'notes' | 'about' | null>(null);
  const [notes, setNotes] = useState(item.notes || '');
  const save = () => { if (notes !== (store.get(item.id)?.notes || '')) store.update(item.id, { notes }); };
  const when = [item.year, `added ${fmtDate(item.addedAt)}`, item.finishedAt ? `finished ${fmtDate(item.finishedAt)}` : ''].filter(Boolean).join(' · ');
  return (
    <>
      <Tile title="Notes" icon={TILE_ICONS.pen} order={2} wide onOpen={() => { setNotes(item.notes || ''); setOpen('notes'); }}>
        <p className={cn('m-0 line-clamp-2 whitespace-pre-line break-words text-sm', !item.notes && 'text-muted')}>{item.notes || 'Write something'}</p>
      </Tile>
      <Tile title="About" icon={TILE_ICONS.info} order={3} wide onOpen={() => setOpen('about')}>
        {item.summary && <p className="m-0 mb-1.5 line-clamp-2 text-sm">{item.summary}</p>}
        <p className="m-0 text-[12.5px] text-muted">{when}</p>
      </Tile>
      <Sheet open={open === 'notes'} onClose={() => { save(); setOpen(null); }} title="Notes">
        <textarea data-autofocus aria-label="Notes" rows={8} value={notes} onChange={e => setNotes(e.target.value)} onBlur={save}
          placeholder="Anything you want to remember" className={cn(input, 'py-2.5')} />
      </Sheet>
      <Sheet open={open === 'about'} onClose={() => setOpen(null)} title="About">
        {item.summary ? <p className="m-0 text-[15px] leading-relaxed">{item.summary}</p> : <p className="m-0 text-sm text-muted">No description for this one.</p>}
        {item.genres?.length ? <p className="m-0 mt-3 text-[13px] text-muted">{item.genres.join(', ')}</p> : null}
        <p className="m-0 mt-3 text-[13px] text-muted">{when}</p>
      </Sheet>
    </>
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
function CoverEditor({ item, open, setOpen }: { item: Item; open: boolean; setOpen: (o: boolean) => void }) {
  const [url, setUrl] = useState('');
  const [preview, setPreview] = useState('');
  const missing = !item.cover;
  useEffect(() => {
    if (!open) return;
    setUrl(item.cover && !item.cover.startsWith('data:') ? item.cover : '');
    setPreview(item.cover || '');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = (cover: string) => {
    store.update(item.id, { cover, coverCustom: !!cover });
    setOpen(false);
    toast(cover ? 'Cover saved' : 'Cover removed');
  };
  return (
    <>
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

/** The ⋯ key at the top: the things you need rarely, in a small menu that grows out of it. */
function MoreMenu({ actions }: { actions: { label: string; run: () => void; danger?: boolean }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative z-20" onKeyDown={e => { if (e.key === 'Escape') setOpen(false); }}>
      <button type="button" aria-label="More" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)}
        className="key grid h-12 w-12 cursor-pointer place-items-center rounded-2xl border border-line bg-raised text-text">
        <svg width="26" height="26" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01" /></svg>
      </button>
      {open && <button type="button" tabIndex={-1} aria-label="Close menu" className="fixed inset-0 cursor-default" onClick={() => setOpen(false)} />}
      <div role="menu" inert={!open}
        className={cn('absolute right-0 top-14 w-56 origin-top-right rounded-2xl border border-line bg-raised/95 p-1.5 shadow-[0_20px_50px_#000b] backdrop-blur-xl transition-[transform,opacity] duration-300 ease-[var(--ease-spring)]', open ? 'opacity-100' : 'pointer-events-none scale-75 opacity-0')}>
        {actions.map(a => (
          <button key={a.label} type="button" role="menuitem" onClick={() => { setOpen(false); a.run(); }}
            className={cn('tap block w-full cursor-pointer rounded-xl px-3.5 py-3 text-left text-[15px] font-medium hover:bg-white/[0.07] active:bg-white/10', a.danger ? 'text-[#ff8a8d]' : 'text-text')}>{a.label}</button>
        ))}
      </div>
    </div>
  );
}

export function Detail({ id }: { id: string }) {
  useStoreVersion();
  const item = store.get(id);
  const [coverOpen, setCoverOpen] = useState(false);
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
  const [seasonCover, setSeasonCover] = useState<string | undefined>();
  useEffect(() => setSeasonCover(undefined), [item.id]);
  const tint = useCoverTint(seasonCover || item.cover);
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
    <article data-room={room.id} className="room-page relative mx-auto w-full max-w-4xl px-5 pt-6 pb-28 md:pb-24">
      {/* the room's own material behind the page, as in its library (index.css: .room-backdrop) */}
      <div aria-hidden="true" className="room-backdrop" />
      {/* top row: back to the room, and the cover (it belongs to the picture, not to the rating and +1 below) */}
      <div className="z-20! flex items-center justify-between gap-3">
        <BackLink to={href(room.id)}>{room.name}</BackLink>
        <div className="flex items-center gap-2">
          {!item.cover && <button type="button" className={cn(btn.primary, btn.small)} onClick={() => setCoverOpen(true)}>Add cover</button>}
          <MoreMenu actions={[...(item.cover ? [{ label: 'Change cover', run: () => setCoverOpen(true) }] : []), { label: 'Delete', run: del, danger: true }]} />
        </div>
        <CoverEditor item={item} open={coverOpen} setOpen={setCoverOpen} />
      </div>

      {/* the room's scene is now only the mood behind cover and title */}
      <div className="relative mt-3">
        <div aria-hidden="true" inert className="scene-bg">
          {item.type === 'movie' && <CinemaScreen key={item.id} item={item} />}
          {item.type === 'game' && <GameStage key={item.id} item={item} />}
          {item.type === 'manga' && <OpenBook key={item.id} item={item} />}
          {(item.type === 'series' || item.type === 'anime') && (
            <LivingScene className="mt-0">
              <Tv key={item.id + (seasonCover || '')} item={seasonCover ? { ...item, cover: seasonCover } : item} type={item.type} className="mx-auto w-full max-w-[560px] sm:w-[66%]" />
              <Sideboard />
              <div className="-mx-4 h-5 bg-[linear-gradient(180deg,#4a3b2f,#2c2219)] sm:-mx-8" />
            </LivingScene>
          )}
        </div>

      <header className="relative flex items-end gap-4 pt-20 sm:gap-8 sm:pt-28">
        {/* the cover's own colour, a soft light behind cover and title */}
        <div aria-hidden="true" className={cn('cover-glow', tint && 'is-on')} style={tint ? { '--tint': tint } as React.CSSProperties : undefined} />
        <div className="w-26 shrink-0 sm:w-[200px]"><div className="card-frame relative"><Cover key={seasonCover || 'main'} item={seasonCover ? { ...item, cover: seasonCover } : item} /></div></div>
        <div className="min-w-0 flex-1">
          <h1 className="item-title m-0 text-2xl font-bold leading-tight text-balance break-words sm:text-4xl">{item.title}</h1>
          <p className="m-0 mt-1.5 text-[13px] text-muted sm:text-base">{meta.join(' · ')}</p>
          {item.genres?.length ? <p className="m-0 mt-1 truncate text-[13px] text-muted/80">{item.genres.slice(0, 4).join(', ')}</p> : null}
          {(() => {
            // time spent: episodes seen × episode length (estimated when the length is not known)
            const w = watchTime(item);
            if (!w) return null;
            const h = w.hours >= 10 ? Math.round(w.hours) : w.hours;
            return <p className="m-0 mt-1 text-[13px] text-muted">{w.estimated ? 'About ' : ''}{h.toLocaleString('en')} h watched</p>;
          })()}
          <div className="-ml-2 mt-1"><Stars value={item.rating || 0} onChange={n => store.update(item.id, { rating: n })} /></div>
        </div>
      </header>
      </div>

      {rel && (() => {
        const w = releaseWords(rel);
        return (
          <div role="note" className="mt-4 flex items-center gap-3 rounded-xl border border-amber/50 bg-amber/10 px-4 py-3">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-amber" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>
            <div className="min-w-0">
              <div className="font-display text-[15px] font-semibold text-amber">Not out yet</div>
              <div className="text-[14px] text-text">{rel.date ? <>Comes out {w.long}{w.inDays && <span className="text-muted"> · {w.inDays}</span>}</> : <>Comes out {w.long}</>}</div>
            </div>
          </div>
        );
      })()}

      <div className="mt-4">
        <Segmented label="Status" color={room.light} value={item.status} onChange={k => store.update(item.id, { status: k })}
          options={Object.entries(STATUS[item.type]) as [Status, string][]} cols={Object.keys(STATUS[item.type]).length > 4 ? 3 : Object.keys(STATUS[item.type]).length} />
      </div>
      {plus === 'Season' && (
        <button type="button" className={cn(btn.primary, 'mt-4 w-full')} onClick={() => { const it = store.get(item.id); if (it && plusOneLabel(it)) { tick(); plusOne(it); } }}>+1 season</button>
      )}

      {(item.type === 'anime' || item.type === 'series') && <Seasons item={item} light={room.light} onCover={setSeasonCover} />}
      {item.type === 'manga' && <Manga item={item} />}

      {/* the rest at a glance: tiles that open into their own window */}
      <div key={item.id} className="mt-4 grid grid-cols-2 gap-3">
        {item.type === 'game' && <><Playtime item={item} /><Trophies item={item} room={room.id} /></>}
        <NotesAndAbout item={item} />
      </div>
    </article>
  );
}

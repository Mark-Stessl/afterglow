/**
 * ⌘K / Ctrl+K (or the search icon in the top bar): one box to jump anywhere. Your whole collection by title,
 * the rooms, "Add …" for every type, and the new-episodes check. Built on cmdk (fuzzy search, keyboard
 * navigation, accessible listbox). It grows in quickly from the top; rooms and "Add" are tiles.
 */
import { Command } from 'cmdk';
import { useEffect, useMemo, useState } from 'react';
import { ORDER_TYPES, TYPES } from '../data/constants';
import { store, useStoreVersion } from '../data/store';
import type { Item, ItemType } from '../data/types';
import { checkNow } from '../news';
import { ROOMS, ROOM_ICONS } from '../rooms';
import { href } from '../router';
import { SearchIcon, cn, input } from '../ui/kit';

import { ADD_EVENT, OPEN_EVENT } from './commandBus';

const roomFor = (t: ItemType) => ROOMS.find(r => r.types.includes(t))!;

function Thumb({ item }: { item: Item }) {
  const [failed, setFailed] = useState(false);
  return item.cover && !failed
    ? <img src={item.cover} alt="" loading="lazy" onError={() => setFailed(true)} className="h-10 w-7 shrink-0 rounded-[3px] object-cover" />
    : <span aria-hidden="true" className="h-10 w-7 shrink-0 rounded-[3px] bg-raised" />;
}

export default function CommandMenu() {
  useStoreVersion();
  const [open, setOpen] = useState(true); // loaded because someone asked for it
  const [q, setQ] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(o => !o); }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener(OPEN_EVENT, onOpen); };
  }, []);
  useEffect(() => { if (!open) setQ(''); }, [open]);

  // only search the collection once something is typed: a long list of everything is noise
  const items = useMemo(() => (q.trim() ? store.all() : []), [q, open]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (hash: string) => { setOpen(false); location.hash = hash; };
  const add = (t: ItemType) => {
    setOpen(false);
    location.hash = href(roomFor(t).id);
    setTimeout(() => window.dispatchEvent(new CustomEvent(ADD_EVENT, { detail: t })), 60);
  };

  const row = 'tap flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl px-3 text-[15px] font-medium text-text transition-[background-color,transform] duration-150 active:scale-[0.98] data-[selected=true]:bg-white/[0.08]';
  const tile = 'tap flex min-h-[76px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-line bg-black/25 text-[11.5px] font-semibold text-muted transition-[transform,background-color,border-color,color] duration-200 active:scale-95 data-[selected=true]:border-amber data-[selected=true]:bg-amber/10 data-[selected=true]:text-text';
  const icon = (d: string, color: string) => <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

  return (
    <Command.Dialog open={open} onOpenChange={setOpen} label="Search Afterglow" loop
      overlayClassName="cmd-veil fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm"
      contentClassName="cmd fixed left-1/2 top-[8vh] z-[61] w-[min(640px,calc(100vw-20px))] -translate-x-1/2 overflow-hidden rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,#1d1d29,#101017)] shadow-[0_30px_70px_-20px_#000,inset_0_1px_0_#ffffff14]">
      <div className="field-wrap relative p-3 pb-0">
        <span className="pointer-events-none absolute left-7 top-[2.6rem] -translate-y-1/2 text-muted"><SearchIcon /></span>
        <Command.Input value={q} onValueChange={setQ} placeholder="What are you looking for?" className={cn(input, 'min-h-14 pl-13 font-display font-semibold')} />
      </div>
      <Command.List className="max-h-[min(70vh,560px)] overflow-y-auto overflow-x-hidden overscroll-contain px-3 pb-3">
        <Command.Empty className="px-3 py-8 text-center text-sm text-muted">Nothing found.</Command.Empty>

        {items.length > 0 && (
          <Command.Group heading="Your collection">
            {items.map(it => (
              <Command.Item key={it.id} value={`${it.title} ${it.id}`} keywords={[TYPES[it.type].label, it.platform || '']} onSelect={() => go(href('item', it.id))} className={row}>
                <Thumb item={it} />
                <span className="min-w-0 flex-1 truncate">{it.title}</span>
                <span className="shrink-0 text-[12px] text-muted">{[TYPES[it.type].label, it.platform].filter(Boolean).join(' · ')}</span>
              </Command.Item>
            ))}
          </Command.Group>
        )}

        <Command.Group heading="Go to" className="cmd-tiles">
          {ROOMS.map(r => (
            <Command.Item key={r.id} value={`${r.name} ${r.holds}`} onSelect={() => go(href(r.id))} className={tile}>
              {icon(ROOM_ICONS[r.id], r.light)}
              {r.name.replace(' room', '').replace('Bookshelf', 'Manga')}
            </Command.Item>
          ))}
        </Command.Group>

        <Command.Group heading="Add" className="cmd-tiles">
          {ORDER_TYPES.map(t => (
            <Command.Item key={t} value={`Add ${TYPES[t].label}`} onSelect={() => add(t)} className={tile}>
              {icon('M12 5v14M5 12h14', roomFor(t).light)}
              {TYPES[t].label}
            </Command.Item>
          ))}
        </Command.Group>

        <Command.Group heading="More">
          <Command.Item value="Building home overview" onSelect={() => go(href())} className={row}>{icon('M4 11.5 12 5l8 6.5M6.5 10v9h11v-9', 'var(--color-amber)')}Home</Command.Item>
          <Command.Item value="Settings data backup sync connections notifications" onSelect={() => go(href('data'))} className={row}>{icon('M4 8h10M18 8h2M4 16h2M10 16h10M16 6v4M8 14v4', 'var(--color-amber)')}Settings</Command.Item>
          <Command.Item value="Check for new episodes and chapters" onSelect={() => { setOpen(false); void checkNow(); }} className={row}>{icon('M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5', 'var(--color-amber)')}Check for new episodes and chapters</Command.Item>
        </Command.Group>
      </Command.List>
    </Command.Dialog>
  );
}

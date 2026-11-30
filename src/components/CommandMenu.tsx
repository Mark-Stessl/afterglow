/**
 * ⌘K / Ctrl+K (or the search icon in the top bar): one box to jump anywhere. Your whole collection by title,
 * the rooms, "Add …" for every type, and the new-episodes check. Built on cmdk (fuzzy search, keyboard
 * navigation, accessible listbox). Opens and closes without animation: it is used many times a day, and
 * motion there only makes it feel slower (Emil Kowalski's rule; Raycast does the same).
 */
import { Command } from 'cmdk';
import { useEffect, useMemo, useState } from 'react';
import { ORDER_TYPES, TYPES } from '../data/constants';
import { store, useStoreVersion } from '../data/store';
import type { Item, ItemType } from '../data/types';
import { checkNow } from '../news';
import { ROOMS } from '../rooms';
import { href } from '../router';
import { SearchIcon } from '../ui/kit';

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

  const row = 'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-[15px] text-text aria-selected:bg-raised data-[selected=true]:bg-raised';
  const heading = '[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[12px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-muted';

  return (
    <Command.Dialog open={open} onOpenChange={setOpen} label="Search Afterglow" loop
      overlayClassName="fixed inset-0 z-[60] bg-black/60"
      contentClassName="fixed left-1/2 top-[12vh] z-[61] w-[min(640px,calc(100vw-24px))] -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_24px_60px_-20px_rgba(0,0,0,.9)]">
      <div className="flex items-center gap-3 border-b border-line px-4">
        <span className="text-muted"><SearchIcon /></span>
        <Command.Input value={q} onValueChange={setQ} placeholder="Search your collection, rooms, actions…"
          className="min-h-14 w-full bg-transparent text-[16px] text-text placeholder:text-muted/70 focus:outline-none" />
        <kbd className="hidden rounded border border-line px-1.5 py-0.5 text-[11px] text-muted sm:block">esc</kbd>
      </div>
      <Command.List className={`max-h-[min(60vh,480px)] overflow-y-auto overscroll-contain p-2 ${heading}`}>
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

        <Command.Group heading="Go to">
          <Command.Item value="Building home overview" onSelect={() => go(href())} className={row}>Building</Command.Item>
          {ROOMS.map(r => (
            <Command.Item key={r.id} value={`${r.name} ${r.holds}`} onSelect={() => go(href(r.id))} className={row}>
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ background: r.light }} />
              {r.name}<span className="ml-auto text-[12px] text-muted">{r.holds}</span>
            </Command.Item>
          ))}
          <Command.Item value="Settings data backup sync connections notifications" onSelect={() => go(href('data'))} className={row}>Settings</Command.Item>
        </Command.Group>

        <Command.Group heading="Add">
          {ORDER_TYPES.map(t => (
            <Command.Item key={t} value={`Add ${TYPES[t].label}`} onSelect={() => add(t)} className={row}>Add {TYPES[t].label.toLowerCase()}</Command.Item>
          ))}
        </Command.Group>

        <Command.Group heading="Actions">
          <Command.Item value="Check for new episodes and chapters" onSelect={() => { setOpen(false); void checkNow(); }} className={row}>Check for new episodes and chapters</Command.Item>
        </Command.Group>
      </Command.List>
    </Command.Dialog>
  );
}

/**
 * Settings (route #/data): your library at a glance, then groups of rows. Sync and devices (sync,
 * notifications, server), Connections (PlayStation, Steam, movie search) and Your library (anime list
 * import, backups). A row opens in place when tapped, one at a time; on/off things are switches.
 */
import { useRef, useState } from 'react';
import { allTrophyStats } from '../data/items';
import { store, useStoreVersion } from '../data/store';
import type { ItemType } from '../data/types';
import { href } from '../router';
import { BackLink, Num, ask, btn, cn } from '../ui/kit';
import { ICONS, SettingRow, SettingsGroup, SettingsScope, Switch } from '../ui/settings';
import { chime, setSounds, soundsOn } from '../ui/sound';
import { AnimeImport } from './AnimeImport';
import * as Sync from '../data/sync';
import { GuestsRow, NotifyRow, PsnRow, ServerRow, SteamRow, SyncRow, TmdbRow, useSteamRefresh } from './Connections';

type Note = { kind: 'ok' | 'error'; text: string } | null;

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const BACKUP_KEY = 'afterglow.lastBackup';
/** Downloads the whole library and remembers when, for the reminder. */
function backup() {
  download(`afterglow-${new Date().toISOString().slice(0, 10)}.json`, store.exportJSON());
  localStorage.setItem(BACKUP_KEY, new Date().toISOString());
}

/** Without sync the library lives only in this browser: after 30 days without a backup, a gentle nudge. */
function BackupReminder({ count, onSaved }: { count: number; onSaved: () => void }) {
  const last = localStorage.getItem(BACKUP_KEY);
  const days = last ? Math.floor((Date.now() - new Date(last).getTime()) / 864e5) : null;
  if (Sync.enabled() || !count || (days != null && days < 30)) return null;
  return (
    <div role="note" className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[18px] border border-[#86efac40] bg-[#86efac0d] px-4 py-3.5">
      <span aria-hidden="true" className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[10px] bg-[#86efac] text-[#0b0b10]">{ICONS.down}</span>
      <div className="min-w-0 flex-1 basis-52">
        <b className="block text-[15px] text-text">Time for a backup</b>
        <span className="block text-[13px] text-muted">{days == null ? 'No backup yet' : `Last one ${days} days ago`}, and sync is off: your {count.toLocaleString('en')} items live only on this device.</span>
      </div>
      <button type="button" className={cn(btn.secondary, btn.small)} onClick={() => { backup(); onSaved(); }}>Download now</button>
    </div>
  );
}

const plural = (n: number, one: string, many = one + 's') => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;

/** The library in one bar: five counters glowing in their room's colour. */
function Glance() {
  const n = (...types: ItemType[]) => types.reduce((a, x) => a + store.all(x).length, 0);
  const cells: [string, number, string][] = [
    ['Movies', n('movie'), 'var(--color-room-cinema)'], ['Games', n('game'), 'var(--color-room-games)'],
    ['Shows', n('series', 'anime'), 'var(--color-room-living)'], ['Manga', n('manga'), 'var(--color-room-reading)'],
    ['Trophies', allTrophyStats().earned, 'var(--color-room-trophies)'],
  ];
  return (
    <dl className="m-0 mt-5 grid grid-cols-5 overflow-hidden rounded-[18px] bg-surface shadow-[inset_0_0_0_1px_var(--color-line)]">
      {cells.map(([label, value, c], i) => (
        <div key={label} className={cn('relative flex flex-col-reverse px-1 pb-3 pt-3.5 text-center', i > 0 && 'before:absolute before:inset-y-[22%] before:left-0 before:w-px before:bg-line')}>
          <dt className="mt-0.5 text-[11px] text-muted sm:text-[11.5px]">{label}</dt>
          <dd className="m-0 font-display text-[19px] font-bold tabular-nums sm:text-2xl" style={{ color: c, textShadow: `0 0 16px color-mix(in oklab, ${c} 45%, transparent)` }}><Num value={value} /></dd>
        </div>
      ))}
    </dl>
  );
}

/** Sounds: off by default; turning them on plays the platinum chime once, so you hear what you get. */
function SoundRow() {
  const [on, setOn] = useState(soundsOn);
  const flip = (next: boolean) => { setSounds(next); setOn(next); if (next) chime(); };
  return (
    <SettingRow id="sounds" icon={ICONS.sound} color="#fda4af" title="Sounds" sub="Button clicks, a tick on +1, a chime for a platinum. An iPhone stays quiet while it is on silent"
      onAction={() => flip(!on)} right={<Switch on={on} onChange={flip} label="Sounds" />} />
  );
}

export function DataPage() {
  useStoreVersion();
  useSteamRefresh();
  const [note, setNote] = useState<Note>(null);
  const [, bump] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const mode = useRef<'merge' | 'replace'>('merge');
  const items = store.all();

  async function importText(text: string, from: string) {
    const replace = mode.current === 'replace';
    try {
      if (replace && !(await ask(`Replace all ${items.length} items here with the backup?`, { text: 'Items that are not in the backup will be deleted.', ok: 'Replace', danger: true }))) return;
      const n = store.importJSON(text, replace ? 'replace' : 'merge');
      setNote({ kind: 'ok', text: replace ? `Loaded ${plural(n, 'item')} from ${from}.` : n ? `Added ${plural(n, 'new item')} from ${from}.` : `Nothing new in ${from}: every item is already here.` });
    } catch (e) {
      setNote({ kind: 'error', text: `${from} could not be read: ${(e as Error).message}` });
    }
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) importText(await f.text(), f.name);
  }
  const pick = (m: 'merge' | 'replace') => { mode.current = m; fileRef.current?.click(); };

  return (
    <section data-room="settings" className="room-page relative mx-auto w-full max-w-2xl px-5 pt-6 pb-28 md:pb-24">
      <div aria-hidden="true" className="room-backdrop" />
      <BackLink to={href()}>Home</BackLink>
      <h1 className="m-0 mt-2 text-3xl font-bold">Settings</h1>
      <p className="m-0 mt-1 text-muted">Everything is saved on this device. Sync keeps your other devices in step.</p>
      <Glance />
      <BackupReminder count={items.length} onSaved={() => bump(n => n + 1)} />

      {note && (
        <p role="status" className={`m-0 mt-5 rounded-xl border px-4 py-3 text-sm ${note.kind === 'ok' ? 'border-room-trophies/40 text-text' : 'border-danger/50 text-text'}`}>
          {note.text}
        </p>
      )}

      <SettingsScope>
        <SettingsGroup title="Sync and devices">
          <SyncRow />
          <NotifyRow />
          <ServerRow />
          <GuestsRow />
        </SettingsGroup>

        <SettingsGroup title="Connections">
          <PsnRow />
          <SteamRow />
          <TmdbRow />
        </SettingsGroup>

        <SettingsGroup title="App">
          <SoundRow />
        </SettingsGroup>

        <SettingsGroup title="Your library">
          <SettingRow id="anime" icon={ICONS.list} color="#c4b5fd" title="Import an anime list" sub="From AniList or MyAnimeList">
            <AnimeImport />
          </SettingRow>
          <SettingRow id="download" icon={ICONS.down} color="#86efac" title="Download a backup"
            sub={items.length ? `Everything in one file · ${plural(items.length, 'item')}` : 'Nothing to back up yet'}
            onAction={() => { if (items.length) { backup(); bump(n => n + 1); } }} />
          <SettingRow id="restore" icon={ICONS.up} color="#fdba74" title="Restore a backup" sub="Add to your library, or replace it">
            <p className="m-0 mt-2">Works with any Afterglow backup (.json). Adding keeps everything here and brings in what is new; replacing makes this library exactly the backup.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={cn(btn.secondary, btn.small)} onClick={() => pick('merge')}>Add from a file</button>
              <button type="button" className={cn(btn.danger, btn.small)} onClick={() => pick('replace')}>Replace from a file</button>
            </div>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
          </SettingRow>
        </SettingsGroup>
      </SettingsScope>

      <p className="m-0 mt-8 text-center text-xs text-muted/70">Afterglow · build {__BUILD__}</p>
    </section>
  );
}

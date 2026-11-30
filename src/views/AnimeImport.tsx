/**
 * Data page: bring a whole anime list over from AniList (username) or MyAnimeList (export file).
 * Load → check what would be added → import. Shows already in the library stay as they are.
 */
import { useState } from 'react';
import { fromAniList, fromMal, parseMal, planImport, readMalFile, showItem, type ListEntry } from '../data/animeImport';
import { store } from '../data/store';
import { BusyButton, btn, cn, input, toast } from '../ui/kit';

type Plan = ReturnType<typeof planImport> & { unknown: string[]; from: string };
const STATUS_WORD: Record<string, string> = { active: 'Watching', done: 'Finished', paused: 'Paused', planned: 'Watchlist', dropped: 'Dropped' };

export function AnimeImport() {
  const [source, setSource] = useState<'anilist' | 'mal'>('anilist');
  const [name, setName] = useState('');
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const ready = (entries: ListEntry[], from: string, unknown: string[] = []) => {
    const p = planImport(entries);
    setPlan({ ...p, unknown, from });
    if (!entries.length) toast('That list is empty', 'Nothing to import');
  };

  const loadAniList = async () => {
    try { ready(await fromAniList(name), `AniList · ${name.trim()}`); }
    catch (e) { toast('Could not load the list', (e as Error).message); }
  };

  const loadMal = async (file: File) => {
    try {
      setBusy('Reading the file…');
      const rows = parseMal(await readMalFile(file));
      if (!rows.length) { toast('No anime in that file', 'Use the anime list export from MyAnimeList'); return; }
      const { entries, unknown } = await fromMal(rows, (done, total) => setBusy(`Looking up ${done} of ${total} on AniList…`));
      ready(entries, `MyAnimeList · ${file.name}`, unknown);
    } catch { toast('Could not read the file', 'Use the anime list export from MyAnimeList (.xml or .xml.gz)'); }
    finally { setBusy(null); }
  };

  const doImport = () => {
    if (!plan) return;
    const now = new Date().toISOString();
    plan.fresh.forEach(g => store.add(showItem(g, now)));
    toast(`${plan.fresh.length} ${plan.fresh.length === 1 ? 'show' : 'shows'} added`, 'New seasons and episodes come in over the next checks');
    setPlan(null);
  };

  return (
    <section className="rounded-xl border border-line bg-surface p-5">
      <h2 className="m-0 text-lg font-semibold">Import an anime list</h2>
      <div className="mt-3 text-sm text-muted">
        <p className="m-0">Bring your whole list over in one go, with what you have watched and your ratings. Seasons and movies of one show are put together, and shows already in your library stay as they are.</p>

        <div role="group" aria-label="Source" className="mt-4 inline-flex rounded-xl border border-line bg-ink p-1">
          {([['anilist', 'AniList'], ['mal', 'MyAnimeList']] as const).map(([k, l]) => (
            <button key={k} type="button" aria-pressed={source === k} onClick={() => { setSource(k); setPlan(null); }}
              className={cn('min-h-9 cursor-pointer rounded-lg px-3.5 text-sm font-semibold transition-colors pointer-coarse:min-h-11', source === k ? 'bg-text text-ink' : 'text-muted hover:text-text')}>{l}</button>
          ))}
        </div>

        {source === 'anilist' ? (
          <form className="mt-3 flex flex-wrap gap-2" onSubmit={e => e.preventDefault()}>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Your AniList username" autoComplete="off" spellCheck={false} aria-label="AniList username"
              className={cn(input, 'min-w-0 flex-1 basis-56')} />
            <BusyButton className={btn.primary} busy="Loading…" onClick={loadAniList}>Load list</BusyButton>
          </form>
        ) : (
          <div className="mt-3">
            <p className="m-0">On MyAnimeList open your profile, then <b className="text-text">Export</b> → anime list, and pick the file here.</p>
            <label className={cn(btn.secondary, 'mt-3 cursor-pointer', busy && 'pointer-events-none opacity-60')}>
              {busy || 'Choose the export file'}
              <input type="file" accept=".xml,.gz,application/xml,application/gzip" className="sr-only"
                onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void loadMal(f); }} />
            </label>
          </div>
        )}

        {plan && (
          <div className="mt-4 rounded-xl border border-line bg-ink p-4">
            <p className="m-0 text-text">
              <b>{plan.fresh.length}</b> new {plan.fresh.length === 1 ? 'show' : 'shows'} from {plan.from}
              {plan.known.length > 0 && <span className="text-muted"> · {plan.known.length} already in your library</span>}
            </p>
            {plan.unknown.length > 0 && <p className="m-0 mt-1 text-[13px]">AniList does not know {plan.unknown.length} of them: {plan.unknown.slice(0, 4).join(', ')}{plan.unknown.length > 4 ? ' …' : ''}</p>}
            {plan.fresh.length > 0 && (
              <ul className="m-0 mt-3 max-h-64 list-none overflow-y-auto p-0 [scrollbar-width:thin]">
                {plan.fresh.map(g => {
                  const it = showItem(g);
                  return (
                    <li key={g[0].anilistId} className="flex items-center gap-3 border-t border-line py-2 first:border-t-0">
                      {it.cover ? <img src={it.cover} alt="" loading="lazy" className="h-12 w-8 shrink-0 rounded-[3px] object-cover" /> : <span className="h-12 w-8 shrink-0 rounded-[3px] bg-raised" />}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-text">{it.title}</span>
                        <span className="block truncate text-[12.5px]">{STATUS_WORD[it.status]} · {g.length === 1 ? '1 entry' : `${g.length} seasons and movies`}{it.rating ? ` · ${'★'.repeat(it.rating)}` : ''}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {plan.fresh.length > 0 && <button type="button" className={btn.primary} onClick={doImport}>Import {plan.fresh.length} {plan.fresh.length === 1 ? 'show' : 'shows'}</button>}
              <button type="button" className={btn.ghost} onClick={() => setPlan(null)}>Cancel</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

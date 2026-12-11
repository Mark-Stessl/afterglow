/** Trophy list of one game: tick, filter, paste a list, generate one, refresh from PlayStation/Steam. */
import { chime, ding } from '../ui/sound';
import { useState } from 'react';
import { isPS } from '../data/constants';
import { guessGenre } from '../data/lookup';
import * as PSN from '../data/psn';
import * as Steam from '../data/steam';
import { store } from '../data/store';
import { enabled as syncEnabled } from '../data/sync';
import { GENRES, TIERS, TIER_ORDER, generate, parse, progress, syncPlatinum } from '../data/trophies';
import type { GenreKey, Item, Tier, Trophy } from '../data/types';
import { workerFetch, type CodedError } from '../data/worker';
import { BusyButton, Check, Chip, Num, Sheet, ask, btn, cn, input, toast } from '../ui/kit';

export function TrophyCup({ tier, size = 22 }: { tier: Tier; size?: number }) {
  const c = TIERS[tier].hex;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M7 3h10v5.5a5 5 0 0 1-10 0z" fill={c} />
      <path d="M7 5H4.5v1.2A3 3 0 0 0 7.4 9.5M17 5h2.5v1.2a3 3 0 0 1-2.9 3.3" stroke={c} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M12 13.5V17M8.5 20.5h7l-1-3.5h-5z" fill={c} />
      <path d="M9.5 4.6v3.2" stroke="#fff" strokeOpacity=".45" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** Tick or untick one trophy; platinum follows. */
export function toggleTrophy(gameId: string, trophyId: string) {
  const g = store.get(gameId);
  if (!g?.trophies) return;
  const t = g.trophies.find(x => x.id === trophyId);
  if (!t || t.tier === 'platinum') { if (t) toast('Platinum comes by itself', 'Earn every other trophy'); return; }
  const list = g.trophies.map(x => x.id === trophyId ? { ...x, done: !x.done, doneAt: !x.done ? new Date().toISOString() : null } : { ...x });
  const plat = syncPlatinum(list);
  store.update(g.id, { trophies: list, ...(plat === 'earned' ? { status: 'done' as const } : {}) });
  if (plat === 'earned') { chime(); toast('Platinum!', g.title); }
  else if (!t.done) ding();
}

function setList(item: Item, list: Trophy[], source: string) {
  syncPlatinum(list);
  store.update(item.id, { trophies: list, trophySource: source });
}

/** Remove one trophy (platinum follows the rest), with Undo in the toast. */
function deleteTrophy(gameId: string, trophyId: string) {
  const g = store.get(gameId);
  if (!g?.trophies) return;
  const before = g.trophies.map(x => ({ ...x }));
  const gone = before.find(x => x.id === trophyId);
  const list = before.filter(x => x.id !== trophyId).map(x => ({ ...x }));
  const plat = syncPlatinum(list);
  store.update(g.id, { trophies: list });
  toast(`${gone?.name || 'Trophy'} deleted`, plat === 'earned' ? 'Platinum earned with the rest' : undefined, { label: 'Undo', run: () => store.update(g.id, { trophies: before }) });
}

/** Remove the whole list after asking, with Undo in the toast. */
async function deleteAllTrophies(item: Item) {
  const before = (item.trophies || []).map(x => ({ ...x }));
  if (!before.length) return;
  const what = before.length === 1 ? `the trophy of ${item.title}` : `all ${before.length} trophies of ${item.title}`;
  if (!(await ask(`Delete ${what}?`, { ok: before.length === 1 ? 'Delete' : 'Delete all', danger: true }))) return;
  const source = item.trophySource;
  store.update(item.id, { trophies: [], trophySource: undefined });
  toast('Trophies deleted', item.title, { label: 'Undo', run: () => store.update(item.id, { trophies: before, trophySource: source }) });
}

const SOURCE: Record<string, string> = { generated: 'Made from a genre template', ai: 'Made by AI for this game', imported: 'Pasted list', custom: 'Own list', psn: 'From PlayStation', steam: 'From Steam · tier from rarity' };

export function TrophySection({ item }: { item: Item }) {
  const [filter, setFilter] = useState<'all' | 'open' | 'done'>('all');
  const [sheet, setSheet] = useState<'paste' | 'generate' | null>(null);
  const list = item.trophies || [];
  const p = progress(list);
  const sorted = list.slice().sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier));
  const shown = sorted.filter(t => filter === 'all' || (filter === 'open' ? !t.done : t.done));

  const fromPsn = async () => {
    try {
      const r = await PSN.syncOne(store.get(item.id)!);
      toast(r ? 'Trophies updated' : 'Not found in your PlayStation history', r ? `${r.filter(t => t.done).length} of ${r.length} earned` : undefined);
    } catch (e) { toast((e as CodedError).code === 'expired' ? 'PlayStation sign-in expired' : 'PlayStation not reachable', 'Reconnect in Settings'); }
  };
  const fromSteam = async () => {
    try {
      const g = store.get(item.id)!;
      const hit = g.steamAppId ? { appid: g.steamAppId } : await Steam.find(g.title);
      if (!hit) { toast('Not found on Steam', 'Check the title'); return; }
      const res = await Steam.achievementsFor(hit.appid);
      if (!res.achievements.length) { toast('No Steam achievements', 'This game has none on Steam'); return; }
      store.update(g.id, Steam.patchFor(g, hit.appid, res));
      const t = store.get(g.id)!.trophies || [];
      toast('Achievements loaded', `${t.filter(x => x.done).length} of ${t.length} earned`);
    } catch { toast('Steam not reachable', 'Try again later'); }
  };

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="m-0 text-xl font-semibold">Trophies</h2>
          {item.trophySource && SOURCE[item.trophySource] && <p className="m-0 text-[13px] text-muted">{SOURCE[item.trophySource]}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {PSN.connected() && (item.psnId || isPS(item.platform)) && <BusyButton className={cn(btn.secondary, btn.small)} busy="Loading…" onClick={fromPsn}>From PlayStation</BusyButton>}
          {Steam.connected() && (item.steamAppId || item.platform === 'Steam') && <BusyButton className={cn(btn.secondary, btn.small)} busy="Loading…" onClick={fromSteam}>From Steam</BusyButton>}
          <button type="button" className={cn(btn.secondary, btn.small)} onClick={() => setSheet('paste')}>Paste a list</button>
          <button type="button" className={cn(btn.secondary, btn.small)} onClick={() => setSheet('generate')}>Make a list</button>
          {list.length > 0 && <button type="button" className={cn(btn.danger, btn.small)} onClick={() => deleteAllTrophies(store.get(item.id)!)}>Delete all</button>}
        </div>
      </div>

      {list.length > 0 ? (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-line bg-surface px-4 py-3">
            <div className="min-w-40 flex-1">
              <div className="flex justify-between text-[13px]"><span className="text-muted"><Num value={p.done} /> of {p.total} earned</span><span className="font-semibold tabular-nums"><Num value={p.pct} suffix="%" /></span></div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-room-trophies transition-[width] duration-500 ease-[var(--ease-out-quint)]" style={{ width: `${p.pct}%` }} /></div>
            </div>
            <div className="flex gap-4">
              {TIER_ORDER.map(t => p.counts[t][1] > 0 && (
                <span key={t} className="flex items-center gap-1 text-[13px] tabular-nums" title={TIERS[t].label}>
                  <TrophyCup tier={t} size={18} />{p.counts[t][0]}<span className="text-muted">/{p.counts[t][1]}</span>
                </span>
              ))}
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            {([['all', 'All'], ['open', 'Open'], ['done', 'Earned']] as const).map(([k, l]) => <Chip key={k} on={filter === k} onClick={() => setFilter(k)}>{l}</Chip>)}
          </div>
          <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
            {shown.map(t => (
              <li key={t.id} className={cn('flex items-start gap-3 rounded-xl border border-line bg-surface py-3 pl-3 pr-2', t.done ? '' : 'opacity-[0.82]')}
                // each trophy its own card: a stripe in its tier colour on the left
                style={{ boxShadow: `inset 3px 0 0 ${TIERS[t.tier].hex}` }}>
                <button type="button" aria-pressed={t.done} aria-label={t.done ? `Mark ${t.name} as open` : `Tick ${t.name}`}
                  onClick={() => toggleTrophy(item.id, t.id)}
                  className={cn('mt-0.5 grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full border transition-colors pointer-coarse:-my-1.5 pointer-coarse:h-11 pointer-coarse:w-11',
                    t.done ? 'border-room-trophies bg-room-trophies text-ink' : 'border-line text-transparent hover:border-muted')}>
                  <Check />
                </button>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in oklab, ${TIERS[t.tier].hex} 16%, transparent)` }}><TrophyCup tier={t.tier} /></span>
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-semibold leading-snug">
                    {t.name}
                    {t.dlc && <span className="ml-2 rounded bg-raised px-1.5 py-0.5 text-[11px] font-semibold text-muted">DLC</span>}
                  </div>
                  {t.desc && <div className="text-[13px] text-muted">{t.desc}</div>}
                  {t.done && t.doneAt && <div className="text-[12px] text-muted/80">Earned {fmtDate(t.doneAt)}</div>}
                </div>
                {t.rarity != null && <span className="shrink-0 pt-1 text-[12px] tabular-nums text-muted">{t.rarity}%</span>}
                <button type="button" aria-label={`Delete ${t.name}`} title="Delete trophy" onClick={() => deleteTrophy(item.id, t.id)}
                  className="-mr-1 grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full pointer-coarse:-my-1.5 pointer-coarse:h-11 pointer-coarse:w-11 text-muted/70 transition-colors hover:bg-raised hover:text-[#ff8a8d]">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </li>
            ))}
            {!shown.length && <li className="py-6 text-center text-sm text-muted">Nothing in this view.</li>}
          </ul>
        </>
      ) : (
        <p className="m-0 mt-4 rounded-xl border border-dashed border-line px-5 py-8 text-center text-sm text-muted">
          No trophies yet. {isPS(item.platform) ? 'Paste the official list, or make one.' : 'No official ones for this game? Make a list.'}
        </p>
      )}

      <PasteSheet item={item} open={sheet === 'paste'} onClose={() => setSheet(null)} />
      <GenerateSheet item={item} open={sheet === 'generate'} onClose={() => setSheet(null)} />
    </section>
  );
}

function PasteSheet({ item, open, onClose }: { item: Item; open: boolean; onClose: () => void }) {
  const [text, setText] = useState('');
  const parsed = text.trim() ? parse(text) : [];
  return (
    <Sheet open={open} onClose={onClose} title="Paste a trophy list">
      <p className="m-0 text-sm text-muted">Copy the list from PSNProfiles, Exophase or Steam and paste it here. Own format: <code className="text-text">Name | Description | Gold</code></p>
      <textarea value={text} onChange={e => setText(e.target.value)} rows={8} className={cn(input, 'mt-3 py-2 font-mono text-[13px]')} aria-label="Trophy list" />
      <p className="m-0 mt-2 text-[13px] text-muted">{parsed.length ? `${parsed.length} trophies found, ${parsed.filter(t => t.done).length} already earned` : 'Nothing found yet'}</p>
      <button type="button" className={cn(btn.primary, 'mt-4 w-full')} disabled={!parsed.length}
        onClick={async () => {
          if ((item.trophies || []).length && !(await ask(`Replace the ${item.trophies!.length === 1 ? 'trophy' : `${item.trophies!.length} trophies`} of ${item.title}?`, { ok: 'Replace', danger: true }))) return;
          setList(item, parsed.map(t => ({ ...t, doneAt: t.done ? new Date().toISOString() : null })), 'imported');
          toast(`${parsed.length} trophies added`, item.title); setText(''); onClose();
        }}>
        Use this list
      </button>
    </Sheet>
  );
}

function GenerateSheet({ item, open, onClose }: { item: Item; open: boolean; onClose: () => void }) {
  const [genre, setGenre] = useState<GenreKey>(() => (item.genre && item.genre !== 'other' ? item.genre : guessGenre(item.genres)));
  const [size, setSize] = useState<'short' | 'normal' | 'long'>('normal');
  const confirmReplace = async () => !(item.trophies || []).length || ask(`Replace the ${item.trophies!.length === 1 ? 'trophy' : `${item.trophies!.length} trophies`} of ${item.title}?`, { ok: 'Replace', danger: true });
  const withAi = async () => {
    if (!(await confirmReplace())) return;
    try {
      const r = await workerFetch<{ trophies: { name: string; desc: string; tier: Tier }[]; ai?: { used: number; limit: number } | null }>('/achievements', {
        method: 'POST', body: { title: item.title, platform: item.platform || '', genre: GENRES[genre], size },
      });
      const list: Trophy[] = r.trophies.map(t => ({ id: crypto.randomUUID(), name: t.name, desc: t.desc, tier: t.tier, done: false }));
      setList(item, list, 'ai');
      store.update(item.id, { genre });
      toast(`${list.length} trophies made by AI`, r.ai ? `${r.ai.limit - r.ai.used} of your ${r.ai.limit} AI points left today` : item.title);
      onClose();
    } catch (e) {
      const c = (e as CodedError).code;
      if (c === 'ai_limit') toast('Your AI share for today is used up', 'It renews tomorrow. The template list still works.');
      else if (c === 'ai_quota') toast('The AI is full for today', 'Try again tomorrow, or use the template list.');
      else if (c === 'ai_missing' || c === 'key_required') toast('AI is not available on this server', 'Redeploy the server, or use the template list.');
      else toast('The AI could not make a list', c === 'network' ? 'The server is not reachable.' : `${(e as Error).message || c}`.slice(0, 140));
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title="Make a trophy list">
      <p className="m-0 text-sm text-muted">For games without official trophies: a list from a template that fits the genre. Same game and genre always give the same list.</p>
      <label className="mt-4 block">
        <span className="text-xs text-muted">Genre</span>
        <select value={genre} onChange={e => setGenre(e.target.value as GenreKey)} className={cn(input, 'mt-1 cursor-pointer')}>
          {(Object.entries(GENRES) as [GenreKey, string][]).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </label>
      <div className="mt-4">
        <span className="text-xs text-muted">Length</span>
        <div className="mt-1.5 flex gap-2">
          {([['short', 'Short · 8'], ['normal', 'Normal · 13'], ['long', 'Long · 19']] as const).map(([k, l]) => <Chip key={k} on={size === k} onClick={() => setSize(k)}>{l}</Chip>)}
        </div>
      </div>
      {syncEnabled() && (
        <BusyButton className={cn(btn.primary, 'mt-5 w-full')} busy="Asking the AI…" onClick={withAi}>Make it with AI</BusyButton>
      )}
      {syncEnabled() && <p className="m-0 mt-1.5 text-center text-xs text-muted">Reads about the game and writes real tasks. Uses your share of the daily AI allowance.</p>}
      <button type="button" className={cn(syncEnabled() ? btn.secondary : btn.primary, 'mt-3 w-full')}
        onClick={async () => {
          if (!(await confirmReplace())) return;
          const list = generate(item.title, genre, size);
          setList(item, list, 'generated');
          store.update(item.id, { genre });
          toast(`${list.length} trophies made`, item.title); onClose();
        }}>
        {syncEnabled() ? 'Use the template instead' : 'Make the list'}
      </button>
    </Sheet>
  );
}

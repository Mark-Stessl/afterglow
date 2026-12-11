/** Settings rows for sync, notifications, the server, PlayStation, Steam and the TMDB key. Keys are typed here, never stored in the repo. */
import { useEffect, useState } from 'react';
import { MAX_GUESTS, addGuest, listGuests, me, removeGuest, type Guest, type Me } from '../data/guests';
import * as Lookup from '../data/lookup';
import * as PSN from '../data/psn';
import { disablePush, enablePush, pushState, testPush, type PushState } from '../data/push';
import * as Steam from '../data/steam';
import * as Sync from '../data/sync';
import { DEFAULT_WORKER, authHeader, serverAddress, setWorkerUrl, workerUrl, type CodedError } from '../data/worker';
import { BusyButton, ask, btn, cn, input, toast } from '../ui/kit';
import { ICONS, SettingRow, Switch } from '../ui/settings';

const errText = (e: unknown) => {
  const c = (e as CodedError).code;
  return ({
    network: 'The server is not reachable.', key_wrong: 'That key is not right.', already_claimed: 'This server already has an owner: enter your key (from them or from your invitation), or use another server.',
    expired: 'Sign-in expired, connect again.', key_rejected: 'Steam does not accept this key.',
    guest_limit: `There are already ${MAX_GUESTS} guests on this server.`, name_invalid: 'Give the guest a short name.', key_invalid: 'The new key was not accepted, try again.',
    owner_only: 'Only the owner of this server can do that.',
  } as Record<string, string>)[c] || (e as Error).message || 'Something went wrong.';
};

const DEPLOY = 'https://deploy.workers.cloudflare.com/?url=https://github.com/Mark-Stessl/afterglow/tree/main/worker';

/**
 * Which server this device talks to. Everyone can run their own on a free Cloudflare account
 * (worker/ in the repo, one-click deploy), so their data and keys stay with them.
 */
export function ServerRow() {
  const current = workerUrl();
  const own = current !== DEFAULT_WORKER;
  const [url, setUrl] = useState('');
  const [open, setOpen] = useState(false);
  const host = (u: string) => { try { return new URL(u).host; } catch { return u; } };
  const use = async (next: string) => {
    if (next === current) return;
    if (Sync.enabled() && !(await ask('Switch servers?', { text: 'Sync turns off on this device. Your library here stays as it is.', ok: 'Switch' }))) return;
    Sync.disconnect();
    try { localStorage.removeItem('afterglow.steam'); } catch { /* ignore */ }
    setWorkerUrl(next);
    toast('Server changed', next === DEFAULT_WORKER ? 'Back to the default server' : host(next));
    setTimeout(() => location.reload(), 700);
  };
  const check = async () => {
    const u = serverAddress(url);
    if (!u) { toast('That is not a server address', 'It looks like https://afterglow-server.name.workers.dev'); return; }
    try {
      const r = await fetch(u + '/');
      const d = await r.json();
      // 'afterglow-server' is the current server; 'nightshelf-psn' is what servers deployed before the rename answer.
      if (d?.service !== 'afterglow-server' && d?.service !== 'nightshelf-psn') throw new Error();
    } catch { toast('No Afterglow server there', 'Check the address, or deploy one first'); return; }
    await use(u);
  };
  return (
    <SettingRow id="server" icon={ICONS.server} color="#c4b5fd" title="Server" sub="Sync, PlayStation, Steam, chapter checks" state={own ? host(current) : 'Default'} dot={own ? 'on' : undefined}>
      <p className="m-0 mt-2">Sync, PlayStation, Steam and the manga checks go through a small server. You can run your own for free on Cloudflare, so your data and keys stay with you, or a friend can invite you to theirs.</p>
      {own && <button type="button" className={cn(btn.ghost, btn.small, 'mt-2 -ml-3')} onClick={() => use(DEFAULT_WORKER)}>Back to the default server</button>}
      {!open ? (
        <button type="button" className={cn(btn.ghost, btn.small, 'mt-1 -ml-3')} onClick={() => setOpen(true)}>Use another server</button>
      ) : (
        <div className="mt-3 rounded-lg border border-line p-3">
          <p className="m-0"><b className="text-text">Invited by a friend?</b> Paste the address from the invitation below, then enter your key under Sync between devices.</p>
          <p className="m-0 mt-3"><b className="text-text">Your own server:</b></p>
          <ol className="m-0 mt-1 list-decimal space-y-1 pl-5">
            <li><a href={DEPLOY} target="_blank" rel="noreferrer" className="text-amber underline-offset-2 hover:underline">Deploy to Cloudflare</a> (free account; press Deploy, storage is set up for you).</li>
            <li>Copy the address Cloudflare shows, like <span className="font-mono text-text">https://afterglow-server.name.workers.dev</span>, and paste it here.</li>
            <li>Then open Sync between devices, press “First device? Set up sync” and keep the key safe.</li>
          </ol>
          <form className="mt-3 flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); void check(); }}>
            <input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://afterglow-server.name.workers.dev" inputMode="url" autoComplete="off" spellCheck={false} aria-label="Server address" className={cn(input, 'min-w-0 flex-1 basis-56 font-mono')} />
            <button type="submit" className={btn.primary} disabled={url.trim().length < 12}>Use this server</button>
          </form>
        </div>
      )}
    </SettingRow>
  );
}

/*
 * Who this device is on its server. Asked once per server and key, shared by the Sync and Guests rows, so
 * the settings page sends one /me request. Older servers do not know /me: that, and any other error, just
 * means "nothing to show".
 */
let meCache: { tag: string; p: Promise<Me | null> } | null = null;
function useMe(on: boolean) {
  const [info, setInfo] = useState<Me | null>(null);
  useEffect(() => {
    if (!on) { setInfo(null); return; }
    const tag = workerUrl() + '|' + (authHeader()['X-Nightshelf-Key'] || '');
    if (meCache?.tag !== tag) meCache = { tag, p: me().catch(() => null) };
    let live = true;
    meCache.p.then(m => { if (live) setInfo(m); });
    return () => { live = false; };
  }, [on]);
  return info;
}

export function SyncRow() {
  const [s, setS] = useState(Sync.syncStatus());
  const [key, setKey] = useState('');
  const [newKey, setNewKey] = useState<string | null>(null);
  useEffect(() => Sync.onSyncChange(() => setS(Sync.syncStatus())), []);
  const on = Sync.enabled();
  const who = useMe(on);
  return (
    <SettingRow id="sync" icon={ICONS.sync} color="#7dd3fc" title="Sync between devices"
      sub={on && s.lastSync ? `Last synced ${new Date(s.lastSync).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : 'Your library on every device'}
      state={on ? (s.status === 'error' ? 'Error' : s.status === 'syncing' || s.status === 'pending' ? 'Syncing…' : 'On') : 'Off'} dot={on ? (s.status === 'error' ? 'warn' : 'on') : 'off'}>
      {newKey && <p className="m-0 mb-3 mt-2 rounded-lg border border-amber/40 p-3 text-text">Your sync key: <b className="font-mono">{newKey}</b>. Keep it safe; you need it on every other device.</p>}
      {on && who?.role === 'guest' && (
        <p className="m-0 mt-2">You are a guest on this server{who.ai ? <> · AI today {who.ai.used.toLocaleString('en')} of {who.ai.limit.toLocaleString('en')}</> : null}</p>
      )}
      {on ? (
        <div className="mt-2 flex flex-wrap gap-2">
          <BusyButton className={cn(btn.secondary, btn.small)} busy="Syncing…" onClick={() => Sync.syncNow()}>Sync now</BusyButton>
          <button type="button" className={cn(btn.ghost, btn.small)} onClick={() => { Sync.disconnect(); setS(Sync.syncStatus()); }}>Turn off on this device</button>
        </div>
      ) : (
        <>
          <p className="m-0 mt-2">Enter the key from your first device, or set sync up here if this is the first one. The key is the only way into your synced library: keep it somewhere safe.</p>
          <form className="mt-3 flex flex-wrap gap-2" onSubmit={async e => {
            e.preventDefault();
            try { await Sync.connect(key); setKey(''); toast('Sync is on'); } catch (err) { toast('Could not connect', errText(err)); }
            setS(Sync.syncStatus());
          }}>
            <input value={key} onChange={e => setKey(e.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" autoComplete="off" spellCheck={false} aria-label="Sync key" className={cn(input, 'min-w-0 flex-1 basis-56 font-mono')} />
            <button type="submit" className={btn.primary} disabled={key.trim().length < 10}>Connect</button>
          </form>
          <BusyButton className={cn(btn.ghost, btn.small, 'mt-2 -ml-3')} busy="Setting up…" onClick={async () => {
            try { setNewKey(await Sync.setup()); } catch (err) { toast('Could not set up sync', errText(err)); }
            setS(Sync.syncStatus());
          }}>First device? Set up sync</BusyButton>
        </>
      )}
    </SettingRow>
  );
}

const APP_URL = 'https://mark-stessl.github.io/afterglow/';
const since = (iso: string) => { const d = new Date(iso); return isNaN(+d) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };

/** What the owner sends a new guest: where to go and the key. Plain text, so it pastes into any chat. */
const invitation = (server: string, key: string) =>
  `Join me on Afterglow: you get your own library on my server, and I cannot see it.\n\n` +
  `1. Open ${APP_URL} and go to Settings → Server → “Use another server”. Paste this address:\n${server}\n\n` +
  `2. Then Settings → Sync between devices: enter this key:\n${key}\n\n` +
  `Keep the key safe: it is the only way into your library.`;

/**
 * Owner only: friends who share your server. Each guest has their own library, sync, Steam and
 * notifications there and never sees yours; the daily AI allowance is split equally. Hidden for guests,
 * without sync, and on servers that do not know about guests.
 */
export function GuestsRow() {
  const on = Sync.enabled();
  const who = useMe(on);
  const owner = who?.role === 'owner';
  const [list, setList] = useState<{ share: number; guests: Guest[] } | null>(null);
  const [name, setName] = useState('');
  const [invite, setInvite] = useState<{ name: string; text: string } | null>(null);
  const load = () => listGuests().then(setList).catch(() => {});
  useEffect(() => { if (owner) void load(); }, [owner]);
  if (!on || !owner) return null;

  const guests = list?.guests ?? [];
  const count = list ? guests.length : who.guests;
  const full = count >= MAX_GUESTS;
  const add = async () => {
    const n = name.trim();
    try {
      const r = await addGuest(n);
      setInvite({ name: n, text: invitation(workerUrl(), r.key) });
      setName('');
      await load();
    } catch (e) { toast('Could not add the guest', errText(e)); }
  };
  const remove = async (g: Guest) => {
    if (!(await ask(`Remove ${g.name}?`, { text: 'Their library, sync and connections on your server are deleted. This cannot be undone.', ok: 'Remove', danger: true }))) return;
    try { await removeGuest(g.id); toast('Guest removed', g.name); await load(); } catch (e) { toast('Could not remove the guest', errText(e)); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(invite!.text); toast('Invitation copied'); } catch { toast('Could not copy', 'Select the text and copy it by hand'); }
  };

  return (
    <SettingRow id="guests" icon={ICONS.people} color="#86efac" title="Guests" sub="Friends who share your server"
      state={count ? (count === 1 ? '1 guest' : `${count} guests`) : 'None'} dot={count ? 'on' : 'off'}>
      <p className="m-0 mt-2">Each guest gets their own library, sync, Steam and notifications on your server. They never see your data, and you never see theirs. The daily AI allowance is split equally between everyone{list ? <>: <b className="text-text">{list.share.toLocaleString('en')}</b> per person</> : null}.</p>

      {guests.length > 0 && (
        <ul className="m-0 mt-3 list-none divide-y divide-line overflow-hidden rounded-lg border border-line p-0">
          {guests.map(g => (
            <li key={g.id} className="flex items-center gap-3 px-3 py-2">
              <span className="min-w-0 flex-1">
                <b className="block truncate text-[14px] font-semibold text-text">{g.name}</b>
                {/* Two halves that each stay on one line, so a phone breaks between them, not inside "0 of 16". */}
                <small className="block text-[12.5px]">
                  {since(g.createdAt) && <><span className="whitespace-nowrap">Since {since(g.createdAt)}</span> · </>}
                  <span className="whitespace-nowrap">AI today {g.aiUsed.toLocaleString('en')}{list ? ` of ${list.share.toLocaleString('en')}` : ''}</span>
                </small>
              </span>
              <button type="button" className={cn(btn.ghost, btn.small, 'shrink-0')} onClick={() => remove(g)}>Remove</button>
            </li>
          ))}
        </ul>
      )}

      {invite ? (
        <div className="mt-3 rounded-lg border border-amber/40 p-3">
          <b className="block text-text">Invitation for {invite.name}</b>
          <pre className="m-0 mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-md bg-ink p-3 font-mono text-[12.5px] text-text">{invite.text}</pre>
          <p className="m-0 mt-2">Send this to your friend. The key is shown only now.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={cn(btn.primary, btn.small)} onClick={copy}>Copy</button>
            <button type="button" className={cn(btn.ghost, btn.small)} onClick={() => setInvite(null)}>Done</button>
          </div>
        </div>
      ) : (
        <>
          <form className="mt-3 flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); void add(); }}>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Friend's name" maxLength={40} autoComplete="off" aria-label="Guest name" disabled={full} className={cn(input, 'min-w-0 flex-1 basis-48')} />
            <button type="submit" className={btn.primary} disabled={full || !name.trim()}>Add a guest</button>
          </form>
          {full && <p className="m-0 mt-2">That is the most a server takes ({MAX_GUESTS} guests). Remove one to invite someone else.</p>}
        </>
      )}
    </SettingRow>
  );
}

/** New episodes and chapters as notifications on this device. */
export function NotifyRow() {
  const [state, setState] = useState<PushState | null>(null);
  const refresh = () => pushState().then(setState).catch(() => setState('unsupported'));
  useEffect(() => { void refresh(); }, []);
  const sync = Sync.enabled();
  const label = state === 'on' ? 'On' : state === 'blocked' ? 'Blocked' : state === 'unsupported' ? 'Not supported' : state === 'needs-home-screen' ? 'Home screen only' : 'Off';
  const [busy, setBusy] = useState(false);
  const canSwitch = sync && (state === 'on' || state === 'off');
  const flip = async (next: boolean) => {
    setBusy(true);
    try {
      if (next) { await enablePush(); toast('Notifications are on'); } else { await disablePush(); toast('Notifications off on this device'); }
    } catch (e) { toast('Could not turn on notifications', errText(e)); }
    await refresh();
    setBusy(false);
  };
  return (
    <SettingRow id="notify" icon={ICONS.bell} color="#f9a8d4" title="Notifications" sub="New episodes and chapters" state={state ? label : ''}
      right={canSwitch ? <Switch on={state === 'on'} onChange={flip} disabled={busy} label="Notifications" /> : undefined}>
      <p className="m-0 mt-2">A message on this device when a new episode or chapter is out, even with Afterglow closed. Your server checks every 30 minutes.</p>
      {state === 'needs-home-screen' ? (
        <p className="m-0 mt-2 text-text">On iPhone and iPad this works from the home screen: in Safari tap Share, then “Add to Home Screen”, open Afterglow from there and turn it on here.</p>
      ) : state === 'unsupported' ? (
        <p className="m-0 mt-2">This browser cannot show notifications from web apps.</p>
      ) : state === 'blocked' ? (
        <p className="m-0 mt-2 text-text">Notifications are blocked for Afterglow. Allow them in this browser's (or the phone's) settings, then come back.</p>
      ) : !sync ? (
        <p className="m-0 mt-2">Turn on Sync between devices first: the server checks your synced library.</p>
      ) : state === 'on' ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <BusyButton className={cn(btn.secondary, btn.small)} busy="Sending…" onClick={async () => {
            try { const r = await testPush(); toast(r.sent ? 'Test sent' : 'Nothing sent', r.sent ? 'It should arrive in a moment' : 'The server could not reach this device'); } catch (e) { toast('Could not send a test', errText(e)); }
          }}>Send a test</BusyButton>
        </div>
      ) : null}
    </SettingRow>
  );
}

export function PsnRow() {
  const [, bump] = useState(0);
  const [npsso, setNpsso] = useState('');
  const [prog, setProg] = useState('');
  const on = PSN.connected();
  return (
    <SettingRow id="psn" icon={ICONS.ps} color="#93c5fd" title="PlayStation" sub={on && PSN.lastSync() ? `Last sync ${new Date(PSN.lastSync()!).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : 'Trophies and playtime'} state={on ? 'Connected' : 'Off'} dot={on ? 'on' : 'off'}>
      {on ? (
        <>
          <div className="mt-2 flex flex-wrap gap-2">
            <BusyButton className={cn(btn.secondary, btn.small)} busy="Syncing…" onClick={async () => {
              try {
                const r = await PSN.syncAll({ onProgress: p => setProg(`${p.i} / ${p.total} · ${p.name}`) });
                toast('PlayStation synced', `${r.added} new, ${r.updated} updated${r.failed ? `, ${r.failed} failed` : ''}`);
              } catch (err) { toast('PlayStation sync stopped', errText(err)); }
              setProg(''); bump(n => n + 1);
            }}>Sync all games</BusyButton>
            <button type="button" className={cn(btn.ghost, btn.small)} onClick={() => { PSN.disconnect(); bump(n => n + 1); }}>Disconnect</button>
          </div>
          {prog && <p className="m-0 mt-2 truncate text-[13px]" aria-live="polite">{prog}</p>}
        </>
      ) : (
        <>
          <p className="m-0 mt-2">Sign in on playstation.com, then open <span className="font-mono text-text">ca.account.sony.com/api/v1/ssocookie</span> and paste the code (npsso) here. It goes only to your own server.</p>
          <form className="mt-3 flex flex-wrap gap-2" onSubmit={async e => {
            e.preventDefault();
            try { await PSN.connect(npsso); setNpsso(''); toast('PlayStation connected'); } catch (err) { toast('Could not connect', errText(err)); }
            bump(n => n + 1);
          }}>
            <input type="password" value={npsso} onChange={e => setNpsso(e.target.value)} placeholder="npsso code" autoComplete="off" aria-label="NPSSO code" className={cn(input, 'min-w-0 flex-1 basis-56 font-mono')} />
            <button type="submit" className={btn.primary} disabled={npsso.trim().length < 20}>Connect</button>
          </form>
        </>
      )}
    </SettingRow>
  );
}

export function SteamRow() {
  const [, bump] = useState(0);
  const [key, setKey] = useState('');
  const [profile, setProfile] = useState('');
  const [prog, setProg] = useState('');
  const on = Steam.connected();
  return (
    <SettingRow id="steam" icon={ICONS.steam} color="#a5b4fc" title="Steam" sub={on && Steam.profile() ? Steam.profile()! : 'Achievements and playtime'} state={on ? 'Connected' : 'Off'} dot={on ? 'on' : 'off'}>
      {on ? (
        <>
          <div className="mt-2 flex flex-wrap gap-2">
            {Steam.hasProfile() && <BusyButton className={cn(btn.secondary, btn.small)} busy="Syncing…" onClick={async () => {
              try {
                const r = await Steam.syncAll({ onProgress: (i, n, name) => setProg(`${i} / ${n} · ${name}`) });
                toast('Steam synced', `${r.added} new, ${r.updated} updated${r.failed ? `, ${r.failed} failed` : ''}`);
              } catch (err) { toast('Steam sync stopped', errText(err)); }
              setProg('');
            }}>Sync played games</BusyButton>}
            <BusyButton className={cn(btn.ghost, btn.small)} busy="…" onClick={async () => { await Steam.disconnect(); bump(n => n + 1); }}>Disconnect</BusyButton>
          </div>
          {prog && <p className="m-0 mt-2 truncate text-[13px]" aria-live="polite">{prog}</p>}
        </>
      ) : (
        <>
          <p className="m-0 mt-2">Needs your own Steam Web API key (steamcommunity.com/dev/apikey). It is stored only on your server. Add your profile to tick earned achievements.</p>
          <form className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]" onSubmit={async e => {
            e.preventDefault();
            try { await Steam.connect(key.trim(), profile.trim()); setKey(''); toast('Steam connected'); } catch (err) { toast('Could not connect', errText(err)); }
            bump(n => n + 1);
          }}>
            <input type="password" value={key} onChange={e => setKey(e.target.value)} placeholder="Web API key" autoComplete="off" aria-label="Steam Web API key" className={cn(input, 'font-mono')} />
            <input value={profile} onChange={e => setProfile(e.target.value)} placeholder="Profile name or link (optional)" aria-label="Steam profile" className={input} />
            <button type="submit" className={btn.primary} disabled={key.trim().length < 20}>Connect</button>
          </form>
        </>
      )}
    </SettingRow>
  );
}

export function TmdbRow() {
  const [key, setKey] = useState('');
  const [, bump] = useState(0);
  const on = Lookup.hasKey('movie');
  return (
    <SettingRow id="tmdb" icon={ICONS.film} color="#fcd34d" title="Movie search" sub="TMDB key" state={on ? 'Set' : 'No key'} dot={on ? 'on' : 'off'}>
      <p className="m-0 mt-2">Free key from themoviedb.org (Settings → API). Saved only in this browser.</p>
      <form className="mt-3 flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); Lookup.setKeys({ tmdb: key.trim() }); setKey(''); bump(n => n + 1); toast(key.trim() ? 'TMDB key saved' : 'TMDB key removed'); }}>
        <input type="password" value={key} onChange={e => setKey(e.target.value)} placeholder={on ? 'Replace the key' : 'API key or read access token'} autoComplete="off" aria-label="TMDB key" className={cn(input, 'min-w-0 flex-1 basis-56 font-mono')} />
        <button type="submit" className={btn.primary} disabled={!key.trim() && !on}>{key.trim() || !on ? 'Save' : 'Remove'}</button>
      </form>
    </SettingRow>
  );
}

/** Steam keeps its key on the server: ask it whether Steam is set up (needs the sync key). */
export function useSteamRefresh() {
  const [, bump] = useState(0);
  useEffect(() => { if (Sync.enabled()) Steam.refresh().then(() => bump(n => n + 1)); }, []);
}

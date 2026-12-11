/*
 * Afterglow server (Cloudflare Worker): PlayStation, Steam, MangaDex, sync and push notifications.
 *
 * One owner plus up to 5 guests. Every person has their own library, push devices and Steam link
 * (stored under their own prefix); PlayStation sign-in tokens stay in the browser and are only passed through.
 * The daily AI allowance (Cloudflare's free 10,000 neurons) is split equally between everybody.
 *
 * New endpoints:
 *   GET  /me                          -> who you are (owner / guest), your AI share
 *   GET  /guests                      -> owner: the guests and their AI use today
 *   POST /guests { keyHash, name }    -> owner: add a guest (the key is made in the app, only its hash is stored)
 *   POST /guests/remove { id }        -> owner: remove a guest and delete their data
 *
 * Endpunkte:
 *   POST /auth      { npsso }         -> Token-Paar
 *   POST /refresh   { refreshToken }  -> neues Token-Paar
 *   GET  /titles                      -> alle Spiele mit Trophäen-Fortschritt (Bearer-Token)
 *   GET  /trophies?id=&service=       -> Trophäen eines Spiels inkl. Verdient-Status (Bearer-Token)
 *   POST /claim     { keyHash }       -> Server einmalig mit einem persönlichen Schlüssel sichern
 *   GET  /data                        -> gespeicherte Bibliothek (Schlüssel nötig)
 *   PUT  /data      { items, deleted, baseVersion } -> Daten speichern (Schlüssel nötig)
 *
 * Sobald ein Schlüssel eingerichtet ist, brauchen alle Endpunkte außer / und /claim
 * den Header X-Nightshelf-Key (or X-Afterglow-Key). Gespeichert wird nur der SHA-256-Hash des Schlüssels.
 *   POST /achievements { title, platform, genre, size } -> KI-Trophäenliste (Wikipedia + Workers AI)
 *   GET  /ai-usage                    -> heute verbrauchte Neurons (Schätzung aus Token-Zahlen)
 *   GET  /manga/search?q=             -> Manga-Suche über MangaDex
 *   GET  /manga/series?id=            -> Details + höchstes Kapitel (alle Sprachen)
 *   POST /manga/latest { ids }        -> höchstes Kapitel für bis zu 40 Manga
 *   GET  /push/key                    -> öffentlicher VAPID-Schlüssel für Push
 *   POST /push/subscribe { subscription, device, lang?, app? } / POST /push/unsubscribe { endpoint }
 *     all devices get English messages
 *   POST /push/test                   -> Testnachricht an ein oder alle Geräte
 *   POST /push/run                    -> Prüfung sofort ausführen (läuft sonst per Cron alle 30 Minuten)
 *   POST /steam/connect { apiKey, profile? } / POST /steam/disconnect / GET /steam/status
 *   GET  /steam/search?q=             -> Spiele im Steam-Store finden (App-ID)
 *   GET  /steam/achievements?appid=   -> Erfolge mit Seltenheit und (falls Profil) freigeschalteten Erfolgen
 *   GET  /steam/games                 -> Spiele im eigenen Steam-Konto (für die Synchronisierung)
 *   GET  /playtime  (Bearer PSN)      -> Spielzeit der PS4/PS5-Spiele
 *   GET  /img?u=                      -> Bild mit CORS-Freigabe (für den teilbaren Jahresrückblick)
 */

const ALLOWED_ORIGINS = [
  'https://mark-stessl.github.io',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
];

const AUTH_BASE = 'https://ca.account.sony.com/api/authz/v3/oauth';
const CLIENT_ID = '09515159-7237-4370-9b40-3806e67c0891';
const CLIENT_BASIC = 'Basic MDk1MTUxNTktNzIzNy00MzcwLTliNDAtMzgwNmU2N2MwODkxOnVjUGprYTV0bnRCMktxc1A=';
const REDIRECT_URI = 'com.scee.psxandroid.scecompcall://redirect';
const SCOPE = 'psn:mobile.v2.core psn:clientapp';
const TROPHY_API = 'https://m.np.playstation.com/api/trophy/v1';
const MD_API = 'https://api.mangadex.org';
let SELF_ORIGIN = '';
const MD_HEADERS = { Accept: 'application/json', 'User-Agent': 'Afterglow/1.0 (https://mark-stessl.github.io/afterglow/)' };
const MD_RATINGS = 'contentRating[]=safe&contentRating[]=suggestive&contentRating[]=erotica';
const mdGet = async path => {
  const r = await fetch(MD_API + path, { headers: MD_HEADERS });
  if (!r.ok) { const e = new Error('md ' + r.status); e.status = 502; e.code = 'md_error'; throw e; }
  return r.json();
};
function mdManga(m) {
  const a = m.attributes || {};
  const pick = obj => obj?.en || obj?.['ja-ro'] || Object.values(obj || {})[0] || '';
  const altEn = (a.altTitles || []).map(t => t.en).filter(Boolean);
  const alt = (a.altTitles || []).map(pick).filter(Boolean);
  const title = a.title?.en || altEn[0] || a.title?.['ja-ro'] || pick(a.title);
  const coverRel = (m.relationships || []).find(r => r.type === 'cover_art');
  const file = coverRel?.attributes?.fileName;
  const authors = (m.relationships || []).filter(r => r.type === 'author' && r.attributes?.name).map(r => r.attributes.name);
  const kind = { ja: 'Manga', ko: 'Manhwa', zh: 'Manhua', 'zh-hk': 'Manhua' }[a.originalLanguage] || 'Comic';
  return {
    id: m.id, title, altTitle: alt.find(t => t !== title) || '', kind, year: a.year || null,
    status: a.status || '', completed: a.status === 'completed', lastChapter: a.lastChapter ? parseFloat(a.lastChapter) || null : null,
    cover: file ? `${SELF_ORIGIN}/manga/cover/${m.id}/${file}.512.jpg` : '',
    thumb: file ? `${SELF_ORIGIN}/manga/cover/${m.id}/${file}.256.jpg` : '',
    genres: (a.tags || []).filter(t => t.attributes?.group === 'genre').map(t => t.attributes.name?.en).filter(Boolean).slice(0, 6),
    summary: String(a.description?.en || pick(a.description) || '').replace(/\[[^\]]*\]\([^)]*\)/g, '').replace(/[*_#>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 3000),
    authors: [...new Set(authors)].slice(0, 3),
  };
}
async function mdLatest(id) {
  const agg = await mdGet(`/manga/${id}/aggregate`);
  const nums = Object.values(agg.volumes || {}).flatMap(v => Object.keys(v.chapters || {})).map(Number).filter(n => Number.isFinite(n));
  return nums.length ? Math.max(...nums) : null;
}
const AI_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const AI_DAILY_LIMIT = 10000; // Cloudflare's free allowance for the whole server, per day
// Cloudflare-Preisliste: Neurons pro Million Tokens für Llama 3.3 70B fp8-fast
const NEURONS_PER_M_IN = 26668, NEURONS_PER_M_OUT = 204805;
const MAX_GUESTS = 5;
const today = () => new Date().toISOString().slice(0, 10);
const resetAt = () => { const d = new Date(); d.setUTCHours(24, 0, 0, 0); return d.toISOString(); };
const personId = who => (who.ns ? who.id : 'owner');
const usageKey = who => `ai:${today()}:${personId(who)}`;
/** Everybody gets the same share of the day's allowance: 10,000 for one person, 5,000 each for two, … */
async function aiShare(env) { return Math.floor(AI_DAILY_LIMIT / (1 + (await getGuests(env)).length)); }
async function readUsage(env, who) {
  if (!env?.USAGE) return null;
  return (await env.USAGE.get(usageKey(who), 'json')) || { neurons: 0, runs: 0 };
}
async function writeUsage(env, who, u) {
  if (env?.USAGE) await env.USAGE.put(usageKey(who), JSON.stringify(u), { expirationTtl: 3 * 86400 });
}
// Cloudflare itself said "quota exceeded": nobody can run the AI until midnight UTC
const cfFullKey = () => `ai:${today()}:cf_full`;
const cfFull = async env => !!(env?.USAGE && await env.USAGE.get(cfFullKey()));
async function markCfFull(env) { if (env?.USAGE) await env.USAGE.put(cfFullKey(), '1', { expirationTtl: 2 * 86400 }); }
async function usageSummary(env, who) {
  const u = await readUsage(env, who);
  if (!u) return null;
  const limit = await aiShare(env);
  const used = Math.min(limit, Math.round(u.neurons));
  return { used, limit, remaining: limit - used, runs: u.runs, avg: u.runs ? Math.round(u.neurons / u.runs) : null, full: used >= limit || (await cfFull(env)), resetAt: resetAt() };
}
/** Push to this person's devices, once per day, when their share of the AI allowance is used up. */
async function notifyAiLimit(env, who, u) {
  if (u.notified || !env?.DATA) return u;
  const next = { ...u, notified: true };
  await writeUsage(env, who, next);
  const subs = (await env.DATA.get(who.ns + 'push-subs', 'json')) || [];
  if (subs.length) await broadcast(env, subs, [{ title: 'Afterglow', body: 'Your share of today\'s AI allowance is used up. It renews tomorrow.', url: './#/data', tag: 'ai-limit' }], who).catch(() => {});
  return next;
}
export default {
  async scheduled(event, env, ctx) {
    // one person per run (the free plan allows 50 outgoing requests per run): everybody is checked every 30 min × people
    const people = [{ role: 'owner', ns: '' }, ...(await getGuests(env)).map(g => ({ role: 'guest', ns: guestNs(g), id: g.id }))];
    const who = people[Math.floor(Date.now() / (30 * 60e3)) % people.length];
    ctx.waitUntil(runChecks(env, who).catch(() => {}));
  },
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Nightshelf-Key, X-Afterglow-Key',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin',
    };
    const json = (data, status = 200) =>
      new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const url = new URL(request.url);
    SELF_ORIGIN = url.origin;

    // Manga-Cover über den Server laden (MangaDex erlaubt keine direkten Bild-Links von anderen Seiten).
    // Ohne Schlüssel erreichbar, weil <img> keine Header schicken kann; nur Cover-Pfade sind erlaubt.
    const cm = url.pathname.match(/^\/manga\/cover\/([0-9a-f-]{36})\/([\w.-]+\.(?:jpg|png|jpeg|webp))$/i);
    if (cm && request.method === 'GET') {
      const cache = caches.default;
      const hit = await cache.match(request);
      if (hit) return hit;
      const img = await fetch(`https://uploads.mangadex.org/covers/${cm[1]}/${cm[2]}`, { headers: MD_HEADERS });
      if (!img.ok) return new Response('not found', { status: 404 });
      const res = new Response(img.body, { headers: { 'Content-Type': img.headers.get('Content-Type') || 'image/jpeg', 'Cache-Control': 'public, max-age=604800', 'Access-Control-Allow-Origin': '*' } });
      await cache.put(request, res.clone());
      return res;
    }
    try {
      if (url.pathname === '/') return json({ ok: true, service: 'afterglow-server', claimed: !!(await ownerHash(env)) });

      if (url.pathname === '/claim' && request.method === 'POST') {
        if (!env?.DATA) return json({ error: 'storage_missing' }, 501);
        if (await ownerHash(env)) return json({ error: 'already_claimed' }, 409);
        const { keyHash } = await request.json().catch(() => ({}));
        if (!/^[a-f0-9]{64}$/.test(keyHash || '')) return json({ error: 'key_invalid' }, 400);
        await env.DATA.put('owner', keyHash);
        return json({ ok: true });
      }

      // From here on: check the key once the server is claimed. The key says who is asking (owner, or a guest
      // with their own data prefix); an unclaimed server has no keys yet and acts as its own owner.
      const owner = await ownerHash(env);
      let who = { role: 'open', ns: '' };
      if (owner) {
        const given = request.headers.get('X-Nightshelf-Key') || request.headers.get('X-Afterglow-Key') || '';
        const h = given ? await sha256(given) : '';
        if (h && h === owner) who = { role: 'owner', ns: '' };
        else {
          const g = h ? (await getGuests(env)).find(x => x.hash === h) : null;
          if (!g) return json({ error: 'key_required' }, 403);
          who = { role: 'guest', ns: guestNs(g), id: g.id, name: g.name };
        }
      }

      if (url.pathname === '/me') {
        return json({ role: who.role, name: who.name || null, guests: (await getGuests(env)).length, ai: await usageSummary(env, who) });
      }
      if (url.pathname === '/guests' || url.pathname === '/guests/remove') return handleGuests(url, request, env, json, who, owner);

      if (url.pathname.startsWith('/push/')) return handlePush(url, request, env, json, who);
      if (url.pathname.startsWith('/steam/')) return handleSteam(url, request, env, json, who);
      // Bild-Weiterleitung für den Jahresrückblick (Canvas braucht Bilder mit CORS-Freigabe)
      if (url.pathname === '/img') {
        const u = url.searchParams.get('u') || '';
        if (!/^https:\/\/[^\s]+$/.test(u) || u.length > 1500) return json({ error: 'url_invalid' }, 400);
        const r = await fetch(u, { headers: { Accept: 'image/*', 'User-Agent': 'Afterglow/1.0' }, cf: { cacheTtl: 86400 } });
        const type = r.headers.get('Content-Type') || '';
        const len = +(r.headers.get('Content-Length') || 0);
        if (!r.ok || !/^image\//.test(type) || len > 6e6) return json({ error: 'not_image' }, 404);
        return new Response(r.body, { headers: { 'Content-Type': type, 'Cache-Control': 'private, max-age=86400', 'Access-Control-Allow-Origin': '*' } });
      }

      if (url.pathname === '/manga/search') {
        const q = (url.searchParams.get('q') || '').trim().slice(0, 100);
        if (q.length < 2) return json({ results: [] });
        const d = await mdGet(`/manga?limit=8&order[relevance]=desc&includes[]=cover_art&${MD_RATINGS}&title=${encodeURIComponent(q)}`);
        return json({ results: (d.data || []).map(mdManga) });
      }

      if (url.pathname === '/manga/series') {
        const id = url.searchParams.get('id') || '';
        if (!/^[0-9a-f-]{36}$/.test(id)) return json({ error: 'id_invalid' }, 400);
        const [d, latest, feed] = await Promise.all([
          mdGet(`/manga/${id}?includes[]=cover_art&includes[]=author`),
          mdLatest(id),
          mdGet(`/chapter?limit=1&order[readableAt]=desc&manga=${id}&${MD_RATINGS}`).catch(() => ({})),
        ]);
        const m = mdManga(d.data);
        return json({ ...m, latest: Math.max(latest || 0, m.lastChapter || 0) || null, lastUpload: feed.data?.[0]?.attributes?.readableAt || null });
      }

      if (url.pathname === '/manga/latest' && request.method === 'POST') {
        const { ids } = await request.json().catch(() => ({}));
        const list = (Array.isArray(ids) ? ids : []).filter(i => /^[0-9a-f-]{36}$/.test(String(i))).slice(0, 40);
        const out = {};
        let meta = {};
        try {
          const d = await mdGet(`/manga?limit=100&${MD_RATINGS}&contentRating[]=pornographic&${list.map(i => 'ids[]=' + i).join('&')}`);
          (d.data || []).forEach(m => { meta[m.id] = { status: m.attributes.status, lastChapter: parseFloat(m.attributes.lastChapter) || null }; });
        } catch {}
        for (const id of list) {
          try {
            const latest = await mdLatest(id);
            out[id] = { latest: Math.max(latest || 0, meta[id]?.lastChapter || 0) || null, status: meta[id]?.status || '', completed: meta[id]?.status === 'completed' };
          } catch {}
        }
        return json({ series: out });
      }

      if (url.pathname === '/data') {
        if (!env?.DATA) return json({ error: 'storage_missing' }, 501);
        if (!owner) return json({ error: 'not_claimed' }, 403);
        if (request.method === 'GET') {
          const stored = await env.DATA.get(who.ns + 'library', 'json');
          return json(stored || { version: 0, items: [], deleted: [], updatedAt: null });
        }
        if (request.method === 'PUT') {
          const body = await request.json().catch(() => null);
          if (!body || !Array.isArray(body.items)) return json({ error: 'body_invalid' }, 400);
          const stored = (await env.DATA.get(who.ns + 'library', 'json')) || { version: 0 };
          if ((body.baseVersion ?? -1) !== stored.version) return json({ error: 'conflict', version: stored.version }, 409);
          const next = { version: stored.version + 1, items: body.items, deleted: (body.deleted || []).slice(-5000), updatedAt: new Date().toISOString() };
          const text = JSON.stringify(next);
          if (text.length > 20 * 1024 * 1024) return json({ error: 'too_large' }, 413);
          await env.DATA.put(who.ns + 'library', text);
          return json({ ok: true, version: next.version, updatedAt: next.updatedAt });
        }
      }

      if (url.pathname === '/auth' && request.method === 'POST') {
        const { npsso } = await request.json().catch(() => ({}));
        if (!npsso || typeof npsso !== 'string' || npsso.length < 20) return json({ error: 'npsso_missing' }, 400);
        const code = await exchangeNpsso(npsso.trim());
        if (!code) return json({ error: 'npsso_invalid' }, 401);
        return json(await tokenRequest({ code, redirect_uri: REDIRECT_URI, grant_type: 'authorization_code', token_format: 'jwt' }));
      }

      if (url.pathname === '/refresh' && request.method === 'POST') {
        const { refreshToken } = await request.json().catch(() => ({}));
        if (!refreshToken) return json({ error: 'refresh_missing' }, 400);
        return json(await tokenRequest({ refresh_token: refreshToken, grant_type: 'refresh_token', token_format: 'jwt', scope: SCOPE }));
      }

      if (url.pathname === '/achievements' && request.method === 'POST') {
        if (!env || !env.AI) return json({ error: 'ai_missing' }, 501);
        const body = await request.json().catch(() => ({}));
        const title = String(body.title || '').trim().slice(0, 120);
        if (!title) return json({ error: 'title_missing' }, 400);
        const size = { short: 7, normal: 13, long: 19 }[body.size] || 13;
        const share = await aiShare(env);
        let u = await readUsage(env, who);
        // your share of the day is used up: say so (and push once), do not run
        if (u && u.neurons >= share) {
          await notifyAiLimit(env, who, u).catch(() => {});
          return json({ error: 'ai_limit', used: Math.min(share, Math.round(u.neurons)), limit: share, resetAt: resetAt() }, 429);
        }
        if (await cfFull(env)) return json({ error: 'ai_quota' }, 503);
        const info = await gameInfo(title);
        try {
          const { trophies, neurons } = await aiTrophies(env, { title, platform: String(body.platform || '').slice(0, 30), genre: String(body.genre || '').slice(0, 40), size, info });
          if (u) {
            u = { ...u, neurons: u.neurons + neurons, runs: u.runs + 1 };
            await writeUsage(env, who, u).catch(() => {});
            if (u.neurons >= share) await notifyAiLimit(env, who, u).catch(() => {}); // this run used the last of it
          }
          return json({ trophies, source: info ? info.page : null, neurons, ai: u ? { used: Math.min(share, Math.round(u.neurons)), limit: share } : null });
        } catch (e) {
          const msg = String(e.message || e);
          const quota = /neuron|quota|limit|4006|exceeded/i.test(msg);
          if (quota) await markCfFull(env).catch(() => {});
          return json({ error: quota ? 'ai_quota' : 'ai_failed', detail: msg.slice(0, 200) }, 503);
        }
      }

      if (url.pathname === '/ai-usage') {
        const sum = await usageSummary(env, who);
        if (!sum) return json({ error: 'usage_missing' }, 501);
        return json(sum);
      }

      const auth = request.headers.get('Authorization') || '';
      if (!/^Bearer .+/.test(auth)) return json({ error: 'token_missing' }, 401);
      const lang = url.searchParams.get('lang') || 'de-DE';
      const psn = path => psnGet(path, auth, lang);

      if (url.pathname === '/titles') {
        const titles = [];
        let offset = 0, total = Infinity;
        while (offset < total && offset < 5000) {
          const page = await psn(`/users/me/trophyTitles?limit=800&offset=${offset}`);
          (page.trophyTitles || []).forEach(t => titles.push({
            id: t.npCommunicationId,
            service: t.npServiceName,
            name: t.trophyTitleName,
            icon: t.trophyTitleIconUrl,
            platform: t.trophyTitlePlatform,
            progress: t.progress,
            defined: t.definedTrophies,
            earned: t.earnedTrophies,
            updated: t.lastUpdatedDateTime,
          }));
          total = page.totalItemCount ?? titles.length;
          offset += 800;
          if (!(page.trophyTitles || []).length) break;
        }
        return json({ titles });
      }

      // Spielzeit (PS5 und die meisten PS4-Spiele) aus der PlayStation-Spieleliste
      if (url.pathname === '/playtime') {
        const out = [];
        for (let offset = 0; offset < 2000; offset += 200) {
          const res = await fetch(`https://m.np.playstation.com/api/gamelist/v2/users/me/titles?categories=ps4_game,ps5_native_game&limit=200&offset=${offset}`, {
            headers: { Authorization: auth, 'Accept-Language': lang, Accept: 'application/json' },
          });
          if (res.status === 401 || res.status === 403) return json({ error: 'token_expired' }, 401);
          if (!res.ok) return json({ error: 'psn_error' }, 502);
          const d = await res.json();
          (d.titles || []).forEach(t => {
            const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(t.playDuration || '');
            const minutes = m ? (+(m[1] || 0)) * 60 + (+(m[2] || 0)) + Math.round(+(m[3] || 0) / 60) : null;
            out.push({ name: t.name || t.concept?.name || '', titleId: t.titleId, platform: t.category === 'ps5_native_game' ? 'PS5' : 'PS4', minutes, lastPlayed: t.lastPlayedDateTime || null, plays: t.playCount || null });
          });
          if (!(d.titles || []).length || out.length >= (d.totalItemCount ?? out.length)) break;
        }
        return json({ titles: out });
      }

      if (url.pathname === '/trophies') {
        const id = url.searchParams.get('id');
        const service = url.searchParams.get('service') === 'trophy2' ? 'trophy2' : 'trophy';
        if (!id || !/^[A-Z0-9_]+$/i.test(id)) return json({ error: 'id_invalid' }, 400);
        const q = `trophyGroups/all/trophies?npServiceName=${service}`;
        const [defs, mine] = await Promise.all([
          psn(`/npCommunicationIds/${id}/${q}`),
          psn(`/users/me/npCommunicationIds/${id}/${q}`),
        ]);
        const earned = new Map((mine.trophies || []).map(t => [t.trophyId, t]));
        const trophies = (defs.trophies || []).map(t => {
          const e = earned.get(t.trophyId) || {};
          return {
            id: t.trophyId,
            name: t.trophyName,
            desc: t.trophyDetail,
            type: t.trophyType,
            group: t.trophyGroupId,
            hidden: !!t.trophyHidden,
            icon: t.trophyIconUrl,
            earned: !!e.earned,
            earnedAt: e.earnedDateTime || null,
            rate: e.trophyEarnedRate != null ? parseFloat(e.trophyEarnedRate) : null,
          };
        });
        return json({ trophies });
      }

      return json({ error: 'not_found' }, 404);
    } catch (err) {
      const status = err.status || 500;
      return json({ error: err.code || 'upstream_error', detail: String(err.message || err).slice(0, 200) }, status);
    }
  },
};

async function exchangeNpsso(npsso) {
  const params = new URLSearchParams({
    access_type: 'offline', client_id: CLIENT_ID, redirect_uri: REDIRECT_URI, response_type: 'code', scope: SCOPE,
  });
  const res = await fetch(`${AUTH_BASE}/authorize?${params}`, {
    headers: { Cookie: `npsso=${npsso}` },
    redirect: 'manual',
  });
  const location = res.headers.get('location') || '';
  const match = location.match(/[?&]code=([^&]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

async function tokenRequest(fields) {
  const res = await fetch(`${AUTH_BASE}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: CLIENT_BASIC },
    body: new URLSearchParams(fields),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    const err = new Error(data.error_description || data.error || `token ${res.status}`);
    err.status = 401; err.code = 'auth_failed';
    throw err;
  }
  const now = Date.now();
  return {
    accessToken: data.access_token,
    expiresAt: now + (data.expires_in || 3600) * 1000,
    refreshToken: data.refresh_token,
    refreshExpiresAt: now + (data.refresh_token_expires_in || 5184000) * 1000,
  };
}

async function psnGet(path, auth, lang) {
  const res = await fetch(`${TROPHY_API}${path}`, {
    headers: { Authorization: auth, 'Accept-Language': lang, Accept: 'application/json' },
  });
  if (res.status === 401 || res.status === 403) {
    const err = new Error('PSN token rejected'); err.status = 401; err.code = 'token_expired'; throw err;
  }
  if (!res.ok) {
    const err = new Error(`PSN ${res.status}`); err.status = 502; err.code = 'psn_error'; throw err;
  }
  return res.json();
}

/* ---------- KI-Trophäen ---------- */

async function gameInfo(title) {
  const api = 'https://en.wikipedia.org/w/api.php?format=json&action=query&redirects=1';
  const headers = { 'User-Agent': 'Afterglow/1.0 (https://mark-stessl.github.io/afterglow/)' };
  try {
    const search = await (await fetch(`${api}&list=search&srlimit=5&srsearch=${encodeURIComponent(title + ' video game')}`, { headers })).json();
    const hit = (search.query?.search || []).find(h => /video game|game\b/i.test(h.snippet || '') || h.title.toLowerCase().includes(title.toLowerCase().slice(0, 8)));
    if (!hit) return null;
    const page = await (await fetch(`${api}&prop=extracts&explaintext=1&exsectionformat=wiki&titles=${encodeURIComponent(hit.title)}`, { headers })).json();
    const text = Object.values(page.query?.pages || {})[0]?.extract || '';
    if (!text) return null;
    const section = name => {
      const m = text.match(new RegExp(`\\n==\\s*${name}\\s*==\\n([\\s\\S]*?)(?=\\n==[^=])`, 'i'));
      return m ? m[1].replace(/\n{2,}/g, '\n').trim() : '';
    };
    const intro = text.split(/\n==/)[0].trim();
    const gameplay = section('Gameplay') || section('Game ?play') || section('Mechanics');
    const synopsis = section('Plot') || section('Synopsis') || section('Story');
    return {
      page: hit.title,
      text: [`INTRO: ${intro.slice(0, 900)}`, gameplay && `GAMEPLAY: ${gameplay.slice(0, 3800)}`, synopsis && `STORY: ${synopsis.slice(0, 1200)}`].filter(Boolean).join('\n\n'),
    };
  } catch { return null; }
}

async function aiTrophies(env, { title, platform, genre, size, info }) {
  const gold = Math.max(2, Math.round(size * 0.18)), silver = Math.max(2, Math.round(size * 0.3));
  const system = `You design PlayStation-style trophy lists for video games. Answer with JSON only.
Rules:
- Exactly ${size} trophies plus one platinum trophy.
- Tiers: about ${gold} gold, ${silver} silver, the rest bronze. The platinum is "platinum".
- Language: English. Names from the game (places, characters, items, abilities) stay as in the game.
- Names: short and inventive (1 to 4 words), wordplay welcome. No repeats.
- Descriptions: one concrete, checkable task (e.g. "Defeat X", "Collect 50 Y", "Finish world Z"), at most 12 words.
- Use the game info: real mechanics, places, bosses, collectibles, modes. Do not invent content that is not there. If info is missing, stay general but fitting for the genre.
- Mix story progress, exploration, collecting, skill/challenge, side content, and one or two funny trophies.
- No big spoilers about the ending.
Format: {"platinum":{"name":"...","desc":"..."},"trophies":[{"name":"...","desc":"...","tier":"bronze|silver|gold"}]}`;
  const user = `Game: ${title}${platform ? `\nPlatform: ${platform}` : ''}${genre ? `\nGenre: ${genre}` : ''}\n\nGame info (Wikipedia):\n${info ? info.text : 'No info found.'}`;
  const res = await env.AI.run(AI_MODEL, {
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    max_tokens: 2600, temperature: 0.7,
    response_format: { type: 'json_object' },
  });
  const usage = res?.usage || {};
  const inTok = usage.prompt_tokens ?? Math.ceil((system.length + user.length) / 3.5);
  const outTok = usage.completion_tokens ?? Math.ceil(JSON.stringify(res?.response ?? '').length / 3.5);
  const neurons = Math.ceil(inTok * NEURONS_PER_M_IN / 1e6 + outTok * NEURONS_PER_M_OUT / 1e6);
  let out = res?.response ?? res;
  if (typeof out === 'string') {
    const m = out.match(/\{[\s\S]*\}/);
    out = JSON.parse(m ? m[0] : out);
  }
  const tiers = ['bronze', 'silver', 'gold'];
  const clean = v => String(v || '').replace(/\s+/g, ' ').trim().slice(0, 140);
  // the model does not always use the exact key: take "trophies", else the first array of named objects
  const named = a => Array.isArray(a) && a.filter(t => t && typeof t === 'object' && (t.name || t.title)).length >= 4;
  const arr = named(out.trophies) ? out.trophies : Array.isArray(out) && named(out) ? out : Object.values(out || {}).find(named) || [];
  const list = arr
    .map(t => (t && !t.name && t.title ? { ...t, name: t.title } : t))
    .filter(t => t && t.name)
    .slice(0, size + 3)
    .map(t => ({ name: clean(t.name).slice(0, 60), desc: clean(t.desc || t.description), tier: tiers.includes(String(t.tier).toLowerCase()) ? String(t.tier).toLowerCase() : 'bronze' }));
  if (list.length < 4) throw new Error('ai_output_too_short: ' + JSON.stringify(out).slice(0, 120));
  const plat = out.platinum && out.platinum.name ? { name: clean(out.platinum.name).slice(0, 60), desc: clean(out.platinum.desc || 'Earn every other trophy'), tier: 'platinum' } : { name: `Master of ${title}`, desc: 'Earn every other trophy', tier: 'platinum' };
  return { trophies: [plat, ...list], neurons };
}

/* ---------- Schlüssel ---------- */

async function ownerHash(env) {
  if (!env?.DATA) return null;
  return env.DATA.get('owner');
}

/* ---------- Guests: the owner invites people, each gets their own data under a prefix ---------- */
const guestNs = g => `u:${g.id}:`;
async function getGuests(env) { return (env?.DATA && (await env.DATA.get('guests', 'json'))) || []; }

async function handleGuests(url, request, env, json, who, owner) {
  if (!env?.DATA) return json({ error: 'storage_missing' }, 501);
  if (who.role !== 'owner') return json({ error: 'owner_only' }, 403);
  const guests = await getGuests(env);
  if (url.pathname === '/guests' && request.method === 'GET') {
    const share = await aiShare(env);
    const list = [];
    for (const g of guests) {
      const u = await readUsage(env, { ns: guestNs(g), id: g.id });
      list.push({ id: g.id, name: g.name, createdAt: g.createdAt, aiUsed: u ? Math.min(share, Math.round(u.neurons)) : 0 });
    }
    return json({ share, max: MAX_GUESTS, guests: list });
  }
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  const body = await request.json().catch(() => ({}));
  if (url.pathname === '/guests') {
    const name = String(body.name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!name) return json({ error: 'name_invalid' }, 400);
    if (!/^[a-f0-9]{64}$/.test(body.keyHash || '') || body.keyHash === owner || guests.some(g => g.hash === body.keyHash)) return json({ error: 'key_invalid' }, 400);
    if (guests.length >= MAX_GUESTS) return json({ error: 'guest_limit' }, 409);
    const g = { id: body.keyHash.slice(0, 16), hash: body.keyHash, name, createdAt: new Date().toISOString() };
    await env.DATA.put('guests', JSON.stringify([...guests, g]));
    return json({ ok: true, id: g.id, share: await aiShare(env) });
  }
  // /guests/remove: the guest and everything stored under their prefix
  const g = guests.find(x => x.id === body.id);
  if (!g) return json({ error: 'guest_unknown' }, 404);
  await env.DATA.put('guests', JSON.stringify(guests.filter(x => x.id !== g.id)));
  let cursor;
  do {
    const page = await env.DATA.list({ prefix: guestNs(g), cursor });
    for (const k of page.keys) await env.DATA.delete(k.name);
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  return json({ ok: true });
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/* ---------- Push-Benachrichtigungen (Web Push, RFC 8291 + VAPID) ---------- */
const enc = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const concat = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let i = 0; parts.forEach(p => { out.set(p, i); i += p.length; }); return out; };

// Schlüsselpaar für VAPID: wird beim ersten Mal erzeugt und bleibt im eigenen Speicher, nie im Code
async function getVapid(env) {
  const stored = await env.DATA.get('vapid', 'json');
  if (stored) return stored;
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const v = { publicKey: b64u(await crypto.subtle.exportKey('raw', kp.publicKey)), privateJwk: await crypto.subtle.exportKey('jwk', kp.privateKey) };
  await env.DATA.put('vapid', JSON.stringify(v));
  return v;
}
async function vapidAuth(endpoint, v) {
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://mark-stessl.github.io/afterglow/' })));
  const key = await crypto.subtle.importKey('jwk', v.privateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${head}.${body}`));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${v.publicKey}`;
}
async function hkdf(salt, ikm, info, bits) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bits));
}
async function encryptPush(sub, plaintext) {
  const uaPub = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const local = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', local.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, local.privateKey, 256));
  const ikm = await hkdf(auth, shared, concat(enc.encode('WebPush: info\0'), uaPub, asPub), 256);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 128);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 96);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, concat(plaintext, new Uint8Array([2]))));
  const head = new Uint8Array(21 + asPub.length);
  head.set(salt, 0); new DataView(head.buffer).setUint32(16, 4096); head[20] = asPub.length; head.set(asPub, 21);
  return concat(head, ct);
}
async function sendPush(env, sub, data, vapid) {
  const v = vapid || await getVapid(env);
  const body = await encryptPush(sub, enc.encode(JSON.stringify(data)));
  const res = await fetch(sub.endpoint, {
    method: 'POST',
    headers: { Authorization: await vapidAuth(sub.endpoint, v), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'normal', ...(data.tag ? { Topic: String(data.tag).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) } : {}) },
    body,
  });
  return res.status;
}
const validSub = s => s && typeof s.endpoint === 'string' && /^https:\/\//.test(s.endpoint) && s.endpoint.length < 1000 && s.keys && /^[A-Za-z0-9_-]{80,100}$/.test(s.keys.p256dh || '') && /^[A-Za-z0-9_-]{16,30}$/.test(s.keys.auth || '');

async function broadcast(env, subs, messages, who = { ns: '' }) {
  const vapid = await getVapid(env);
  const dead = new Set(); let sent = 0;
  for (const m of messages) for (const s of subs) {
    if (dead.has(s.endpoint)) continue;
    // texts are English; a text may still be an { en } object
    const pick = v => (v && typeof v === 'object' ? v.en ?? v.de : v);
    const msg = { ...m, title: pick(m.title), body: pick(m.body), url: pick(m.url) };
    try { const st = await sendPush(env, s, msg, vapid); if (st === 404 || st === 410) dead.add(s.endpoint); else if (st < 300) sent++; } catch {}
  }
  if (dead.size) await env.DATA.put(who.ns + 'push-subs', JSON.stringify(subs.filter(s => !dead.has(s.endpoint))));
  return { sent, removed: dead.size };
}

async function handlePush(url, request, env, json, who) {
  if (!env?.DATA) return json({ error: 'storage_missing' }, 501);
  const subs = (await env.DATA.get(who.ns + 'push-subs', 'json')) || [];
  if (url.pathname === '/push/key') return json({ publicKey: (await getVapid(env)).publicKey });
  if (url.pathname === '/push/devices') return json({ devices: subs.map(s => ({ device: s.device, createdAt: s.createdAt })) });
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  const body = await request.json().catch(() => ({}));
  if (url.pathname === '/push/subscribe') {
    if (!validSub(body.subscription)) return json({ error: 'subscription_invalid' }, 400);
    const entry = { endpoint: body.subscription.endpoint, keys: body.subscription.keys, device: String(body.device || 'Gerät').slice(0, 60), lang: 'en', app: String(body.app || 'afterglow').slice(0, 20), createdAt: new Date().toISOString() };
    const next = [entry, ...subs.filter(s => s.endpoint !== entry.endpoint)].slice(0, 6);
    await env.DATA.put(who.ns + 'push-subs', JSON.stringify(next));
    return json({ ok: true, devices: next.length });
  }
  if (url.pathname === '/push/unsubscribe') {
    await env.DATA.put(who.ns + 'push-subs', JSON.stringify(subs.filter(s => s.endpoint !== body.endpoint)));
    return json({ ok: true });
  }
  if (url.pathname === '/push/test') {
    const targets = body.endpoint ? subs.filter(s => s.endpoint === body.endpoint) : subs;
    if (!targets.length) return json({ sent: 0 });
    return json(await broadcast(env, targets, [{ title: 'Afterglow', body: 'Notifications work. You will hear from Afterglow as soon as something new is out.', url: './#/upcoming', tag: 'test' }], who));
  }
  if (url.pathname === '/push/run') return json(await runChecks(env, who));
  return json({ error: 'not_found' }, 404);
}

/* Regelmäßige Prüfung (Cron): neue Anime-Folgen, Serienfolgen und Manga-Kapitel */
const NOTIFY_STATUS = ['active', 'paused', 'done'];
const recentlySeen = iso => iso && Date.now() - Date.parse(iso) < 2 * 3600 * 1000; // App hat es schon selbst gemeldet
async function runChecks(env, who = { ns: '' }) {
  if (!env?.DATA) return { skipped: 'storage_missing' };
  const subs = (await env.DATA.get(who.ns + 'push-subs', 'json')) || [];
  if (!subs.length) return { skipped: 'no_devices' };
  const lib = await env.DATA.get(who.ns + 'library', 'json');
  if (!lib?.items?.length) return { skipped: 'no_data' };
  const prev = (await env.DATA.get(who.ns + 'push-state', 'json')) || {};
  const state = { anime: {}, series: {}, manga: {}, cursor: 0, ...JSON.parse(JSON.stringify(prev)) };
  const items = lib.items.filter(i => NOTIFY_STATUS.includes(i.status));
  const news = [];
  const push = (it, body, tag, fresh) => { if (!fresh) news.push({ title: it.title, body, url: `./#/item/${it.id}`, tag, icon: /^https:/.test(it.cover || '') ? it.cover : undefined }); };
  let calls = 0;
  const BUDGET = Math.max(8, 44 - Math.min(subs.length, 6) * 4);

  // Anime: AniList lässt keine Server-Anfragen zu. Die App speichert aber die genauen Sendezeiten
  // der nächsten Folgen (item.upcoming) und synchronisiert sie; ist eine Sendezeit erreicht, ist die Folge da.
  const nowMs = Date.now(), nowIso = new Date(nowMs).toISOString();
  let animeChecked = 0;
  items.filter(i => i.type === 'anime' && Array.isArray(i.upcoming)).forEach(it => {
    const eps = it.upcoming.filter(u => u.kind === 'ep' && !u.dateOnly && Date.parse(u.at) <= nowMs).sort((a, b) => a.at.localeCompare(b.at));
    animeChecked++;
    const last = state.anime[it.id];
    if (last == null) { state.anime[it.id] = nowIso; return; }
    const due = eps.filter(u => u.at > last);
    if (!due.length) return;
    const a = due[0], b = due[due.length - 1];
    const label = b.season ? ` · ${b.season}` : '';
    push(it, { de: due.length > 1 ? `Folgen ${a.ep}–${b.ep} sind da${label}` : `Folge ${b.ep} ist da${b.last ? ' (Finale)' : ''}${label}`, en: due.length > 1 ? `Episodes ${a.ep}–${b.ep} are out${label}` : `Episode ${b.ep} is out${b.last ? ' (finale)' : ''}${label}` }, `a${String(it.id).slice(0, 12)}`, recentlySeen(it.newEpisodeAt));
    state.anime[it.id] = b.at;
  });
  Object.keys(state.anime).forEach(k => { if (!items.some(i => i.id === k)) delete state.anime[k]; });

  // Serien und Manga: reihum, damit jede Runde unter dem Abfrage-Limit bleibt
  const tasks = [
    ...items.filter(i => i.type === 'series' && /^tvmaze:\d+$/.test(i.external || '') && i.showStatus !== 'Ended').map(it => ({ kind: 'series', it })),
    ...items.filter(i => i.type === 'manga' && i.mangadexId && i.mdStatus !== 'completed').map(it => ({ kind: 'manga', it })),
  ];
  const n = tasks.length, start = n ? state.cursor % n : 0;
  let done = 0;
  for (let k = 0; k < n && calls < BUDGET; k++) {
    const { kind, it } = tasks[(start + k) % n];
    calls++; done++;
    try {
      if (kind === 'series') {
        const id = it.external.split(':')[1];
        const r = await fetch(`https://api.tvmaze.com/shows/${id}/episodes`);
        if (!r.ok) continue;
        const now = Date.now();
        const eps = (await r.json()).filter(e => e.type !== 'insignificant_special' && (e.airstamp ? Date.parse(e.airstamp) : e.airdate ? Date.parse(e.airdate + 'T20:00:00Z') : Infinity) <= now);
        const base = state.series[id];
        if (base != null && eps.length > base) {
          const last = eps[eps.length - 1];
          const cnt = eps.length - base;
          push(it, { de: cnt > 1 ? `${cnt} neue Folgen · bis Staffel ${last.season}, Folge ${last.number}` : `Neue Folge · Staffel ${last.season}, Folge ${last.number}${last.name ? ` · ${last.name}` : ''}`, en: cnt > 1 ? `${cnt} new episodes · up to S${last.season} E${last.number}` : `New episode · S${last.season} E${last.number}${last.name ? ` · ${last.name}` : ''}` }, `s${id}`, recentlySeen(it.newEpisodeAt));
        }
        state.series[id] = Math.max(base ?? 0, eps.length);
      } else {
        const latest = await mdLatest(it.mangadexId);
        if (!latest) continue;
        const base = Math.max(state.manga[it.mangadexId] ?? 0, it.chapters ?? 0);
        if (base > 0 && latest > base) push(it, { de: `Kapitel ${latest} ist da`, en: `Chapter ${latest} is out` }, `m${it.mangadexId.slice(0, 8)}`, recentlySeen(it.newChapterAt));
        state.manga[it.mangadexId] = Math.max(base, latest);
      }
    } catch {}
  }
  state.cursor = n ? (start + done) % n : 0;

  let messages = news;
  if (news.length > 4) messages = [...news.slice(0, 3), { title: { de: `${news.length - 3} weitere Neuigkeiten`, en: `${news.length - 3} more new things` }, body: news.slice(3, 8).map(m => m.title).join(', ') + (news.length > 8 ? ' …' : ''), url: './#/upcoming', tag: 'summary' }];
  const result = messages.length ? await broadcast(env, subs, messages, who) : { sent: 0 };
  if (JSON.stringify(state) !== JSON.stringify(prev)) await env.DATA.put(who.ns + 'push-state', JSON.stringify(state));
  return { checked: { anime: animeChecked, rotating: done, of: n }, news: news.length, ...result };
}

/* ---------- Steam (offizielle Steam Web API, eigener Schlüssel der jeweiligen Person) ---------- */
const STEAM_API = 'https://api.steampowered.com';
async function steamJSON(url) {
  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  if (r.status === 403 || r.status === 401) { const e = new Error('steam_forbidden'); e.code = 'steam_forbidden'; throw e; }
  if (!r.ok) { const e = new Error('steam_' + r.status); e.code = 'steam_unavailable'; throw e; }
  return r.json();
}
async function steamResolve(key, input) {
  const s = String(input || '').trim();
  const id = s.match(/(?:profiles\/)?(7656\d{13})/);
  if (id) return id[1];
  const vanity = (s.match(/steamcommunity\.com\/id\/([^/?#]+)/) || [])[1] || (/^[\w-]{2,32}$/.test(s) ? s : null);
  if (!vanity) return null;
  const d = await steamJSON(`${STEAM_API}/ISteamUser/ResolveVanityURL/v1/?key=${key}&vanityurl=${encodeURIComponent(vanity)}`);
  return d?.response?.success === 1 ? d.response.steamid : null;
}
// Offizielle Store-Bilder (Pfade enthalten bei neueren Spielen eine Prüfsumme, daher über die Store-API)
async function steamAssets(appid) {
  const input = { ids: [{ appid: +appid }], context: { language: 'german', country_code: 'AT' }, data_request: { include_assets: true } };
  try {
    const d = await steamJSON(`${STEAM_API}/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`);
    const a = d?.response?.store_items?.[0]?.assets;
    if (!a?.asset_url_format) return null;
    const u = f => `https://shared.cloudflare.steamstatic.com/store_item_assets/${a.asset_url_format.replace('${FILENAME}', f)}`;
    return { portrait: a.library_capsule_2x ? u(a.library_capsule_2x) : a.library_capsule ? u(a.library_capsule) : null, header: a.header ? u(a.header) : null };
  } catch { return null; }
}
async function steamCover(appid) {
  const a = await steamAssets(appid);
  return a?.portrait || a?.header || null;
}

async function handleSteam(url, request, env, json, who) {
  if (!env?.DATA) return json({ error: 'storage_missing' }, 501);
  const cfg = (await env.DATA.get(who.ns + 'steam', 'json')) || {};
  const p = url.pathname;

  if (p === '/steam/status') return json({ connected: !!cfg.key, steamid: cfg.steamid || null, name: cfg.name || null });

  if (p === '/steam/connect' && request.method === 'POST') {
    const body = await request.json().catch(() => ({}));
    const key = String(body.apiKey || '').trim().toUpperCase();
    if (!/^[0-9A-F]{32}$/.test(key)) return json({ error: 'key_invalid' }, 400);
    let steamid = null, name = null;
    try {
      if (body.profile) {
        steamid = await steamResolve(key, body.profile);
        if (!steamid) return json({ error: 'profile_not_found' }, 400);
        const s = await steamJSON(`${STEAM_API}/ISteamUser/GetPlayerSummaries/v2/?key=${key}&steamids=${steamid}`);
        const pl = s?.response?.players?.[0];
        name = pl?.personaname || null;
        // Schlüssel prüfen, falls kein Profil angegeben wurde: Schema eines bekannten Spiels laden
      } else await steamJSON(`${STEAM_API}/ISteamUserStats/GetSchemaForGame/v2/?key=${key}&appid=620`);
    } catch (e) { return json({ error: e.code === 'steam_forbidden' ? 'key_rejected' : 'steam_unavailable' }, 400); }
    await env.DATA.put(who.ns + 'steam', JSON.stringify({ key, steamid, name }));
    return json({ ok: true, steamid, name });
  }
  if (p === '/steam/disconnect' && request.method === 'POST') { await env.DATA.delete(who.ns + 'steam'); return json({ ok: true }); }

  if (p === '/steam/search') {
    const q = (url.searchParams.get('q') || '').slice(0, 120);
    if (!q) return json({ results: [] });
    const d = await steamJSON(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(q)}&l=german&cc=AT`).catch(() => null);
    return json({ results: (d?.items || []).filter(i => i.type === 'app').slice(0, 10).map(i => ({ appid: i.id, name: i.name, thumb: i.tiny_image })) });
  }

  if (p === '/steam/cover') {
    const appid = (url.searchParams.get('appid') || '').replace(/\D/g, '');
    if (!appid) return json({ error: 'appid_missing' }, 400);
    return json({ appid: +appid, ...(await steamAssets(appid) || {}) });
  }

  if (!cfg.key) return json({ error: 'steam_not_connected' }, 400);

  if (p === '/steam/achievements') {
    const appid = (url.searchParams.get('appid') || '').replace(/\D/g, '');
    if (!appid) return json({ error: 'appid_missing' }, 400);
    let schema;
    try { schema = await steamJSON(`${STEAM_API}/ISteamUserStats/GetSchemaForGame/v2/?key=${cfg.key}&appid=${appid}&l=german`); }
    catch (e) { return json({ error: e.code === 'steam_forbidden' ? 'key_rejected' : 'steam_unavailable' }, 502); }
    const game = schema?.game || {};
    const list = game.availableGameStats?.achievements || [];
    const pct = {};
    try {
      const g = await steamJSON(`${STEAM_API}/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=${appid}`);
      (g?.achievementpercentages?.achievements || []).forEach(a => { pct[a.name] = +(+a.percent).toFixed(1); });
    } catch {}
    const mine = {};
    let playerError = null;
    if (cfg.steamid && list.length) {
      try {
        const pa = await steamJSON(`${STEAM_API}/ISteamUserStats/GetPlayerAchievements/v1/?key=${cfg.key}&steamid=${cfg.steamid}&appid=${appid}`);
        if (pa?.playerstats?.success === false) playerError = 'not_owned';
        (pa?.playerstats?.achievements || []).forEach(a => { mine[a.apiname] = a.achieved ? (a.unlocktime ? new Date(a.unlocktime * 1000).toISOString() : true) : false; });
      } catch (e) { playerError = e.code === 'steam_forbidden' ? 'profile_private' : 'unavailable'; }
    }
    let playMinutes = null, lastPlayed = null;
    if (cfg.steamid) {
      try {
        const og = await steamJSON(`${STEAM_API}/IPlayerService/GetOwnedGames/v1/?key=${cfg.key}&steamid=${cfg.steamid}&include_played_free_games=1&appids_filter%5B0%5D=${appid}`);
        const g = og?.response?.games?.[0];
        if (g) { playMinutes = g.playtime_forever || 0; lastPlayed = g.rtime_last_played ? new Date(g.rtime_last_played * 1000).toISOString() : null; }
      } catch {}
    }
    return json({
      appid: +appid, name: game.gameName || null, cover: await steamCover(appid), playerError, playMinutes, lastPlayed,
      achievements: list.map(a => ({ api: a.name, name: a.displayName || a.name, desc: a.description || '', hidden: !!a.hidden, icon: a.icon || '', rarity: pct[a.name] ?? null, done: !!mine[a.name], doneAt: typeof mine[a.name] === 'string' ? mine[a.name] : null })),
    });
  }

  if (p === '/steam/games') {
    if (!cfg.steamid) return json({ error: 'profile_missing' }, 400);
    try {
      const d = await steamJSON(`${STEAM_API}/IPlayerService/GetOwnedGames/v1/?key=${cfg.key}&steamid=${cfg.steamid}&include_appinfo=1&include_played_free_games=1`);
      const games = (d?.response?.games || []).map(g => ({ appid: g.appid, name: g.name, minutes: g.playtime_forever || 0, lastPlayed: g.rtime_last_played ? new Date(g.rtime_last_played * 1000).toISOString() : null }));
      if (!games.length && !d?.response?.game_count) return json({ error: 'profile_private' }, 400);
      return json({ games });
    } catch (e) { return json({ error: e.code === 'steam_forbidden' ? 'profile_private' : 'steam_unavailable' }, 502); }
  }
  return json({ error: 'not_found' }, 404);
}

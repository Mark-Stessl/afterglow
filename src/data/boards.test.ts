/**
 * Tests for the newer parts: scoreboard numbers and the year grid, the departures rules, the server
 * address check, the push key conversion, and the server's push subscriptions (language per device).
 */
import { describe, expect, it } from 'vitest';
import { countdown, dayDiff, dayLabel, status } from './departures';
import { keyBytes } from './push';
import { dayActivity, dayKey, scoreNumbers, streak, topActivity, yearRecap } from './stats';
import type { Item, Trophy } from './types';
import { serverAddress } from './worker';

const NOW = new Date(2026, 10, 30, 17, 42); // Mon 30 Nov 2026, 17:42 local
const at = (y: number, m: number, d: number, h = 20) => new Date(y, m, d, h).toISOString();
const item = (p: Partial<Item>): Item => ({ id: Math.random().toString(36), type: 'anime', title: 'X', status: 'active', addedAt: '2025-01-01', updatedAt: '2026-01-01', ...p });
const plat = (doneAt: string): Trophy => ({ id: 'p', name: 'P', desc: '', tier: 'platinum', done: true, doneAt });

describe('scoreboard numbers', () => {
  const items: Item[] = [
    item({ type: 'anime', episodes: 24, episodesSeen: 24, watchLog: [{ at: at(2026, 10, 3), n: 3 }, { at: at(2026, 4, 1), n: 5 }, { at: at(2025, 2, 1), n: 2 }] }),
    item({ type: 'manga', chaptersRead: 100, readLog: [{ at: at(2026, 10, 20), n: 4 }, { at: at(2026, 0, 2), n: 6 }] }),
    item({ type: 'movie', status: 'done', finishedAt: at(2026, 10, 12) }),
    item({ type: 'movie', status: 'done', finishedAt: at(2025, 6, 1) }),
    item({ type: 'game', playH: 40, status: 'done', finishedAt: at(2026, 3, 1), trophies: [plat(at(2026, 10, 2))] }),
    item({ type: 'game', playH: 0, trophies: [plat(at(2024, 1, 1))] }),
  ];

  it('counts a year from the dated history', () => {
    const n = scoreNumbers(items, 2026, NOW);
    expect(n.episodes).toBe(8);      // 3 + 5 in 2026
    expect(n.chapters).toBe(10);     // 4 + 6
    expect(n.movies).toBe(1);
    expect(n.platinum).toBe(1);
    expect(n.finished).toBe(2);      // the 2026 movie and the game
  });

  it('counts this month separately', () => {
    const n = scoreNumbers(items, 2026, NOW);
    expect(n.episodesMonth).toBe(3);
    expect(n.chaptersMonth).toBe(4);
    expect(n.moviesMonth).toBe(1);
    expect(n.platinumMonth).toBe(1);
  });

  it('all time takes the counters, or the log when it holds more', () => {
    const n = scoreNumbers(items, 'all', NOW);
    expect(n.episodes).toBe(24);     // counter 24 beats log 10
    expect(n.chapters).toBe(100);
    expect(n.platinum).toBe(2);
    const logHeavy = [item({ type: 'series', episodes: 10, episodesSeen: 2, watchLog: [{ at: at(2026, 1, 1), n: 9 }] })];
    expect(scoreNumbers(logHeavy, 'all', NOW).episodes).toBe(9);
  });

  it('hours are all time, with the number of games that have any', () => {
    const n = scoreNumbers(items, 2026, NOW);
    expect(n.hours).toBe(40);
    expect(n.gamesPlayed).toBe(1);
  });
});

describe('year grid', () => {
  it('adds up each day and picks its main activity', () => {
    const acts = dayActivity([
      item({ watchLog: [{ at: at(2026, 10, 3), n: 2 }] }),
      item({ type: 'manga', readLog: [{ at: at(2026, 10, 3), n: 5 }] }),
      item({ type: 'movie', status: 'done', finishedAt: at(2026, 10, 4) }),
    ]);
    const nov3 = acts.get(dayKey(new Date(2026, 10, 3)))!;
    expect(nov3).toEqual({ watched: 2, read: 5, trophies: 0, movies: 0 });
    expect(topActivity(nov3)).toBe('read');
    expect(acts.get(dayKey(new Date(2026, 10, 4)))!.movies).toBe(3); // a movie counts as 3
  });
});

describe('streak', () => {
  const now = new Date(2026, 10, 30, 20);
  const days = (...back: number[]) => new Map(back.map(b => [dayKey(new Date(2026, 10, 30 - b)), 1]));
  it('counts back from today', () => expect(streak(days(0, 1, 2, 4), now)).toEqual({ current: 3, best: 3 }));
  it('keeps going while today is still empty', () => expect(streak(days(1, 2), now).current).toBe(2));
  it('ends after a whole empty day', () => expect(streak(days(2, 3, 4), now).current).toBe(0));
  it('remembers the best run, across months', () => expect(streak(days(0, 30, 31, 32, 33), now)).toEqual({ current: 1, best: 4 }));
  it('is zero with nothing logged', () => expect(streak(new Map(), now)).toEqual({ current: 0, best: 0 }));
});

describe('year recap', () => {
  const at = (m: number, d: number, y = 2026) => new Date(y, m, d, 20).toISOString();
  const items = [
    { id: 'a', type: 'series', title: 'A', status: 'active', watchLog: [{ at: at(2, 1), n: 3 }, { at: at(2, 2), n: 2 }, { at: at(5, 9, 2025), n: 9 }] },
    { id: 'b', type: 'anime', title: 'B', status: 'active', watchLog: [{ at: at(2, 3), n: 1 }] },
    { id: 'm', type: 'manga', title: 'M', status: 'active', readLog: [{ at: at(7, 1), n: 40 }] },
  ] as unknown as Item[];
  const r = yearRecap(items, 2026);
  it('counts only the year', () => { expect(r.episodes).toBe(6); expect(r.chapters).toBe(40); });
  it('ranks the shows', () => expect(r.topShows.map(x => [x.title, x.n])).toEqual([['A', 5], ['B', 1]]));
  it('finds the busiest month', () => expect(r.busiest).toEqual({ month: 7, n: 40 }));
  it('measures active days and the best run', () => { expect(r.activeDays).toBe(4); expect(r.bestRun).toBe(3); });
});

describe('departures', () => {
  const t = (d: number, h = 20, m = 0) => new Date(2026, 10, 30 + d, h, m).getTime();

  it('labels days', () => {
    expect(dayLabel(t(0), NOW.getTime())[0]).toBe('Today');
    expect(dayLabel(t(1), NOW.getTime())[0]).toBe('Tomorrow');
    expect(dayLabel(t(3), NOW.getTime())[0]).toBe('Thursday');
    expect(dayLabel(t(9), NOW.getTime())[0]).toBe('Next week');
    expect(dayLabel(t(21), NOW.getTime())[0]).toBe('In 3 weeks');
    expect(dayDiff(t(1, 0, 5), NOW.getTime())).toBe(1);
  });

  it('counts down in hours, days and hours, or days', () => {
    expect(countdown({ t: t(0, 18, 0), dateOnly: false }, NOW.getTime())[0]).toBe('00:18');
    expect(countdown({ t: t(2, 22, 0), dateOnly: false }, NOW.getTime())[0]).toBe('2D 04H');
    expect(countdown({ t: t(12), dateOnly: false }, NOW.getTime())[0]).toBe('12 DAYS');
    expect(countdown({ t: t(0), dateOnly: true }, NOW.getTime())[0]).toBe('TODAY');
    expect(countdown({ t: t(1), dateOnly: true }, NOW.getTime())[0]).toBe('1 DAY');
  });

  it('finale and premiere win over boarding', () => {
    expect(status({ t: t(0), kind: 'ep', last: true }, NOW.getTime())).toBe('Finale');
    expect(status({ t: t(5), kind: 'start' }, NOW.getTime())).toBe('Premiere');
    expect(status({ t: t(0), kind: 'ep' }, NOW.getTime())).toBe('Boarding');
    expect(status({ t: t(2), kind: 'game' }, NOW.getTime())).toBe('On time');
  });
});

describe('server address', () => {
  it('takes https hosts, with or without a trailing slash', () => {
    expect(serverAddress(' https://afterglow-server.mark.workers.dev/ ')).toBe('https://afterglow-server.mark.workers.dev');
    expect(serverAddress('https://a.workers.dev')).toBe('https://a.workers.dev');
  });
  it('refuses anything else', () => {
    expect(serverAddress('http://a.workers.dev')).toBeNull();
    expect(serverAddress('a.workers.dev')).toBeNull();
    expect(serverAddress('https://a.workers.dev/path')).toBeNull();
    expect(serverAddress('https://a b.dev')).toBeNull();
  });
});

describe('push key', () => {
  it('decodes base64url without padding', () => {
    const bytes = new Uint8Array([0, 251, 255, 16, 65, 200, 7]);
    const b64u = Buffer.from(bytes).toString('base64url');
    expect([...keyBytes(b64u)]).toEqual([...bytes]);
  });
});

describe('server push subscriptions', () => {
  it('stores each device (English texts) and sends to it', async () => {
    // @ts-expect-error plain JS module
    const worker = (await import('../../worker/psn-worker.js')).default;
    const kv = new Map<string, string>();
    const env = { DATA: {
      get: async (k: string, type?: string) => { const v = kv.get(k); return v == null ? null : type === 'json' ? JSON.parse(v) : v; },
      put: async (k: string, v: string) => { kv.set(k, v); },
      delete: async (k: string) => { kv.delete(k); },
    } };
    const sent: string[] = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
      if (String(url).startsWith('https://push.example/')) { sent.push(String(url)); return new Response('', { status: 201 }); }
      return realFetch(url, init);
    }) as typeof fetch;
    try {
      const call = (path: string, body?: unknown) => worker.fetch(new Request('https://w.example' + path, {
        method: body ? 'POST' : 'GET', headers: { Origin: 'https://mark-stessl.github.io', 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined,
      }), env).then((r: Response) => r.json());
      const device = async (name: string) => {
        const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
        const raw = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
        return { endpoint: `https://push.example/${name}`, keys: { p256dh: Buffer.from(raw).toString('base64url'), auth: Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url') } };
      };
      const phone = await device('phone'), mac = await device('mac');
      expect((await call('/push/subscribe', { subscription: phone, device: 'iPhone', lang: 'en', app: 'afterglow' })).ok).toBe(true);
      expect((await call('/push/subscribe', { subscription: mac, device: 'Mac' })).ok).toBe(true);
      const subs = JSON.parse(kv.get('push-subs')!);
      expect(subs.map((s: { device: string; lang: string; app: string }) => [s.device, s.lang, s.app])).toEqual([['Mac', 'en', 'afterglow'], ['iPhone', 'en', 'afterglow']]);
      const r = await call('/push/test', {});
      expect(r.sent).toBe(2);
      expect(sent.sort()).toEqual(['https://push.example/mac', 'https://push.example/phone']);
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});

describe('server guests', () => {
  const sha = async (t: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
  const store = () => {
    const kv = new Map<string, string>();
    return { kv, api: {
      get: async (k: string, type?: string) => { const v = kv.get(k); return v == null ? null : type === 'json' ? JSON.parse(v) : v; },
      put: async (k: string, v: string) => { kv.set(k, v); },
      delete: async (k: string) => { kv.delete(k); },
      list: async ({ prefix }: { prefix: string }) => ({ keys: [...kv.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }),
    } };
  };
  it('keeps every person\'s library, push devices and AI share apart', async () => {
    // @ts-expect-error plain JS module
    const worker = (await import('../../worker/psn-worker.js')).default;
    const data = store(), usage = store();
    const env = { DATA: data.api, USAGE: usage.api, AI: { run: async () => { throw new Error('the AI must not run here'); } } };
    const pushed: string[] = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
      if (String(url).startsWith('https://push.example/')) { pushed.push(String(url)); return new Response('', { status: 201 }); }
      return realFetch(url, init);
    }) as typeof fetch;
    try {
      const call = async (path: string, key: string | null, body?: unknown, method?: string) => {
        const r: Response = await worker.fetch(new Request('https://w.example' + path, {
          method: method || (body !== undefined ? 'POST' : 'GET'),
          headers: { Origin: 'https://mark-stessl.github.io', 'Content-Type': 'application/json', ...(key ? { 'X-Nightshelf-Key': key } : {}) },
          body: body !== undefined ? JSON.stringify(body) : undefined,
        }), env);
        return { status: r.status, body: await r.json() };
      };
      const OWNER = 'OWNER-KEY', GUEST = 'GUEST-KEY';
      expect((await call('/claim', null, { keyHash: await sha(OWNER) })).body.ok).toBe(true);
      expect((await call('/', null)).body.service).toBe('afterglow-server');

      // only the owner invites; a stranger's key and a guest's key cannot
      expect((await call('/guests', 'nope')).status).toBe(403);
      expect((await call('/guests', OWNER, { keyHash: await sha(GUEST), name: '  Alex  ' })).body.share).toBe(5000);
      expect((await call('/guests', OWNER, { keyHash: await sha(GUEST), name: 'Again' })).body.error).toBe('key_invalid');
      expect((await call('/guests', GUEST)).body.error).toBe('owner_only');
      expect((await call('/me', OWNER)).body).toMatchObject({ role: 'owner', guests: 1 });
      expect((await call('/me', GUEST)).body).toMatchObject({ role: 'guest', name: 'Alex' });

      // separate libraries
      expect((await call('/data', OWNER, { items: [{ id: 'mine' }], deleted: [], baseVersion: 0 }, 'PUT')).body.version).toBe(1);
      expect((await call('/data', GUEST)).body.items).toEqual([]);
      expect((await call('/data', GUEST, { items: [{ id: 'theirs' }], deleted: [], baseVersion: 0 }, 'PUT')).body.version).toBe(1);
      expect((await call('/data', OWNER)).body.items).toEqual([{ id: 'mine' }]);
      expect((await call('/data', GUEST)).body.items).toEqual([{ id: 'theirs' }]);

      // push devices are separate too
      const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
      const raw = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
      const sub = { endpoint: 'https://push.example/guest-phone', keys: { p256dh: Buffer.from(raw).toString('base64url'), auth: Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url') } };
      expect((await call('/push/subscribe', GUEST, { subscription: sub, device: 'Alex phone' })).body.ok).toBe(true);
      expect((await call('/push/devices', OWNER)).body.devices).toEqual([]);
      expect((await call('/push/devices', GUEST)).body.devices).toHaveLength(1);

      // the AI allowance: 10,000 neurons split 50/50; a used-up share says so and pushes once
      const day = new Date().toISOString().slice(0, 10), gid = (await sha(GUEST)).slice(0, 16);
      await usage.api.put('ai:' + day + ':' + gid, JSON.stringify({ neurons: 5000, runs: 4 }));
      expect((await call('/me', GUEST)).body.ai).toMatchObject({ used: 5000, limit: 5000, remaining: 0, full: true });
      expect((await call('/me', OWNER)).body.ai).toMatchObject({ used: 0, limit: 5000, full: false });
      const blocked = await call('/achievements', GUEST, { title: 'Hollow Knight' });
      expect(blocked.status).toBe(429);
      expect(blocked.body).toMatchObject({ error: 'ai_limit', used: 5000, limit: 5000 });
      expect(pushed).toEqual(['https://push.example/guest-phone']);
      await call('/achievements', GUEST, { title: 'Hollow Knight' });
      expect(pushed).toHaveLength(1); // told once per day
      expect((await call('/guests', OWNER)).body.guests[0]).toMatchObject({ name: 'Alex', aiUsed: 5000 });

      // removing a guest deletes what they stored
      expect([...data.kv.keys()].some(k => k.startsWith('u:' + gid + ':'))).toBe(true);
      expect((await call('/guests/remove', OWNER, { id: gid })).body.ok).toBe(true);
      expect([...data.kv.keys()].some(k => k.startsWith('u:' + gid + ':'))).toBe(false);
      expect((await call('/data', GUEST)).status).toBe(403);
      expect((await call('/me', OWNER)).body.ai.limit).toBe(10000);
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});

describe('anime list import', async () => {
  const { groupShows, showItem, showStatus } = await import('./animeImport');
  type E = import('./animeImport').ListEntry;
  const e = (id: number, p: Partial<E>): E => ({ anilistId: id, title: `T${id}`, format: 'TV', episodes: 12, progress: 0, score: 0, status: 'planned', year: 2020, start: `2020-0${id % 9 + 1}-01`, cover: '', genres: [], links: [], ...p });

  it('joins seasons and movies of one show, keeps other shows apart', () => {
    const groups = groupShows([
      e(1, { start: '2019-01-01', links: [2] }), e(2, { start: '2020-01-01', links: [1, 3] }), e(3, { format: 'MOVIE', start: '2021-01-01', links: [2] }),
      e(9, { title: 'Other' }),
    ]);
    expect(groups.map(g => g.map(x => x.anilistId))).toEqual([[1, 2, 3], [9]]);
  });

  it('works out the show status from its seasons', () => {
    expect(showStatus([e(1, { status: 'done' }), e(2, { status: 'active' })])).toBe('active');
    expect(showStatus([e(1, { status: 'done' }), e(2, { status: 'done' })])).toBe('done');
    expect(showStatus([e(1, { status: 'done' }), e(2, { status: 'planned' })])).toBe('active');
    expect(showStatus([e(1, { status: 'planned' })])).toBe('planned');
    expect(showStatus([e(1, { status: 'dropped' }), e(2, { status: 'done' })])).toBe('done');
    expect(showStatus([e(1, { status: 'paused' }), e(2, { status: 'done' })])).toBe('paused');
  });

  it('builds one item named after the first TV season, every entry a season inside', () => {
    const it = showItem([
      e(1, { title: 'Frieren', status: 'done', progress: 28, episodes: 28, score: 5, start: '2023-09-29' }),
      e(2, { title: 'Frieren Season 2', status: 'active', progress: 4, episodes: 10, start: '2026-01-10' }),
      e(3, { title: 'Frieren Movie', format: 'MOVIE', episodes: 1, start: '2027-01-01' }),
    ]);
    expect(it.title).toBe('Frieren');
    expect(it.status).toBe('active');
    expect(it.rating).toBe(5);
    expect(it.seasonList!.map(s => s.label)).toEqual(['Season 1', 'Season 2', 'Movie']);
    expect(it.episodesSeen).toBe(32);
    expect(it.anilistId).toBe(1);
  });
});

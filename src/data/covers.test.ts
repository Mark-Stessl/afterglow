import { describe, expect, it, vi } from 'vitest';

// in-memory localStorage before the store module reads it
vi.hoisted(() => {
  const m = new Map<string, string>();
  const ls = {
    getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, String(v)); },
    removeItem: (k: string) => { m.delete(k); }, clear: () => m.clear(), key: () => null, get length() { return m.size; },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true });
});

import { dueForRetry, externalId, needsCover, pickHit, RETRY_DAYS, type CanLook } from './covers';
import type { Item } from './types';

const NOW = Date.parse('2026-11-30T12:00:00Z');
const daysAgo = (d: number) => new Date(NOW - d * 86400000).toISOString();
const item = (id: string, p: Partial<Item> = {}): Item =>
  ({ id, type: 'anime', title: `Title ${id}`, status: 'planned', addedAt: '', updatedAt: '', ...p } as Item);
const ALL: CanLook = { anime: true, series: true, movie: true, manga: true, game: true };

describe('dueForRetry', () => {
  it('is due when never tried or the date is unreadable', () => {
    expect(dueForRetry(undefined, NOW)).toBe(true);
    expect(dueForRetry('nonsense', NOW)).toBe(true);
  });
  it(`waits ${RETRY_DAYS} days after a try`, () => {
    expect(dueForRetry(daysAgo(1), NOW)).toBe(false);
    expect(dueForRetry(daysAgo(29.9), NOW)).toBe(false);
    expect(dueForRetry(daysAgo(30), NOW)).toBe(true);
    expect(dueForRetry(daysAgo(90), NOW)).toBe(true);
  });
});

describe('needsCover', () => {
  it('takes only items without a cover, never one the user chose', () => {
    const list = [item('a'), item('b', { cover: 'https://x/c.jpg' }), item('c', { coverCustom: true }), item('d', { cover: '' })];
    expect(needsCover(list, {}, ALL, NOW).map(i => i.id)).toEqual(['a', 'd']);
  });
  it('skips items tried in the last 30 days', () => {
    const list = [item('a'), item('b'), item('c')];
    const tried = { a: daysAgo(2), b: daysAgo(31) };
    expect(needsCover(list, tried, ALL, NOW).map(i => i.id)).toEqual(['b', 'c']);
  });
  it('skips types that cannot be looked up (manga without sync key, movies without TMDB key)', () => {
    const list = [item('a', { type: 'manga' }), item('m', { type: 'movie' }), item('s', { type: 'series' })];
    expect(needsCover(list, {}, { ...ALL, manga: false, movie: false }, NOW).map(i => i.id)).toEqual(['s']);
  });
  it('skips items without a title', () => {
    expect(needsCover([item('a', { title: '  ' })], {}, ALL, NOW)).toEqual([]);
  });
});

describe('pickHit', () => {
  const hit = (title: string, year: number | null, cover = 'c.jpg') => ({ title, year, cover });
  it('takes the hit with the same title, ignoring case and punctuation', () => {
    const hits = [hit('Frieren: Beyond the Journey’s End', 2023), hit('Frieren', 2023)];
    expect(pickHit(hits, 'frieren', 2023)).toBe(hits[1]);
    expect(pickHit(hits, 'Frieren - Beyond the Journeys End', null)).toBe(hits[0]);
  });
  it('rejects a different year when both are known, and hits without a cover', () => {
    expect(pickHit([hit('Dune', 1984)], 'Dune', 2021)).toBeNull();
    expect(pickHit([hit('Dune', null)], 'Dune', 2021)).not.toBeNull();
    expect(pickHit([hit('Dune', 2021, '')], 'Dune', 2021)).toBeNull();
  });
  it('never guesses: no match means no cover', () => {
    expect(pickHit([hit('Dune: Part Two', 2024)], 'Dune', 2021)).toBeNull();
    expect(pickHit([hit('Anything', 2024)], '!!!', null)).toBeNull();
  });
  it('also matches alternative titles', () => {
    const h = { ...hit('Attack on Titan', 2013), alt: 'Shingeki no Kyojin' };
    expect(pickHit([h], 'Shingeki no Kyojin', 2013, x => [x.alt])).toBe(h);
  });
});

describe('externalId', () => {
  it('reads the id for the right source only', () => {
    expect(externalId('tvmaze:123', 'tvmaze')).toBe('123');
    expect(externalId('tmdb:123', 'tvmaze')).toBeNull();
    expect(externalId(undefined, 'anilist')).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { houseMood, moodName, seasonDate, winter } from './mood';

describe('house mood', () => {
  it('follows the clock', () => {
    expect(moodName(19)).toBe('evening');
    expect(moodName(23)).toBe('night');
    expect(moodName(3)).toBe('night');
    expect(moodName(6)).toBe('dawn');
    expect(moodName(13)).toBe('day');
    expect(houseMood(3).name).toBe('night');
  });
});

describe('winter', () => {
  it('is on in December and January only', () => {
    const on = Array.from({ length: 12 }, (_, m) => winter(new Date(2026, m, 15)));
    expect(on).toEqual([true, false, false, false, false, false, false, false, false, false, false, true]);
  });
  it('uses the local date at the month edges', () => {
    expect(winter(new Date(2026, 10, 30, 23, 59))).toBe(false);
    expect(winter(new Date(2026, 11, 1, 0, 0))).toBe(true);
    expect(winter(new Date(2027, 0, 31, 23, 59))).toBe(true);
    expect(winter(new Date(2027, 1, 1, 0, 0))).toBe(false);
  });
  it('can be forced with ?month=', () => {
    const june = new Date(2026, 5, 10, 19);
    expect(seasonDate(null, june)).toBe(june);
    expect(winter(seasonDate('12', june))).toBe(true);
    expect(winter(seasonDate('1', june))).toBe(true);
    expect(winter(seasonDate('7', new Date(2026, 11, 24)))).toBe(false);
    expect(seasonDate('12', june).getHours()).toBe(19);
  });
  it('ignores a bad ?month=', () => {
    const dec = new Date(2026, 11, 5);
    for (const bad of ['', '0', '13', 'abc', '1.5']) expect(seasonDate(bad, dec)).toBe(dec);
  });
});

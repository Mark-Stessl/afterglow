/**
 * The house follows your clock: a warm evening (17–22 h, the classic look), deep night (22–5 h: sky darker,
 * the garden lights mostly off, the rooms still glowing), blue dawn (5–9 h) and a pale blue daytime.
 * Pure data, so it can be tested and kept apart from three.js.
 */
export type MoodName = 'evening' | 'night' | 'dawn' | 'day';
export interface Mood {
  name: MoodName;
  /** sky gradient top → horizon */
  sky: [string, string, string, string];
  clouds: string;
  background: string; fog: string;
  hemi: number; ambient: number;
  /** moon at night, a low sun by day */
  key: { color: string; intensity: number };
  /** garden uplights, path lights, light on the stone and driveway (1 = evening) */
  outdoor: number;
}

export function moodName(hour: number): MoodName {
  if (hour >= 17 && hour < 22) return 'evening';
  if (hour >= 22 || hour < 5) return 'night';
  if (hour < 9) return 'dawn';
  return 'day';
}

const MOODS: Record<MoodName, Omit<Mood, 'name'>> = {
  evening: { sky: ['#060b1d', '#13204a', '#3a4777', '#6b6c8f'], clouds: '#9aa6d6', background: '#0a1024', fog: '#141c3a', hemi: 1.1, ambient: 0.3, key: { color: '#9fb3e6', intensity: 0.25 }, outdoor: 1 },
  night: { sky: ['#02040b', '#070d24', '#141c3d', '#262a48'], clouds: '#5a6490', background: '#04060f', fog: '#0a0f24', hemi: 0.7, ambient: 0.18, key: { color: '#8fa6e8', intensity: 0.32 }, outdoor: 0.4 },
  dawn: { sky: ['#141d44', '#33427c', '#9a7f9c', '#f0a982'], clouds: '#e7b9b0', background: '#1a2348', fog: '#4a4a72', hemi: 1.45, ambient: 0.42, key: { color: '#ffc9a0', intensity: 0.45 }, outdoor: 0.45 },
  day: { sky: ['#22427f', '#4a6fb0', '#8fb0dc', '#c8d6ea'], clouds: '#ffffff', background: '#27406f', fog: '#6d86b4', hemi: 1.9, ambient: 0.6, key: { color: '#fff1d6', intensity: 0.7 }, outdoor: 0.22 },
};

export const houseMood = (hour = new Date().getHours()): Mood => {
  const name = moodName(hour);
  return { name, ...MOODS[name] };
};

/** Winter look (snow on the house, cosier windows) in December and January, by the device's local date. */
export const winter = (date = new Date()): boolean => {
  const m = date.getMonth();
  return m === 11 || m === 0;
};

/** `?month=12` (1–12) stands in for today's month, so the winter look can be checked any time of year. */
export function seasonDate(month: string | null, now = new Date()): Date {
  const m = Number(month);
  if (!month || !Number.isInteger(m) || m < 1 || m > 12) return now;
  return new Date(now.getFullYear(), m - 1, 15, now.getHours());
}

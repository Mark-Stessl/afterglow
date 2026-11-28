/**
 * Covers: movies are plain posters; the others look like the physical thing (season box, anime BD
 * with obi, console cases per platform, manga volume). The cover image fills its case. Cases share one height, so a row lines up.
 */
import { useEffect, useState } from 'react';
import { familyOf } from '../data/constants';
import type { Item } from '../data/types';
import { cn } from '../ui/kit';

type Kind = 'poster' | 'box' | 'obi' | 'ps5' | 'ps4' | 'switch' | 'switch2' | 'xbox' | 'console' | 'pc' | 'case' | 'manga';

/** Width of each case as a share of the slot, so all cases end up the same height. */
const WIDTH: Record<Kind, number> = { poster: 1, obi: 1, box: 1, ps5: 1, ps4: 1, xbox: 1, console: 1, case: 1, pc: 0.91, switch: 0.8, switch2: 0.8, manga: 0.84 };
/** Width / height of the case. */
const RATIO: Record<Kind, number> = { poster: 2 / 3, obi: 0.79, box: 0.79, ps5: 0.79, ps4: 0.79, xbox: 0.79, console: 0.79, case: 0.79, pc: 0.72, switch: 0.632, switch2: 0.632, manga: 0.665 };

/**
 * Every other console's game case, after the real boxes, all at the standard case size (handhelds too,
 * so a row lines up): case plastic colour, the band with the console name, and its mark.
 */
interface ConsoleStyle { rim: string; band: string; text: string; label: string; mark?: 'ps' | 'cube' | 'n64' | 'three'; side?: boolean; serif?: boolean }
const CONSOLE: Record<string, ConsoleStyle> = {
  'PS3': { rim: '#1c2333', band: '#0b0b0d', text: '#ffffff', label: 'PS3', mark: 'ps' },
  'PS2': { rim: '#141416', band: '#0b0b0d', text: '#ffffff', label: 'PlayStation 2', mark: 'ps' },
  'PS1': { rim: '#1a1a1d', band: '#0c0c0e', text: '#ffffff', label: 'PlayStation', mark: 'ps', side: true },
  'PS Vita': { rim: '#1f6fd0', band: '#0a5fc0', text: '#ffffff', label: 'PS Vita', mark: 'ps' },
  'PSP': { rim: '#16171a', band: '#0b0b0d', text: '#ffffff', label: 'PSP' },
  'Xbox One': { rim: '#0e7a0d', band: '#107c10', text: '#ffffff', label: 'XBOX ONE' },
  'Xbox 360': { rim: '#3c9a1b', band: 'linear-gradient(90deg,#4bb321,#2a8a14)', text: '#ffffff', label: 'XBOX 360' },
  'Xbox': { rim: '#151515', band: 'linear-gradient(90deg,#1d8a1d,#0c5c0c)', text: '#ffffff', label: 'XBOX' },
  'Wii U': { rim: '#159bd6', band: '#0f8ccc', text: '#ffffff', label: 'Wii U' },
  'Wii': { rim: '#eeeef0', band: '#f8f8f9', text: '#8f9096', label: 'Wii' },
  'GameCube': { rim: '#18181b', band: '#121214', text: '#ffffff', label: 'NINTENDO GAMECUBE', mark: 'cube' },
  '3DS': { rim: '#efeff1', band: '#ffffff', text: '#3a3b40', label: 'NINTENDO 3DS', mark: 'three' },
  'DS': { rim: '#e4e5e8', band: 'linear-gradient(90deg,#d8dade,#b9bcc3)', text: '#26272c', label: 'NINTENDO DS' },
  'N64': { rim: '#0d0d0f', band: '#0d0d0f', text: '#ffffff', label: 'NINTENDO 64', mark: 'n64' },
};
export const consoleStyle = (platform?: string) => CONSOLE[platform || ''];

export function kindOf(item: Item): Kind {
  switch (item.type) {
    case 'movie': return 'poster';
    case 'series': return 'box';
    case 'anime': return 'obi';
    case 'manga': return 'manga';
    case 'game': {
      const p = item.platform || '';
      if (p === 'PS5') return 'ps5';
      if (p === 'PS4') return 'ps4';
      if (p === 'Switch 2') return 'switch2';
      if (/Switch/.test(p)) return 'switch';
      if (CONSOLE[p]) return 'console';
      if (familyOf(p) === 'Xbox') return 'xbox';
      if (familyOf(p) === 'Steam') return 'pc';
      return 'case';
    }
  }
}

const hue = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) % 360; };

/** The cover image filling the case (cropped at the edges when its shape differs), or a quiet title card when there is none or it fails. */
function Art({ item, className }: { item: Item; className?: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [item.cover]);
  if (item.cover && !failed) {
    return (
      <div className={cn('absolute inset-0 overflow-hidden bg-black', className)}>
        <img src={item.cover} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover" />
      </div>
    );
  }
  const h = hue(item.title);
  return (
    <div className={cn('absolute inset-0 flex items-end p-[9%]', className)}
      style={{ background: `radial-gradient(120% 80% at 20% 10%, hsl(${h} 45% 34%), hsl(${(h + 40) % 360} 40% 12%) 70%)` }}>
      <span className="line-clamp-4 font-display text-[clamp(10px,0.9em,15px)] font-semibold leading-tight text-white/90">{item.title}</span>
    </div>
  );
}

/** A small "PS" monogram in our own drawing (not the trademark logo), to sit next to the console name. */
export const PsMark = () => (
  <svg viewBox="0 0 20 16" className="h-[46%] w-auto shrink-0" aria-hidden="true">
    <path d="M2 14V2h5.5a3.5 3.5 0 0 1 0 7H5v5Z M5 4.6v1.9h2.3a.95.95 0 0 0 0-1.9Z" fill="currentColor" fillRule="evenodd" />
    <path d="M10.5 12.6c1.2.9 2.8 1.4 4.4 1.4 2.2 0 3.6-1 3.6-2.6 0-1.4-1-2.1-3-2.6l-1-.3c-.8-.2-1.1-.4-1.1-.8s.4-.7 1.1-.7c.9 0 1.8.3 2.6.9l1.2-1.9a6.3 6.3 0 0 0-3.8-1.2c-2.1 0-3.5 1.1-3.5 2.7 0 1.4 1 2.1 2.9 2.6l1 .3c.9.2 1.2.4 1.2.8s-.4.7-1.2.7c-1.1 0-2.2-.4-3.1-1.1Z" fill="currentColor" />
  </svg>
);

/** A small purple cube for the GameCube band. */
const CubeMark = () => (
  <svg viewBox="0 0 20 20" className="h-[60%] w-auto shrink-0" aria-hidden="true">
    <path d="M10 1 18 5.5v9L10 19 2 14.5v-9Z" fill="#6a4fc8" />
    <path d="M10 1 18 5.5 10 10 2 5.5Z" fill="#8d74e8" /><path d="M10 10v9l8-4.5v-9Z" fill="#4a3596" />
    <path d="M10 6.5 14 8.8v4.4L10 15.5 6 13.2V8.8Z" fill="#121214" />
  </svg>
);

/** The "64" with its four colours for the N64 band. */
const N64Mark = () => (
  <span className="font-display text-[1.2em] font-black italic leading-none tracking-[-0.04em]">
    <span style={{ color: '#2f6fd6' }}>N</span><span style={{ color: '#e2262b' }}>6</span><span style={{ color: '#f2b400' }}>4</span>
  </span>
);

/** Console name on the red Switch band: a white pill with the two Joy-Con halves, the name, and "2" for Switch 2. */
const SwitchMark = ({ two }: { two: boolean }) => (
  <span className="flex h-[62%] items-center gap-[0.35em] text-[6cqw] leading-none">
    <span aria-hidden="true" className="flex h-full items-center rounded-[0.35em] border-[0.14em] border-white px-[0.15em]">
      <i className="block h-[70%] w-[0.5em] rounded-l-[0.3em] bg-white" />
      <i className="ml-[0.18em] block h-[70%] w-[0.5em] rounded-r-[0.3em] border-[0.12em] border-white" />
    </span>
    <span className="flex flex-col font-sans font-bold uppercase tracking-[0.04em]">
      <span className="text-[0.62em]">Nintendo</span>
      <span className="text-[0.82em]">Switch</span>
    </span>
    {two && <span className="font-display text-[1.9em] font-bold">2</span>}
  </span>
);

const shine =<div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,transparent_38%,rgba(255,255,255,.10)_47%,transparent_56%)]" />;

function Case({ kind, item }: { kind: Kind; item: Item }) {
  switch (kind) {
    case 'poster':
      return (
        <div className="absolute inset-0 overflow-hidden rounded-[5px] bg-black">
          <Art item={item} />
          {shine}
        </div>
      );
    case 'box': {
      const n = item.seasonList?.filter(s => s.format !== 'MOVIE').length || item.seasons || 1;
      return (
        <div className="absolute inset-0 flex overflow-hidden rounded-[3px]">
          <div className="grid w-[13%] shrink-0 place-items-center bg-[#1c1828] text-[0.5em] font-bold tracking-[0.2em] text-[#cfc6ff] [writing-mode:vertical-rl]">
            {n > 1 ? `S1–${n}` : 'S1'}
          </div>
          <div className="relative flex-1 overflow-hidden"><Art item={item} /></div>
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-[13%] w-[6%] bg-gradient-to-r from-black/45 to-transparent" />
        </div>
      );
    }
    case 'obi':
      return (
        <div className="absolute inset-0 overflow-hidden rounded-[4px]">
          <div className="absolute inset-y-0 left-[15%] right-0 overflow-hidden"><Art item={item} /></div>
          <div className="absolute inset-y-0 left-0 z-10 flex w-[15%] items-center justify-center overflow-hidden bg-[#f4f1ea] py-[6%] text-[0.5em] font-bold tracking-[0.12em] text-[#14121a] [writing-mode:vertical-rl]">
            <span className="line-clamp-1">{item.title}</span>
          </div>
          {shine}
        </div>
      );
    case 'ps5':
    case 'ps4':
    case 'xbox': {
      // blue (green for Xbox) plastic case around the insert, platform band across the top
      const rim = kind === 'xbox' ? '#0e7a0d' : kind === 'ps5' ? '#e4e6ec' : '#1d5fd8';
      const band = kind === 'ps5' ? 'bg-[#f6f6f8] text-[#111]'
        : kind === 'ps4' ? 'bg-[linear-gradient(90deg,#0b3a8c,#0a5fc2_55%,#0a8ee6)] text-white'
        : 'bg-[#107c10] text-white';
      return (
        <div className="absolute inset-0 overflow-hidden rounded-[5px] p-[2.5%]" style={{ background: `linear-gradient(90deg, ${rim}, color-mix(in srgb, ${rim} 70%, white) 50%, ${rim})` }}>
          <div className="relative h-full w-full overflow-hidden rounded-[2px] bg-black">
            <div className={cn('absolute inset-x-0 top-0 z-10 flex h-[12.5%] items-center gap-[4%] pl-[6%]', band)}>
              {kind !== 'xbox' && <PsMark />}
              <span className="font-display text-[8.5cqw] font-semibold leading-none tracking-[0.06em]">{kind === 'ps5' ? 'PS5' : kind === 'ps4' ? 'PS4' : 'XBOX'}</span>
            </div>
            <div className="absolute inset-x-0 bottom-0 top-[12.5%] overflow-hidden"><Art item={item} /></div>
          </div>
          {shine}
        </div>
      );
    }
    case 'console': {
      const st = CONSOLE[item.platform || '']!;
      const label = (
        <span className={cn('flex items-center gap-[0.35em] font-display font-semibold leading-none tracking-[0.05em]', st.label.length > 8 ? 'text-[5.4cqw]' : 'text-[8cqw]')} style={{ color: st.text }}>
          {st.mark === 'ps' && <span className="flex h-[1.1em] items-center"><PsMark /></span>}
          {st.mark === 'cube' && <span className="flex h-[1.4em] items-center"><CubeMark /></span>}
          {st.mark === 'n64' ? <><N64Mark /><span className="text-[0.7em]">NINTENDO</span></>
            : st.mark === 'three' ? <span>NINTENDO <span className="text-[1.25em] font-bold" style={{ color: '#d0122c' }}>3</span>DS</span>
            : st.label}
        </span>
      );
      return (
        <div className="absolute inset-0 overflow-hidden rounded-[5px] p-[2.5%]" style={{ background: `linear-gradient(90deg, ${st.rim}, color-mix(in srgb, ${st.rim} 72%, white) 50%, ${st.rim})` }}>
          <div className="relative h-full w-full overflow-hidden rounded-[2px] bg-black">
            {st.side ? (
              // PS1: the black spine strip down the left with the name printed along it
              <>
                <div className="absolute inset-y-0 left-0 z-10 flex w-[13%] items-center justify-center" style={{ background: st.band }}>
                  <span className="whitespace-nowrap font-display text-[5cqw] font-semibold tracking-[0.12em] [writing-mode:vertical-rl] rotate-180" style={{ color: st.text }}>{st.label}</span>
                </div>
                <div className="absolute inset-y-0 left-[13%] right-0 overflow-hidden"><Art item={item} /></div>
              </>
            ) : (
              <>
                <div className="absolute inset-x-0 top-0 z-10 flex h-[12.5%] items-center pl-[6%]" style={{ background: st.band }}>{label}</div>
                <div className="absolute inset-x-0 bottom-0 top-[12.5%] overflow-hidden"><Art item={item} /></div>
              </>
            )}
          </div>
          {shine}
        </div>
      );
    }
    case 'switch':
    case 'switch2':
      // red case, red band with the console name, the art filling the rest
      return (
        <div className="absolute inset-0 overflow-hidden rounded-[6px] bg-[#e4000f] p-[2.5%] shadow-[inset_0_0_0_1px_rgba(255,255,255,.15)]">
          <div className="relative h-full w-full overflow-hidden rounded-[3px]">
            <div className="absolute inset-x-0 top-0 z-10 flex h-[12%] items-center bg-[#e4000f] text-white" style={{ justifyContent: kind === 'switch2' ? 'center' : 'flex-start', paddingLeft: kind === 'switch2' ? 0 : '5%' }}>
              <SwitchMark two={kind === 'switch2'} />
            </div>
            <div className="absolute inset-x-0 bottom-0 top-[12%] overflow-hidden"><Art item={item} /></div>
          </div>
          {shine}
        </div>
      );
    case 'pc':
      // black PC DVD case: a slim black rim, the art to the edges, the white "PC DVD" tab in the top-left corner
      return (
        <div className="absolute inset-0 overflow-hidden rounded-[4px] bg-[linear-gradient(90deg,#0c0c0e,#2a2b30_50%,#0c0c0e)] p-[2%]">
          <div className="relative h-full w-full overflow-hidden rounded-[2px] bg-black">
            <Art item={item} />
            <div className="absolute left-0 top-0 z-10 flex flex-col items-center rounded-br-[4px] bg-[#f4f4f2] px-[3%] pb-[1.5%] pt-[1%] leading-none text-[#111] shadow-[1px_1px_3px_rgba(0,0,0,.35)]">
              <span className="font-display text-[7cqw] font-black tracking-[-0.02em]">PC</span>
              <span className="mt-[0.15em] border-t border-[#111] pt-[0.1em] text-[3.4cqw] font-bold tracking-[0.06em]">DVD</span>
            </div>
          </div>
          {shine}
        </div>
      );
    case 'manga':
      return (
        <div className="absolute inset-0 rounded-[1px_4px_4px_1px] bg-[#efe9dc]">
          <div className="absolute inset-y-0 left-0 right-[6%] overflow-hidden rounded-[1px_2px_2px_1px]"><Art item={item} /></div>
          <div aria-hidden="true" className="absolute inset-y-[2%] right-0 w-[6%] rounded-r-[3px] bg-[repeating-linear-gradient(90deg,#efe9dc_0_1px,#cfc6b2_1px_2px)]" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-[5%] bg-gradient-to-r from-black/35 to-transparent" />
        </div>
      );
    default:
      return (
        <div className="absolute inset-0 overflow-hidden rounded-[4px] bg-[#222]">
          <Art item={item} />
          {shine}
        </div>
      );
  }
}

/**
 * Fills the width of its parent. Movie posters fill a 2:3 slot; the other slots have the height
 * of a standard case, and narrower cases (Switch, manga) are centred so the tops line up.
 */
export function Cover({ item, className }: { item: Item; className?: string }) {
  const kind = kindOf(item);
  const w = WIDTH[kind];
  return (
    <div className={cn('relative w-full', className)} style={{ aspectRatio: String(kind === 'poster' ? RATIO.poster : RATIO.ps5) }}>
      <div
        className={cn('cover-case absolute bottom-0 left-1/2 -translate-x-1/2 drop-shadow-[0_10px_14px_rgba(0,0,0,.55)] [container-type:inline-size]', item.status === 'dropped' && 'opacity-60 grayscale')}
        style={{ width: `${w * 100}%`, aspectRatio: String(RATIO[kind]), fontSize: 'clamp(9px, 1em, 16px)' }}
      >
        <Case kind={kind} item={item} />
      </div>
    </div>
  );
}

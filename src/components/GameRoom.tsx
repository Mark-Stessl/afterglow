/**
 * The game room in plain DOM, CSS and SVG (no WebGL), like the cinema screen.
 * - ConsoleBoard: a wall TV ("Now playing") over a white TV board with stylised consoles.
 *   Each console is a button that filters the library; the controller is "All games".
 * - GameStage: the "open a game" moment on a game's page. PlayStation and other discs slide
 *   out of the console and the case floats up; a Switch cartridge pops out and the screen
 *   lights up; on PC the monitor wakes and the big-box stands on the desk.
 * Consoles are drawn by us, no logos.
 */
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { queueWide } from '../data/wide';
import { familyOf } from '../data/constants';
import type { Item } from '../data/types';
import { href } from '../router';
import { cn, useRandomPick } from '../ui/kit';
import { Cover, PsMark, kindOf } from './Cover';
import { ConsoleArt, HANDHELDS, SLOT_Y } from './Consoles';

export type ConsoleKey = 'all' | 'ps5' | 'ps4' | 'switch' | 'pc' | 'xbox' | 'other';
/** The board shows the main consoles only: older PlayStation games stand with the PS5, every Switch game with the Switch 2. Other platforms are under All. */
export const CONSOLE_KEYS: ConsoleKey[] = ['all', 'ps5', 'switch', 'pc', 'xbox'];
const LABEL: Record<ConsoleKey, string> = { all: 'All games', ps5: 'PlayStation', ps4: 'PS4', switch: 'Nintendo', pc: 'PC', xbox: 'Xbox', other: 'Other' };

/** Which console on the board a game belongs to. */
export function consoleOf(item: Item): Exclude<ConsoleKey, 'all'> {
  const k = kindOf(item);
  if (k === 'ps4') return 'ps5';
  if (k === 'ps5' || k === 'switch' || k === 'switch2' || k === 'pc' || k === 'xbox') return k === 'switch2' ? 'switch' : k;
  const fam = familyOf(item.platform);
  return fam === 'Nintendo' ? 'switch' : fam === 'PlayStation' ? 'ps5' : fam === 'Xbox' ? 'xbox' : 'other';
}

const LED = 'var(--color-room-games)';
const OFF = '#34344a';
const hue = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) % 360; };

/** The cover filling a box, or a coloured title card. */
function Art({ item, className, bare }: { item: Item; className?: string; bare?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (item.cover && !failed) {
    return <img src={item.cover} alt="" draggable={false} onError={() => setFailed(true)} className={cn('absolute inset-0 h-full w-full object-cover', className)} />;
  }
  const h = hue(item.title);
  return (
    <div className={cn('absolute inset-0 grid place-items-center px-[8%] text-center', className)}
      style={{ background: `radial-gradient(100% 120% at 30% 20%, hsl(${h} 50% 32%), hsl(${(h + 40) % 360} 45% 10%) 75%)` }}>
      {!bare && <span className="font-display text-[clamp(11px,3cqw,30px)] font-semibold leading-tight text-white/90 text-balance">{item.title}</span>}
    </div>
  );
}

/* ---------- consoles (front view, standing on the board) ---------- */

function Ps5({ on }: { on: boolean }) {
  const c = on ? 'currentColor' : OFF;
  return (
    <svg viewBox="0 0 64 140" className="h-full w-auto" aria-hidden="true">
      <path d="M24 6 C12 10 6 40 8 132 L24 132 Z" fill="#f3f3f7" />
      <path d="M40 6 C52 10 58 40 56 132 L40 132 Z" fill="#e2e2ea" />
      <rect x="24" y="8" width="16" height="124" rx="2" fill="#15151a" />
      <rect x="23.4" y="10" width="1.4" height="118" fill={c} />
      <rect x="39.2" y="10" width="1.4" height="118" fill={c} />
      <rect x="14" y="132" width="36" height="5" rx="2" fill="#1b1b21" />
    </svg>
  );
}

function Ps4({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 130 40" className="h-full w-auto" aria-hidden="true">
      <path d="M8 6 H122 L117 19 H13 Z" fill="#202027" />
      <path d="M13 20.5 H117 L122 34 H8 Z" fill="#17171c" />
      <rect x="13" y="19" width="104" height="1.5" fill="#050507" />
      <rect x="56" y="6" width="18" height="1.8" fill={on ? 'currentColor' : OFF} />
      <rect x="14" y="34" width="102" height="3" fill="#0d0d10" />
    </svg>
  );
}

function SwitchDock({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 120 84" className="h-full w-auto" aria-hidden="true">
      <rect x="10" y="6" width="14" height="52" rx="7" fill="#12a7da" />
      <rect x="96" y="6" width="14" height="52" rx="7" fill="#ff4b55" />
      <rect x="22" y="6" width="76" height="52" rx="2" fill="#18181d" />
      <rect x="27" y="11" width="66" height="40" rx="1" fill={on ? '#26357a' : '#0b0b0f'} />
      {on && <rect x="27" y="11" width="66" height="40" rx="1" fill="currentColor" opacity="0.35" />}
      <path d="M16 34 H104 L108 82 H12 Z" fill="#24242b" />
      <rect x="54" y="72" width="12" height="2" rx="1" fill={on ? 'currentColor' : OFF} />
    </svg>
  );
}

function PcTower({ on }: { on: boolean }) {
  const c = on ? 'currentColor' : OFF;
  return (
    <svg viewBox="0 0 70 120" className="h-full w-auto" aria-hidden="true">
      <rect x="6" y="4" width="58" height="112" rx="3" fill="#121318" />
      <rect x="10" y="8" width="32" height="104" rx="2" fill="#0b0c10" stroke="#2a2c36" />
      {[30, 60, 90].map(y => (
        <g key={y}>
          <circle cx="26" cy={y} r="11" fill="none" stroke={c} strokeWidth="2" />
          <circle cx="26" cy={y} r="3" fill="#1d1e25" />
        </g>
      ))}
      <rect x="47" y="10" width="13" height="100" rx="1" fill="#1a1b21" />
      <circle cx="53.5" cy="18" r="1.8" fill={c} />
    </svg>
  );
}

function XboxTower({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 60 120" className="h-full w-auto" aria-hidden="true">
      <rect x="6" y="6" width="48" height="110" rx="3" fill="#17181b" />
      <ellipse cx="30" cy="8" rx="20" ry="3.5" fill="#0c0c0e" />
      <ellipse cx="30" cy="8" rx="15" ry="2.4" fill={on ? 'currentColor' : OFF} opacity={on ? 0.8 : 1} />
      <circle cx="14" cy="22" r="1.8" fill={on ? '#ffffff' : OFF} />
    </svg>
  );
}

function OtherBox({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 90 50" className="h-full w-auto" aria-hidden="true">
      <rect x="6" y="10" width="78" height="34" rx="4" fill="#1d1d24" />
      <rect x="14" y="27" width="40" height="2" fill="#0a0a0d" />
      <circle cx="72" cy="28" r="2.4" fill={on ? 'currentColor' : OFF} />
    </svg>
  );
}

function Controller({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 100 56" className="h-full w-auto" aria-hidden="true">
      <path d="M24 10 H76 C90 10 97 26 98 40 C99 51 90 55 83 48 L73 39 H27 L17 48 C10 55 1 51 2 40 C3 26 10 10 24 10 Z" fill="#ececf3" />
      <rect x="38" y="14" width="24" height="12" rx="2" fill="#d6d6e0" />
      <rect x="38" y="14" width="24" height="1.6" fill={on ? 'currentColor' : OFF} />
      <path d="M20 22 h4 v-4 h4 v4 h4 v4 h-4 v4 h-4 v-4 h-4 Z" fill="#2b2b33" />
      {[[76, 18], [82, 24], [70, 24], [76, 30]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.6" fill="#2b2b33" />)}
      <circle cx="38" cy="33" r="4.5" fill="#1f1f26" />
      <circle cx="62" cy="33" r="4.5" fill="#1f1f26" />
    </svg>
  );
}

/** Height of each console on the board, relative to the PS5. */
const MODEL: Record<ConsoleKey, { el: (on: boolean) => ReactNode; h: string }> = {
  all: { el: on => <Controller on={on} />, h: 'h-[24px] sm:h-[34px] md:h-[40px]' },
  ps5: { el: on => <Ps5 on={on} />, h: 'h-[92px] sm:h-[118px] md:h-[136px]' },
  ps4: { el: on => <Ps4 on={on} />, h: 'h-[20px] sm:h-[38px] md:h-[44px]' },
  switch: { el: on => <SwitchDock on={on} />, h: 'h-[42px] sm:h-[72px] md:h-[84px]' },
  pc: { el: on => <PcTower on={on} />, h: 'h-[82px] sm:h-[104px] md:h-[120px]' },
  xbox: { el: on => <XboxTower on={on} />, h: 'h-[80px] sm:h-[100px] md:h-[116px]' },
  other: { el: on => <OtherBox on={on} />, h: 'h-[22px] sm:h-[38px] md:h-[44px]' },
};

/** A random game of yours plays on the wall TV, changing slowly while you look. */
function WallTv({ items }: { items: Item[] }) {
  const pick = useRandomPick(items);
  const screen = (
    <div className="relative aspect-video overflow-hidden rounded-[3px] bg-[#06060a] shadow-[0_0_0_4px_#0c0c10,0_0_40px_-4px_var(--color-room-games)] [container-type:inline-size]">
      {pick ? (
        <div key={pick.id} className="fade-swap absolute inset-0">
          <Art item={pick} className="scale-110 blur-xl saturate-150 opacity-70" />
          <div className="absolute inset-y-[8%] left-[6%] aspect-[3/4] overflow-hidden rounded-[2px] shadow-[0_6px_20px_rgba(0,0,0,.6)]"><Art item={pick} /></div>
          <div className="absolute inset-y-0 left-[44%] right-[5%] flex flex-col justify-center">
            <span className="text-[clamp(8px,3.6cqw,12px)] tracking-[0.2em] text-white/70 uppercase">Now playing</span>
            <span className="mt-1 line-clamp-2 font-display text-[clamp(12px,6.4cqw,24px)] font-semibold leading-tight text-white">{pick.title}</span>
            {pick.platform && <span className="mt-1 text-[clamp(9px,3.6cqw,13px)] text-white/70">{pick.platform}</span>}
          </div>
        </div>
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(80%_90%_at_30%_30%,#2a2f7a,#0b0b1c)]">
          <div className="absolute inset-x-[8%] bottom-[16%] flex gap-[3%]">
            {['#e8526e', '#e8c45a', '#5ad0e0', '#7fd67a', '#b98af0', '#f08a3c'].map(c => <i key={c} className="block aspect-square flex-1 rounded-[2px]" style={{ background: c, opacity: 0.8 }} />)}
          </div>
        </div>
      )}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(0,0,0,.18)_0_1px,transparent_1px_3px)] opacity-40" />
    </div>
  );
  return pick
    ? <a href={href('item', pick.id)} aria-label={`Now playing: ${pick.title}`} className="block rounded-[4px] no-underline">{screen}</a>
    : screen;
}

export function ConsoleBoard({ items, value, onPick }: { items: Item[]; value: ConsoleKey; onPick: (k: ConsoleKey) => void }) {
  const count = (k: ConsoleKey) => (k === 'all' ? items.length : items.filter(i => consoleOf(i) === k).length);
  const keys = CONSOLE_KEYS;

  return (
    <div className="groom relative isolate mt-6 overflow-hidden rounded-xl border border-line bg-[radial-gradient(70%_80%_at_50%_30%,#2a2960,#13132c_70%,#0c0c1a)] px-3 pt-6 sm:px-6 sm:pt-8">
      {/* LED cove along the ceiling */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-[linear-gradient(90deg,#5B8CFF,#9c7dff_60%,#ff7ad9)] shadow-[0_0_24px_4px_rgba(120,120,255,.45)]" />
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-24 bg-[linear-gradient(180deg,rgba(120,130,255,.16),transparent)]" />

      <div className="relative mx-auto w-[78%] max-w-[420px] sm:w-[52%]">
        <WallTv items={items} />
      </div>

      {/* consoles standing on a dark glass shelf with a neon edge; each label is lit on the shelf's front */}
      <div className="relative -mx-3 mt-6 sm:-mx-6 sm:mt-8">
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-11 bg-[linear-gradient(180deg,#1a2160,#0c1033)] shadow-[inset_0_1px_0_#8fa8ff66,inset_0_2px_0_#5b8cff,0_-1px_14px_#5b8cff55]" />
        <div role="group" aria-label="Consoles" className="relative flex items-end justify-center-safe gap-1 overflow-x-auto px-2 [scrollbar-width:none] sm:gap-7 sm:px-6">
          {keys.map(k => {
            const on = value === k;
            const n = count(k);
            return (
              <button key={k} type="button" aria-pressed={on} onClick={() => onPick(on && k !== 'all' ? 'all' : k)}
                className={cn('group flex shrink-0 cursor-pointer flex-col items-center rounded-lg px-1 transition-opacity sm:px-1.5 duration-300', !on && n === 0 && 'opacity-60')}
                style={{ color: LED }}>
                <span className={cn('flex items-end transition-[transform,filter] duration-300 group-hover:-translate-y-0.5', MODEL[k].h)}
                  style={{ filter: on ? 'drop-shadow(0 0 10px rgba(91,140,255,.6))' : undefined }}>{MODEL[k].el(on)}</span>
                <span className={cn('flex h-11 flex-col items-center justify-center leading-tight', on ? 'text-white [text-shadow:0_0_8px_#5b8cff]' : 'text-[#9aa6e0]')}>
                  <span className="text-[11px] font-semibold whitespace-nowrap sm:text-xs">{k === 'all' ? <><span className="sm:hidden">All</span><span className="max-sm:hidden">All games</span></> : LABEL[k]}</span>
                  <span className="text-[10px] tabular-nums opacity-75 sm:text-[11px]">{n}<span className="sr-only"> {n === 1 ? 'game' : 'games'}</span></span>
                  <i aria-hidden="true" className="mt-0.5 block h-[3px] w-6 rounded-full transition-[background,box-shadow] duration-300"
                    style={on ? { background: 'linear-gradient(90deg,#5B8CFF,#ff4fa3)', boxShadow: '0 0 10px 1px rgba(255,79,163,.7)' } : { background: 'transparent' }} />
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div aria-hidden="true" className="-mx-3 h-[3px] bg-[linear-gradient(90deg,#5B8CFF,#a04dff,#ff4fa3)] opacity-90 shadow-[0_6px_20px_2px_rgba(160,77,255,.5)] sm:-mx-6" />
      {/* the glowing grid floor of the room, running under the board */}
      <div aria-hidden="true" className="relative -mx-3 h-10 overflow-hidden bg-[#07081a] sm:-mx-6 sm:h-12">
        <div className="absolute -inset-x-1/4 bottom-0 top-[-60%] origin-bottom [transform:perspective(220px)_rotateX(55deg)] bg-[repeating-linear-gradient(90deg,#5b8cff40_0_1px,transparent_1px_40px),repeating-linear-gradient(0deg,#ff4fa333_0_1px,transparent_1px_14px)]" />
      </div>
    </div>
  );
}

/* ---------- the "open a game" moment ---------- */

function DiscConsole({ kind }: { kind: string }) {
  if (kind === 'ps5') {
    return (
      <svg viewBox="0 0 200 56" className="h-auto w-full" aria-hidden="true">
        <path d="M4 18 C24 4 120 0 196 6 V18 Z" fill="#f3f3f7" />
        <path d="M4 38 C24 52 120 56 196 50 V38 Z" fill="#dcdce6" />
        <rect x="4" y="18" width="192" height="20" fill="#15151a" />
        <rect x="4" y="17.2" width="192" height="1.4" className="g-led" />
        <rect x="4" y="37.4" width="192" height="1.4" className="g-led" />
      </svg>
    );
  }
  if (kind === 'xbox') {
    return (
      <svg viewBox="0 0 200 56" className="h-auto w-full" aria-hidden="true">
        <rect x="4" y="4" width="192" height="48" rx="3" fill="#18191c" />
        <rect x="4" y="4" width="192" height="1.6" fill="#2a2b30" />
        <circle cx="180" cy="20" r="2.4" className="g-led" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 200 56" className="h-auto w-full" aria-hidden="true">
      <path d="M8 4 H192 L186 27 H14 Z" fill="#202027" />
      <path d="M14 29 H186 L192 52 H8 Z" fill="#17171c" />
      <rect x="14" y="27" width="172" height="2" fill="#050507" />
      <rect x="88" y="4" width="24" height="2" className="g-led" />
    </svg>
  );
}

/**
 * The band each console prints across the bottom of its discs, after the real ones: PS3 black with the
 * PS logo and the wide "PS3", PS4 blue, PS5 white, PS2 and PS1 black, Xbox green / white / black, the
 * Wiis white, the GameCube's mini disc white with a purple name.
 */
interface Band { bg: string; ink: string; name: string; sub?: string; ps?: boolean; wide?: boolean; arc?: boolean; mark?: string }
function bandOf(platform = ''): Band {
  switch (platform) {
    case 'PS5': return { bg: '#f5f5f3', ink: '#111', name: 'PS5', ps: true, wide: true };
    case 'PS4': return { bg: '#0b3a9e', ink: '#fff', name: 'PS4', ps: true, wide: true };
    case 'PS3': return { bg: '#141416', ink: '#fff', name: 'PS3', sub: 'PlayStation 3', ps: true, wide: true, arc: true };
    case 'PS2': return { bg: '#101014', ink: '#fff', name: 'PlayStation 2', ps: true };
    case 'PS1': return { bg: '#101014', ink: '#fff', name: 'PlayStation', ps: true };
    case 'Xbox Series': return { bg: '#0e0e10', ink: '#fff', name: 'XBOX SERIES X', mark: '#107c10' };
    case 'Xbox One': return { bg: '#107c10', ink: '#fff', name: 'XBOX ONE', mark: '#fff' };
    case 'Xbox 360': return { bg: '#f2f3f1', ink: '#5b5f5a', name: 'XBOX 360', mark: '#5cb82a' };
    case 'Xbox': return { bg: '#0e0e10', ink: '#7bd23a', name: 'XBOX', mark: '#7bd23a' };
    case 'Wii': return { bg: '#f7f8fa', ink: '#8b9096', name: 'Wii' };
    case 'Wii U': return { bg: '#f7f8fa', ink: '#009ac7', name: 'Wii U' };
    case 'GameCube': return { bg: '#f4f4f6', ink: '#5a3fb8', name: 'NINTENDO GAMECUBE' };
    case 'Steam': return { bg: '#e9eaec', ink: '#222', name: 'PC DVD-ROM' };
    default: return { bg: '#f4f4f2', ink: '#111', name: platform || 'GAME' };
  }
}
/** The round Xbox sphere with its X, in the band's colour. */
const XboxBall = ({ c, x = '#fff' }: { c: string; x?: string }) => (
  <svg viewBox="0 0 20 20" className="h-[1.2em] w-auto shrink-0" aria-hidden="true">
    <circle cx="10" cy="10" r="9" fill={c} />
    <path d="M5 4.5c2.6 1 4 3 5 4.6 1-1.6 2.4-3.6 5-4.6-1.8 2.2-3.6 4.6-4 6.3 1.4 1.4 3 3.4 3.6 5.2-1.6-1.6-3.4-3-4.6-3.6-1.2.6-3 2-4.6 3.6.6-1.8 2.2-3.8 3.6-5.2-.4-1.7-2.2-4.1-4-6.3Z" fill={x} opacity=".9" />
  </svg>
);

/**
 * A game disc like the real ones: the artwork printed over almost the whole face, a white band across the
 * bottom with the console's name, a clear plastic hub with a silver ring around the hole, a thin silver rim
 * catching a little rainbow, and a gloss sweep.
 */
function Disc({ item }: { item: Item }) {
  const b = bandOf(item.platform);
  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-full bg-[conic-gradient(from_30deg,#cfd3dc,#eef0f4,#b9c0cc,#e7d9f2,#cfe4f0,#cfd3dc)] shadow-[0_4px_14px_rgba(0,0,0,.5)] [container-type:inline-size]">
      {/* printed label: art to just inside the rim, the white band below */}
      <div className="absolute inset-[1.8%] overflow-hidden rounded-full bg-black">
        <Art item={item} bare className="scale-[1.08]" />
        <div className={cn('absolute inset-x-0 bottom-0 flex flex-col items-center font-display font-bold leading-none shadow-[0_-1px_0_rgba(0,0,0,.25)]', b.arc ? 'h-[27%] pt-[5%]' : 'h-[23%] pt-[3%]')}
          style={{ background: b.bg, color: b.ink, borderRadius: b.arc ? '50% 50% 0 0 / 22% 22% 0 0' : undefined }}>
          <span className={cn('flex items-center gap-[0.35em]', b.name.length > 9 ? 'text-[6cqw]' : 'text-[9cqw]')}>
            {b.ps && <span className="flex h-[1.5em] items-center"><PsMark /></span>}
            {b.mark && <XboxBall c={b.mark} x={b.mark === '#fff' ? b.bg : '#fff'} />}
            <span className={cn(b.wide && 'scale-x-[1.25] tracking-[0.12em] [font-weight:500]')}>{b.name}</span>
          </span>
          {b.sub && <span className="mt-[2%] text-[3.4cqw] font-medium opacity-90">{b.sub}</span>}
          {/* the fine print real discs carry under the logo */}
          <span aria-hidden="true" className="mt-[3%] block h-[0.9cqw] w-[48%] rounded-full opacity-35" style={{ background: b.ink }} />
          <span aria-hidden="true" className="mt-[1.5%] block h-[0.9cqw] w-[36%] rounded-full opacity-25" style={{ background: b.ink }} />
        </div>
      </div>
      {/* clear hub: you see the stage through it, with moulded rings and the silver stacking ring */}
      <div className="absolute inset-[34%] rounded-full bg-[radial-gradient(circle,rgba(16,16,34,.9)_0_30%,rgba(236,238,244,.85)_31%_36%,rgba(200,206,218,.45)_37%_60%,rgba(244,246,250,.9)_61%_64%,rgba(214,218,228,.5)_65%_97%,rgba(255,255,255,.8)_98%_100%)] shadow-[0_0_0_1px_rgba(0,0,0,.25)] backdrop-blur-[1px]" />
      {/* the hole */}
      <div className="absolute inset-[45%] rounded-full bg-[#0b0b18] shadow-[inset_0_1px_2px_rgba(0,0,0,.8),0_0_0_1px_rgba(255,255,255,.25)]" />
      {/* gloss sweep across the face */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full bg-[linear-gradient(125deg,transparent_30%,rgba(255,255,255,.28)_44%,transparent_56%)]" />
    </div>
  );
}

/** An N64 cartridge: grey shell with ridges on the shoulders and the game's art on the label. */
function N64Cart({ item }: { item: Item }) {
  return (
    <div className="relative w-full rounded-t-[10%] bg-[linear-gradient(180deg,#8a8c93,#5f6168)] p-[7%] pb-0 shadow-[inset_0_2px_0_rgba(255,255,255,.35)]" style={{ aspectRatio: '1.3' }}>
      <div className="absolute inset-x-[4%] top-[6%] h-[10%] bg-[repeating-linear-gradient(90deg,#6c6e75_0_3%,#9a9ca3_3%_6%)] opacity-70" />
      <div className="relative mt-[16%] h-[62%] overflow-hidden rounded-[3%] shadow-[0_0_0_1px_rgba(0,0,0,.4)]"><Art item={item} /></div>
    </div>
  );
}

const DPAD = '[clip-path:polygon(33%_0,67%_0,67%_33%,100%_33%,100%_67%,67%_67%,67%_100%,33%_100%,33%_67%,0_67%,0_33%,33%_33%)]';

/**
 * Handhelds after the real ones: Nintendo 3DS and DS (open clamshell, the game on the top screen), PSP and
 * PS Vita (wide black body, the game on the screen between the controls). The screen wakes like the TV's.
 */
function Handheld({ item }: { item: Item }) {
  const p = item.platform;
  const screen = <div className="g-screen absolute inset-0"><ScreenArt item={item} /></div>;
  if (p === '3DS' || p === 'DS') {
    const ds3 = p === '3DS';
    const shell = ds3 ? 'bg-[linear-gradient(180deg,#2b2d39,#16171e)]' : 'bg-[linear-gradient(180deg,#e9eaee,#c9cbd2)]';
    const key = ds3 ? 'bg-[#41434e]' : 'bg-[#9a9ca4]';
    return (
      <div className="relative mx-auto w-full">
        {/* top half: the wide 3D screen (DS: narrower 4:3) */}
        <div className={cn('relative rounded-t-[8%_12%] rounded-b-[2%] p-[5%] shadow-[0_6px_18px_rgba(0,0,0,.5),inset_0_1px_0_rgba(255,255,255,.25)]', shell)} style={{ aspectRatio: '1.45' }}>
          <div className="relative mx-auto h-full overflow-hidden rounded-[3%] bg-[#0d0e13] p-[2.5%]" style={{ width: ds3 ? '100%' : '80%' }}>
            <div className="relative h-full overflow-hidden rounded-[2%] bg-black">{screen}</div>
          </div>
          {ds3 && <span className="absolute left-1/2 top-[1.5%] h-[3%] -translate-x-1/2 rounded-full bg-[#3a3c48]" style={{ aspectRatio: '1' }} />}
        </div>
        {/* hinge */}
        <div className={cn('mx-auto h-[6px] w-[94%]', shell)} />
        {/* bottom half: touch screen, circle pad and d-pad, ABXY, power light */}
        <div className={cn('relative rounded-b-[8%_12%] rounded-t-[2%] shadow-[0_6px_18px_rgba(0,0,0,.5)]', shell)} style={{ aspectRatio: '1.6' }}>
          <div className="absolute left-1/2 top-[9%] h-[66%] w-[50%] -translate-x-1/2 overflow-hidden rounded-[3%] bg-[#07080b] p-[1.5%]">
            <div className="g-screen h-full rounded-[2%] bg-[radial-gradient(80%_80%_at_50%_40%,#2a2f6e,#0a0b16)]" />
          </div>
          {ds3 && <span className={cn('absolute left-[8%] top-[14%] h-[20%] rounded-full shadow-[inset_0_-2px_3px_rgba(0,0,0,.5)]', key)} style={{ aspectRatio: '1' }} />}
          <span className={cn('absolute left-[9%] h-[18%]', ds3 ? 'top-[48%]' : 'top-[22%]', key, DPAD)} style={{ aspectRatio: '1' }} />
          {[[83, 18], [89, 28], [77, 28], [83, 38]].map(([x, y]) => <span key={x * 100 + y} className={cn('absolute h-[9%] rounded-full', key)} style={{ left: x + '%', top: y + '%', aspectRatio: '1' }} />)}
          <span className="absolute bottom-[12%] right-[12%] h-[3.5%] rounded-full bg-[#4bd3ff] shadow-[0_0_6px_#4bd3ff]" style={{ aspectRatio: '1' }} />
        </div>
      </div>
    );
  }
  // PSP and PS Vita: one wide black body, screen in the middle
  const vita = p === 'PS Vita';
  const stick = 'absolute top-[60%] h-[16%] rounded-full bg-[#2a2b31] shadow-[inset_0_-2px_3px_rgba(0,0,0,.6)]';
  return (
    <div className="relative mx-auto w-full rounded-[22%/50%] bg-[linear-gradient(180deg,#30323a,#0c0c10_60%,#1a1b20)] shadow-[0_8px_20px_rgba(0,0,0,.6),inset_0_1px_0_rgba(255,255,255,.2)]" style={{ aspectRatio: vita ? '2.4' : '2.3' }}>
      <div className="absolute inset-y-[12%] left-1/2 w-[54%] -translate-x-1/2 overflow-hidden rounded-[2%] bg-black shadow-[0_0_0_2px_#050506]">{screen}</div>
      {/* d-pad and stick(s) on the left, face buttons on the right */}
      <span className={cn('absolute left-[7%] top-[22%] h-[26%] bg-[#191a1f]', DPAD)} style={{ aspectRatio: '1' }} />
      <span className={cn(stick, 'left-[8.5%]')} style={{ aspectRatio: '1' }} />
      {vita && <span className={cn(stick, 'right-[8.5%]')} style={{ aspectRatio: '1' }} />}
      {([[84, 18, '#3ec7b1'], [89.5, 31, '#e0525f'], [78.5, 31, '#d9a3e0'], [84, 44, '#6b9cf0']] as const).map(([x, y, c]) => (
        <span key={c} className="absolute h-[11%] rounded-full bg-[#15161a] shadow-[inset_0_0_0_1px_rgba(255,255,255,.1)]" style={{ left: x + '%', top: y + '%', aspectRatio: '1' }}>
          <span className="absolute inset-[28%] rounded-full opacity-80" style={{ border: '1px solid ' + c }} />
        </span>
      ))}
      {!vita && <span className="absolute bottom-[8%] left-1/2 h-[5%] w-[30%] -translate-x-1/2 rounded-full bg-[#16171b] shadow-[inset_0_1px_0_rgba(255,255,255,.08)]" />}
      <span className="absolute left-[6%] top-[7%] h-[2%] w-[18%] rounded-full bg-white/15" />
    </div>
  );
}

/**
 * What a console screen shows: the game's landscape picture when one was found (data/wide.ts), else the
 * cover whole, centred over a blurred, darkened copy of itself, so nothing of a portrait cover is cut off.
 */
function ScreenArt({ item }: { item: Item }) {
  const [failed, setFailed] = useState(false);
  if (item.wide && !failed) {
    return <img src={item.wide} alt="" draggable={false} onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover" />;
  }
  if (!item.cover) return <Art item={item} />;
  return (
    <div className="absolute inset-0 overflow-hidden bg-black">
      <img src={item.cover} alt="" draggable={false} className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-[6px]" />
      <img src={item.cover} alt="" draggable={false} className="absolute inset-0 h-full w-full object-contain drop-shadow-[0_0_8px_rgba(0,0,0,.6)]" />
    </div>
  );
}

const stickCls = 'absolute rounded-full bg-[radial-gradient(circle_at_45%_35%,#4a4b52,#1c1d21_60%,#0c0c0e)] shadow-[0_0_0_1.5px_#0b0b0d,0_2px_3px_rgba(0,0,0,.6)]';
const keyCls = 'absolute rounded-full bg-[radial-gradient(circle_at_40%_35%,#3a3b41,#17181b)] shadow-[0_0_0_1px_rgba(0,0,0,.5)]';

/**
 * One Joy-Con, after the real ones. Left: − button, stick, four arrow buttons, capture. Right: + button,
 * A B X Y, stick below them, home. Switch: neon blue / neon red. Switch 2: dark with coloured rims.
 */
function JoyCon({ side, two }: { side: 'l' | 'r'; two: boolean }) {
  const l = side === 'l';
  const body = two ? 'bg-[linear-gradient(180deg,#2d2e33,#1a1b1f)]' : l ? 'bg-[linear-gradient(180deg,#22b8ec,#0f95c6)]' : 'bg-[linear-gradient(180deg,#ff5f67,#e63c46)]';
  const rim = two ? (l ? '#1aa6e0' : '#ff4b55') : 'transparent';
  const four = (cx: number, cy: number, labels?: string[]) => [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy], i) => (
    <span key={i} className={cn(keyCls, 'grid place-items-center text-[2.1cqw] font-bold leading-none text-white/70')}
      style={{ width: '24%', aspectRatio: '1', left: `${cx + dx * 22 - 12}%`, top: `calc(${cy}% + ${dy} * 11.5% - 5.2%)` }}>{labels?.[i]}</span>
  ));
  return (
    <div className={cn('relative w-[13%] shadow-[inset_0_1px_0_rgba(255,255,255,.35),inset_0_-2px_3px_rgba(0,0,0,.25)]', body, l ? 'rounded-l-[45%_24%]' : 'rounded-r-[45%_24%]')}
      style={{ boxShadow: two ? `inset ${l ? '-' : ''}2px 0 0 ${rim}` : undefined }}>
      {/* − / + */}
      <span className="absolute top-[7%] h-[1.6%] w-[16%] rounded-full bg-[#111]/80" style={{ [l ? 'right' : 'left']: '12%' } as CSSProperties} />
      {!l && <span className="absolute top-[5.6%] h-[4.4%] w-[5.5%] rounded-full bg-[#111]/80" style={{ left: '17.2%' }} />}
      {l ? (
        <>
          <span className={stickCls} style={{ width: '50%', aspectRatio: '1', left: '25%', top: '16%' }} />
          {four(50, 54)}
          <span className="absolute h-[5%] w-[16%] rounded-[2px] bg-[#16171a]" style={{ left: '50%', top: '80%' }} />
        </>
      ) : (
        <>
          {four(50, 27, ['X', 'A', 'B', 'Y'])}
          <span className={stickCls} style={{ width: '50%', aspectRatio: '1', left: '25%', top: '52%' }} />
          <span className="absolute h-[6%] rounded-full bg-[#1a1b1f] shadow-[0_0_0_1.5px_#8a8b90]" style={{ aspectRatio: '1', left: '28%', top: '80%' }} />
        </>
      )}
    </div>
  );
}

/** The Switch (or Switch 2) in handheld mode: Joy-Cons either side, the game on the screen. */
function SwitchConsole({ item, two }: { item: Item; two: boolean }) {
  return (
    <div className="flex h-full w-full [container-type:inline-size]">
      <JoyCon side="l" two={two} />
      <div className="relative flex-1 bg-[linear-gradient(180deg,#1f2025,#131317)] px-[3%] py-[3.4%] shadow-[inset_0_1px_0_rgba(255,255,255,.12)]">
        <div className="relative h-full overflow-hidden rounded-[3px] bg-[#050507] shadow-[0_0_0_1px_#000]">
          <div className="g-screen absolute inset-0"><ScreenArt item={item} /></div>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,transparent_40%,rgba(255,255,255,.07)_50%,transparent_60%)]" />
        </div>
      </div>
      <JoyCon side="r" two={two} />
    </div>
  );
}

export function GameStage({ item, className }: { item: Item; className?: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setOn(true), 160);
    return () => clearTimeout(t);
  }, [item.id]);
  useEffect(() => { queueWide(item.id); }, [item.id]);
  const c = consoleOf(item);
  const kind = kindOf(item);
  const plat = item.platform || '';
  // the scene follows the real platform (the room board groups every Nintendo with the Switch, this does not)
  const scene = /Switch/.test(plat) ? 'switch' : c === 'pc' ? 'pc' : HANDHELDS.includes(plat) ? 'handheld' : plat === 'N64' ? 'cart' : 'disc';

  return (
    <div data-on={on || undefined}
      className={cn('gstage relative isolate aspect-video overflow-hidden rounded-xl border border-line bg-[radial-gradient(70%_90%_at_50%_25%,#2b2a62,#121229_70%,#0b0b18)] sm:aspect-[2.4/1]', className)}>
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-[linear-gradient(90deg,#5B8CFF,#9c7dff_60%,#ff7ad9)] shadow-[0_0_24px_4px_rgba(120,120,255,.45)]" />
      <div className="relative mx-auto aspect-video h-full">

        {scene !== 'pc' && (
          <>
            {/* white TV board */}
            <div aria-hidden="true" className="absolute inset-x-[6%] bottom-[10%] h-[14%] rounded-[2px] bg-[linear-gradient(180deg,#f1f0f7,#d5d4e0)]" />
            <div aria-hidden="true" className="g-glow absolute inset-x-[6%] bottom-[9.4%] h-[0.8%] bg-[#5B8CFF]" />
          </>
        )}

        {(scene === 'disc' || scene === 'cart') && (
          <>
            <div className="absolute bottom-[24%] left-[12%] w-[42%]">{ConsoleArt({ platform: plat }) || <DiscConsole kind={kind} />}</div>
            {/* the disc (or the N64 cartridge) rises out of the slot: its lower part stays hidden inside the console */}
            <div className="absolute left-[23%] w-[20%] overflow-hidden" style={{ bottom: `calc(24% + 42% * ${56 - (SLOT_Y[plat] ?? 0)} / 200 * 16 / 9 - 0.5%)`, aspectRatio: '1' }}>
              {scene === 'cart'
                ? <div className="g-cart deep absolute inset-x-0 bottom-0 mx-auto w-[40%]"><N64Cart item={item} /></div>
                : <div className={cn('g-disc', plat === 'GameCube' && 'absolute inset-x-0 bottom-0 mx-auto w-[52%]')}><Disc item={item} /></div>}
            </div>
            <div className="g-case absolute bottom-[24%] right-[15%] w-[17%]"><div className="g-bob"><Cover item={item} /></div></div>
          </>
        )}

        {scene === 'handheld' && (
          <>
            <div className={cn('absolute left-1/2 -translate-x-[78%]', HANDHELDS.slice(0, 2).includes(plat) ? 'bottom-[24%] w-[26%]' : 'bottom-[24%] w-[44%]')}><Handheld item={item} /></div>
            <div className="g-case absolute bottom-[24%] right-[13%] w-[15%]"><div className="g-bob"><Cover item={item} /></div></div>
          </>
        )}

        {scene === 'switch' && (
          <>
            {/* cartridge pops out of the slot on top */}
            <div className="absolute left-[33%] w-[8%] overflow-hidden" style={{ bottom: 'calc(24% + 46% / 2.2 * 16 / 9 - 0.5%)', aspectRatio: '0.72' }}>
              {/* a Switch game card: small plastic shell (Switch 2: red), the label with the console's strip on top */}
              <div className={cn('g-cart relative h-full w-full overflow-hidden rounded-t-[10%_7%] p-[7%] pb-0 shadow-[inset_0_1px_0_rgba(255,255,255,.3)] [container-type:inline-size]',
                plat === 'Switch 2' ? 'bg-[linear-gradient(180deg,#e8322f,#b51a1a)]' : 'bg-[linear-gradient(180deg,#45464d,#26272c)]')}>
                <div className="relative flex h-[84%] flex-col overflow-hidden rounded-[4%] bg-white">
                  <div className="flex h-[16%] shrink-0 items-center justify-center gap-[6%] bg-[#e60012] font-display text-[11cqw] font-bold leading-none text-white">
                    <span aria-hidden="true" className="h-[62%] rounded-[30%] border-[1.5px] border-white" style={{ aspectRatio: '0.8' }} />
                    {plat === 'Switch 2' && <span>2</span>}
                  </div>
                  <div className="relative flex-1"><Art item={item} /></div>
                </div>
              </div>
            </div>
            <div className="absolute bottom-[24%] left-[27%] w-[46%]" style={{ aspectRatio: '2.2' }}><SwitchConsole item={item} two={plat === 'Switch 2'} /></div>
          </>
        )}

        {scene === 'pc' && (
          <>
            {/* desk, monitor, keyboard, the big-box next to it */}
            <div aria-hidden="true" className="absolute inset-x-[4%] bottom-[10%] h-[12%] rounded-[2px] bg-[linear-gradient(180deg,#3a2c24,#1f150f)]" />
            <div aria-hidden="true" className="absolute bottom-[22%] left-[39%] h-[10%] w-[2.5%] bg-[#1b1c22]" />
            <div aria-hidden="true" className="absolute bottom-[22%] left-[34%] h-[1.2%] w-[12.5%] rounded-t-[2px] bg-[#1b1c22]" />
            <div className="absolute bottom-[31%] left-[17%] w-[47%] rounded-[3px] bg-[#0d0e12] p-[0.9%] shadow-[0_0_0_1px_#26272f]" style={{ aspectRatio: '16 / 9' }}>
              <div className="relative h-full overflow-hidden rounded-[1px] bg-[#040406] [container-type:inline-size]">
                <div className="g-screen absolute inset-0"><Art item={item} className="scale-110 blur-md opacity-60" /><div className="absolute inset-y-[8%] left-1/2 aspect-[3/4] -translate-x-1/2 overflow-hidden rounded-[2px]"><Art item={item} /></div></div>
              </div>
            </div>
            <div aria-hidden="true" className="absolute bottom-[22%] left-[24%] h-[2.2%] w-[30%] rounded-[2px] bg-[#16171c] shadow-[0_2px_10px_rgba(91,140,255,.6)]" />
            <div className="g-case absolute bottom-[22%] right-[13%] w-[15%]"><div className="g-bob"><Cover item={item} /></div></div>
          </>
        )}
      </div>
    </div>
  );
}

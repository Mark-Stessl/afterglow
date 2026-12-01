/**
 * The hall below the trophy room's display case, in the room's own materials: dark stone, brass and the
 * teal light of the cabinets. Your level as an engraved rank plaque in a laurel wreath, the tiers as metal
 * medallions, platinums as framed portraits under gallery lamps with brass name plates, games close to
 * platinum as cups that fill with light, and recent trophies as a timeline of medallions.
 */
import { useState } from 'react';
import { allTrophyStats, recentTrophies } from '../data/items';
import { store } from '../data/store';
import { progress } from '../data/trophies';
import type { Item, Tier, Trophy } from '../data/types';
import { href } from '../router';
import { cn } from '../ui/kit';

/** Platinum portraits shown before "Show all". */
const HALL_FIRST = 10;
const BRASS ='linear-gradient(135deg,#f3d99a,#b98a3a 45%,#6e4c19)';

/** A metal coin for a tier (radial highlight, rim, embossed number). */
const COIN: Record<Tier, string> = {
  platinum: 'radial-gradient(circle at 35% 30%,#ffffff,#c9f3ee 30%,#6fbfb6 70%,#3f8079)',
  gold: 'radial-gradient(circle at 35% 30%,#fff4c4,#f0c75a 35%,#b8862a 75%,#7a5617)',
  silver: 'radial-gradient(circle at 35% 30%,#ffffff,#d9dde3 35%,#9aa1aa 75%,#636a73)',
  bronze: 'radial-gradient(circle at 35% 30%,#ffd9b8,#d08a5b 40%,#8f5530 78%,#5c3219)',
};
function Coin({ tier, children, className }: { tier: Tier; children?: React.ReactNode; className?: string }) {
  return (
    <span className={cn('relative grid shrink-0 place-items-center rounded-full font-serif font-extrabold text-[#1a1408] shadow-[inset_0_2px_2px_#fff8,inset_0_-3px_4px_#0006,0_6px_14px_#0009]', className)}
      style={{ background: COIN[tier] }}>
      <span aria-hidden="true" className="absolute inset-[10%] rounded-full shadow-[inset_0_0_0_1.5px_#0003,inset_0_1px_0_#fff6]" />
      <span className="relative">{children}</span>
    </span>
  );
}

const rankName = (level: number) =>
  level < 5 ? 'Rookie' : level < 10 ? 'Collector' : level < 20 ? 'Trophy Hunter' : level < 35 ? 'Completionist' : 'Legend';

function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <h2 className={cn('m-0 mb-3 flex items-center gap-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.24em] text-[#c9b07a] after:h-px after:flex-1 after:bg-[linear-gradient(90deg,#c9b07a55,transparent)]', className)}>{children}</h2>
  );
}

function Laurel() {
  const leaf = (d: number, side: 1 | -1) => {
    const a = (d * Math.PI) / 180, x = 66 + Math.cos(a) * 52, y = 66 + Math.sin(a) * 52;
    return <ellipse key={`${side}${d}`} cx={x} cy={y} rx="9" ry="4" transform={`rotate(${d + side * 65} ${x} ${y})`} />;
  };
  return (
    <svg viewBox="0 0 132 132" aria-hidden="true" className="absolute inset-0 h-full w-full">
      <defs><linearGradient id="hall-laurel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f3d99a" /><stop offset="1" stopColor="#8a6420" /></linearGradient></defs>
      <g fill="url(#hall-laurel)">
        {Array.from({ length: 9 }, (_, i) => leaf(112 + i * 17, 1))}
        {Array.from({ length: 9 }, (_, i) => leaf(68 - i * 17, -1))}
      </g>
      <path d="M54 121 Q66 127 78 121" stroke="url(#hall-laurel)" strokeWidth="4" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function RankPlaque() {
  const s = allTrophyStats();
  return (
    <div className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-4 rounded-[18px] bg-[linear-gradient(135deg,#2a2216,#17120c)] p-3.5 shadow-[inset_0_0_0_1px_#c9a45a55,inset_0_0_0_5px_#120e09,inset_0_0_0_6px_#c9a45a33,0_18px_40px_#000a] sm:p-5 lg:grid-cols-[auto_1fr_auto] lg:gap-x-6">
      <div className="relative h-24 w-24 sm:h-[132px] sm:w-[132px]">
        <Laurel />
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <b className="block bg-[linear-gradient(180deg,#f3d99a,#b98a3a_60%,#6e4c19)] bg-clip-text font-serif text-[34px] font-extrabold leading-none text-transparent [filter:drop-shadow(0_1px_0_#000)] sm:text-[46px]">{s.level.level}</b>
            <span className="font-mono text-[11px] font-semibold tracking-[0.3em] text-[#c9b07a]">LEVEL</span>
          </div>
        </div>
      </div>
      <div className="min-w-0">
        <div className="font-serif text-lg font-bold text-[#f3e6c8] sm:text-[22px]">{rankName(s.level.level)}</div>
        <div className="mt-1 text-[13px] text-[#a39e93]">{s.pts.toLocaleString('en')} points · {(s.level.need - s.level.into).toLocaleString('en')} to level {s.level.level + 1}</div>
        <div className="mt-3.5 h-3 overflow-hidden rounded-md bg-[#0b0907] shadow-[inset_0_2px_3px_#000,inset_0_-1px_0_#ffffff10]" role="progressbar" aria-valuenow={s.level.pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to the next level">
          <i className="block h-full rounded-md bg-[linear-gradient(90deg,#2bb3a0,#5EEAD4)] shadow-[0_0_14px_#5eead4aa]" style={{ width: `${s.level.pct}%` }} />
        </div>
      </div>
      <div className="col-span-2 flex justify-between gap-3 lg:col-span-1 lg:justify-start">
        {(['platinum', 'gold', 'silver', 'bronze'] as const).map(t => (
          <div key={t} className="flex flex-col items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#a39e93]">
            <Coin tier={t} className={cn('h-[46px] w-[46px] sm:h-[54px] sm:w-[54px]', s.counts[t] > 999 ? 'text-[12px]' : s.counts[t] > 99 ? 'text-[14px] sm:text-[15px]' : 'text-[15px] sm:text-[17px]', t === 'bronze' && 'text-[#24120a]')}>
              {s.counts[t].toLocaleString('en')}
            </Coin>
            {t}
          </div>
        ))}
      </div>
    </div>
  );
}

/** A platinum as a framed portrait under a little gallery lamp, with a brass name plate. */
function Portrait({ item, at }: { item: Item; at?: string | null }) {
  const [failed, setFailed] = useState(false);
  return (
    <a href={href('item', item.id)} className="group relative mx-auto flex w-full max-w-[150px] flex-col items-center pt-4 text-inherit no-underline">
      <span aria-hidden="true" className="pointer-events-none absolute -top-5 left-1/2 h-[120px] w-[150px] -translate-x-1/2 bg-[radial-gradient(50%_60%_at_50%_0%,#fff4d633,transparent_70%)] transition-opacity group-hover:opacity-100 sm:opacity-80" />
      <span aria-hidden="true" className="absolute top-1 h-[5px] w-[34px] rounded-[3px] bg-[linear-gradient(#cfb37a,#6e5522)] shadow-[0_2px_0_#0008]" />
      <span className="relative block aspect-[3/4] w-full overflow-hidden rounded shadow-[0_14px_26px_#000c,inset_0_1px_0_#fff6] transition-transform duration-300 group-hover:-translate-y-0.5" style={{ background: BRASS }}>
        <span className="absolute inset-[7px] block overflow-hidden rounded-sm bg-[#1a140b] shadow-[inset_0_0_0_3px_#1a140b]">
          {item.cover && !failed
            ? <img src={item.cover} alt="" loading="lazy" onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover" />
            : <span className="grid h-full place-items-center px-2 text-center font-serif text-[13px] text-[#f3e6c8]">{item.title}</span>}
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 shadow-[inset_0_0_18px_#0009]" />
        </span>
      </span>
      <span className="mt-2.5 flex h-[38px] w-full flex-col items-center justify-center rounded-[3px] bg-[linear-gradient(180deg,#e8cf8f,#a57d33)] px-2 text-center text-[#2a1d08] shadow-[inset_0_1px_0_#fff8,0_3px_6px_#0008]">
        <b className="block w-full truncate font-serif text-[11.5px] font-bold leading-tight">{item.title}</b>
        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] opacity-80">{at ? new Date(at).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : 'Platinum'}</span>
      </span>
    </a>
  );
}

/** A sturdy trophy cup filled with teal light up to the game's progress (all cups one size). */
function FillCup({ pct, id }: { pct: number; id: string }) {
  const clip = 'hall-cup-' + id;
  const bowl = 'M14 10h36v12a18 18 0 0 1-36 0z';
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className="h-[52px] w-[52px] sm:h-14 sm:w-14">
      <defs><clipPath id={clip}><path d={bowl} /></clipPath></defs>
      <path d="M14 14H8a7 7 0 0 0 8 10M50 14h6a7 7 0 0 1-8 10" stroke="#c9b07a" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d={bowl} fill="#0c0b09" />
      <rect x="14" y={10 + 30 * (1 - pct / 100)} width="36" height="32" fill="#5EEAD4" clipPath={'url(#' + clip + ')'} style={{ filter: 'drop-shadow(0 0 5px #5eead4)' }} />
      <path d={bowl} fill="none" stroke="#c9b07a" strokeWidth="3" strokeLinejoin="round" />
      <path d="M28 40h8l1.5 8h-11z" fill="#c9b07a" />
      <rect x="20" y="48" width="24" height="7" rx="1.5" fill="#c9b07a" />
      <rect x="23" y="50.5" width="18" height="2" rx="1" fill="#8a6a2a" />
    </svg>
  );
}

function ago(iso: string) {
  const d = Math.floor((Date.now() - Date.parse(iso)) / 864e5);
  return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : d < 7 ? `${d} days` : d < 30 ? `${Math.floor(d / 7)} wk` : new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function TrophyHall({ plats, year, hasAny }: { plats: { g: Item; p?: Trophy }[]; year: number | 'all'; hasAny: boolean }) {
  const going = store.all('game')
    .map(g => ({ g, p: progress(g.trophies) }))
    .filter(x => x.p.total && x.p.done < x.p.total && x.p.done > 0)
    .sort((a, b) => b.p.pct - a.p.pct)
    .slice(0, 6);
  const recent = recentTrophies(8);
  // the ten newest platinums; the rest behind a button so the page stays short (folds again for another year)
  const [open, setOpen] = useState(false);
  const [seenYear, setSeenYear] = useState(year);
  if (seenYear !== year) { setSeenYear(year); setOpen(false); }
  const shown = open ? plats : plats.slice(0, HALL_FIRST);
  return (
    <section aria-label="Trophy hall" className="relative overflow-hidden rounded-[22px] border border-[#2a241b] bg-[radial-gradient(80%_50%_at_50%_0%,#5eead41a,transparent_70%),repeating-linear-gradient(90deg,#ffffff03_0_2px,transparent_2px_9px),linear-gradient(180deg,#16130f,#0c0a08)] p-3.5 sm:p-[22px]">
      <RankPlaque />

      <Eyebrow className="mt-6">Hall of fame · {plats.length} platinum{year === 'all' ? '' : ` in ${year}`}</Eyebrow>
      {plats.length ? (
        <>
          <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-[repeat(auto-fill,minmax(130px,150px))] sm:justify-between sm:gap-x-[18px] sm:gap-y-[22px]">
            {shown.map(({ g, p }) => <Portrait key={g.id} item={g} at={p?.doneAt} />)}
          </div>
          {plats.length > HALL_FIRST && (
            <button type="button" aria-expanded={open}
              onClick={e => {
                const b = e.currentTarget;
                // folding up from far below: keep the button where your eye is
                if (open) requestAnimationFrame(() => b.scrollIntoView({ block: 'center' }));
                setOpen(!open);
              }}
              className="mx-auto mt-5 block min-h-10 cursor-pointer rounded-full border border-[#c9a45a55] bg-[linear-gradient(180deg,#2a2216,#17120c)] px-5 font-mono text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[#e8cf8f] shadow-[inset_0_1px_0_#fff1,0_6px_14px_#0008] hover:border-[#c9a45a] hover:text-[#f3e6c8]">
              {open ? 'Show less' : `Show all ${plats.length}`}
            </button>
          )}
        </>
      ) : (
        <p className="m-0 font-serif text-[15px] italic text-[#a39e93]">{year === 'all' || !hasAny ? 'The hall is waiting for its first platinum.' : `No platinum in ${year}. Pick another year above.`}</p>
      )}

      <div className="mt-6 grid gap-4 md:grid-cols-2 md:gap-[18px]">
        <div className="rounded-[18px] bg-[linear-gradient(180deg,#15120e,#0e0c09)] p-4 shadow-[inset_0_0_0_1px_#2c251b] sm:p-[18px]">
          <Eyebrow>Almost there</Eyebrow>
          {going.length ? (
            <div className="grid grid-cols-3 gap-x-2.5 gap-y-4">
              {going.map(({ g, p }) => (
                <a key={g.id} href={href('item', g.id)} className="flex min-w-0 flex-col items-center gap-1.5 text-center text-text no-underline">
                  <FillCup pct={p.pct} id={g.id} />
                  <b className="max-w-full truncate text-[12.5px] font-semibold">{g.title}</b>
                  <span className="font-mono text-[11px] font-bold text-[#5EEAD4]">{p.pct}%</span>
                </a>
              ))}
            </div>
          ) : <p className="m-0 text-sm text-[#a39e93]">Games with a started trophy list fill up here.</p>}
        </div>
        <div className="rounded-[18px] bg-[linear-gradient(180deg,#15120e,#0e0c09)] p-4 shadow-[inset_0_0_0_1px_#2c251b] sm:p-[18px]">
          <Eyebrow>Recently earned</Eyebrow>
          {recent.length ? (
            <ul className="relative m-0 list-none p-0 pl-1.5 before:absolute before:bottom-1.5 before:left-[20px] before:top-1.5 before:w-0.5 before:bg-[linear-gradient(#c9b07a66,transparent)]">
              {recent.map(({ t, g }) => (
                <li key={g.id + t.id}>
                  <a href={href('item', g.id)} className="relative grid min-h-11 grid-cols-[30px_1fr_auto] items-center gap-3 py-1.5 text-text no-underline">
                    <Coin tier={t.tier} className="h-[30px] w-[30px]" />
                    <span className="min-w-0">
                      <b className="block truncate text-[13.5px] font-semibold">{t.name}</b>
                      <small className="block truncate text-[12px] text-[#a39e93]">{g.title}</small>
                    </span>
                    <time dateTime={t.doneAt!} className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#c9b07a]">{ago(t.doneAt!)}</time>
                  </a>
                </li>
              ))}
            </ul>
          ) : <p className="m-0 text-sm text-[#a39e93]">Nothing earned yet.</p>}
        </div>
      </div>
    </section>
  );
}

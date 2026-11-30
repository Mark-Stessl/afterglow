/**
 * A room's Hall of fame: only what you finished, newest first, grouped by the year you finished it. Gold
 * frames, a plaque with the date and your stars. Items finished before Afterglow kept dates come last.
 */
import type { Item } from '../data/types';
import { href } from '../router';
import { Cover } from './Cover';

const when = (it: Item) => it.finishedAt || '';

export function HallOfFame({ items }: { items: Item[] }) {
  const list = [...items].sort((a, b) => when(b).localeCompare(when(a)));
  const groups = new Map<string, Item[]>();
  list.forEach(it => {
    const y = it.finishedAt ? String(new Date(it.finishedAt).getFullYear()) : 'Earlier';
    groups.set(y, [...(groups.get(y) || []), it]);
  });
  if (!list.length) return <p className="mt-10 text-center text-sm text-muted">Nothing finished here yet. Finished things get a gold frame.</p>;
  return (
    <div className="mt-2">
      {[...groups].map(([year, its]) => (
        <section key={year} aria-label={year === 'Earlier' ? 'Finished earlier' : `Finished in ${year}`}>
          <h2 className="fame-year mb-4 mt-7 flex items-center gap-3 font-mono text-[12px] font-semibold uppercase tracking-[0.2em]">
            {year}<span className="font-sans text-[12.5px] font-semibold normal-case tracking-normal text-muted">{its.length} finished</span>
          </h2>
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-x-4 gap-y-6 p-0 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] sm:gap-x-6">
            {its.map(it => (
              <li key={it.id} className="min-w-0">
                <a href={href('item', it.id)} className="group block text-text no-underline">
                  <div className="fame-frame transition-transform duration-200 group-hover:-translate-y-1"><Cover item={it} /></div>
                  <div className="fame-plaque">{it.finishedAt ? `Finished ${new Date(it.finishedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : 'Finished'}</div>
                  <div className="mt-1 truncate text-center text-[13px] font-semibold">{it.title}</div>
                  {!!it.rating && <div className="text-center text-[11px] tracking-[1px] text-[#FFD66B]" aria-label={`${it.rating} stars`}>{'★'.repeat(it.rating)}</div>}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

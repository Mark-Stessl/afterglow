import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

/** Tiny hash router: GitHub Pages serves one index.html, so routes live after the #. */
const read = () => window.location.hash.replace(/^#\/?/, '');

/* Page to page with a View Transition (styles in index.css): forward slides in from the right, back from the
   left, and the cover you tapped grows into the item page. Room to room keeps its own slide (App.tsx). */
const depth = (p: string) => (!p ? 0 : p.startsWith('item/') ? 2 : 1);
/** The cover of an item on the page as it is now: its card in a room, or the picture on its own page. */
function hero(path: string, other: string): HTMLElement | null {
  const shown = (el: HTMLElement | null) => {
    if (!el || !el.offsetParent) return null;
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight ? el : null;
  };
  if (path.startsWith('item/')) return shown(document.querySelector<HTMLElement>('article header .card-frame'));
  return other.startsWith('item/') ? shown(document.querySelector<HTMLElement>(`a[href="#/${CSS.escape(other).replace('\\/', '/')}"] .card-frame`)) : null;
}
let last = typeof window === 'undefined' ? '' : read();
const subscribe = (cb: () => void) => {
  const on = () => {
    const from = last, to = read();
    last = to;
    const rooms = depth(from) === 1 && depth(to) === 1 && from !== 'data' && to !== 'data';
    if (!document.startViewTransition || rooms || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return cb();
    const html = document.documentElement;
    html.style.setProperty('--vt-dir', depth(to) < depth(from) ? '-1' : '1');
    html.classList.add('vt');
    const a = hero(from, to);
    if (a) a.style.viewTransitionName = 'hero';
    let b: HTMLElement | null = null;
    const t = document.startViewTransition(() => {
      if (a) a.style.viewTransitionName = '';
      flushSync(cb);
      window.scrollTo(0, 0);
      b = a ? hero(to, from) : null;
      if (b) b.style.viewTransitionName = 'hero';
    });
    void t.finished.finally(() => { html.classList.remove('vt'); if (b) b.style.viewTransitionName = ''; });
  };
  window.addEventListener('hashchange', on);
  return () => window.removeEventListener('hashchange', on);
};

/** Current path without the leading "#/", split into parts. "" means the overview. */
export function useRoute(): string[] {
  const path = useSyncExternalStore(subscribe, read, () => '');
  return path ? path.split('/') : [];
}

export const href = (...parts: string[]) => '#/' + parts.join('/');

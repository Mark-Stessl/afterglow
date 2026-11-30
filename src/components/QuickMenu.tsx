/**
 * Long-press a cover (or right-click it) in a room: the cover lifts out of the shelf, the room blurs, and a
 * small menu offers the quick things: +1, status, rating, open. A normal tap still opens the item.
 * The room listens once for all its item links (cards, spines, screens), so the cards stay as they are.
 */
import { tick } from '../ui/sound';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { STATUS, TYPES } from '../data/constants';
import { currentSeason, epTotal, plusOne, plusOneLabel, seasonsOf } from '../data/items';
import { store, useStoreVersion } from '../data/store';
import type { Item, Status } from '../data/types';
import { hoursOf } from '../data/items';
import { progress } from '../data/trophies';
import type { RoomId } from '../rooms';
import { href } from '../router';
import { Chip, Stars, btn, cn } from '../ui/kit';
import { Cover } from './Cover';

type Open = { id: string; from: DOMRect } | null;
const HOLD = 480;
const itemLink = (t: EventTarget | null) => (t as Element | null)?.closest?.<HTMLAnchorElement>('a[href^="#/item/"]') || null;
const idOf = (a: HTMLAnchorElement) => decodeURIComponent(a.getAttribute('href')!.slice('#/item/'.length));

/** Handlers for the room's section, and the menu to render next to it. */
export function useQuickMenu(room: RoomId) {
  const [open, setOpen] = useState<Open>(null);
  const press = useRef<{ a: HTMLAnchorElement; x: number; y: number; t: number } | null>(null);
  const swallow = useRef(false); // the click that follows a long press must not open the page

  const show = (a: HTMLAnchorElement) => {
    const box = (a.querySelector('.card-frame') || a).getBoundingClientRect();
    setOpen({ id: idOf(a), from: box });
  };
  const cancel = () => {
    const p = press.current;
    if (!p) return;
    clearTimeout(p.t);
    p.a.classList.remove('is-pressing');
    press.current = null;
  };

  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse') return; // mouse: right-click instead
      const a = itemLink(e.target);
      if (!a) return;
      cancel();
      a.classList.add('is-pressing');
      const t = window.setTimeout(() => {
        a.classList.remove('is-pressing');
        press.current = null;
        swallow.current = true;
        navigator.vibrate?.(8);
        show(a);
      }, HOLD);
      press.current = { a, x: e.clientX, y: e.clientY, t };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const p = press.current;
      if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onContextMenu: (e: React.MouseEvent) => {
      const a = itemLink(e.target);
      if (!a) return;
      e.preventDefault();
      cancel();
      show(a);
    },
    // keyboard: the context-menu key or Shift+F10 on a focused cover opens the menu too
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key !== 'ContextMenu' && !(e.shiftKey && e.key === 'F10')) return;
      const a = itemLink(e.target);
      if (!a) return;
      e.preventDefault();
      show(a);
    },
    onClickCapture: (e: React.MouseEvent) => {
      if (swallow.current) { e.preventDefault(); e.stopPropagation(); swallow.current = false; }
    },
  };
  const menu = open ? <QuickMenu room={room} id={open.id} from={open.from} onClose={() => setOpen(null)} /> : null;
  return { handlers, menu };
}

/** Where you are and what +1 does next, in words. */
function nextLine(it: Item): { next: string; where: string } | null {
  const label = plusOneLabel(it);
  if (it.type === 'manga') {
    const read = Math.floor(it.chaptersRead || 0);
    return { next: label ? `Chapter ${read + 1} next` : 'All read', where: it.chapters ? `${read} of ${Math.floor(it.chapters)} read` : `${read} read` };
  }
  if (it.type === 'series' && !it.seasonList?.some(x => x.episodes)) {
    const s = it.seasonSeen || 0;
    return { next: label ? `Season ${s + 1} next` : 'All seen', where: it.seasons ? `${s} of ${it.seasons} seasons` : `${s} seasons` };
  }
  if (it.type === 'series' || it.type === 'anime') {
    const cur = currentSeason(it);
    if (!cur) return null;
    const seen = cur.seen || 0, max = epTotal(cur);
    const name = seasonsOf(it).length > 1 ? `${cur.label} · ` : '';
    return { next: label ? `Episode ${seen + 1} next` : 'All seen', where: `${name}${seen}${max ? ` of ${max}` : ''} seen` };
  }
  return null;
}

function QuickMenu({ room, id, from, onClose }: { room: RoomId; id: string; from: DOMRect; onClose: () => void }) {
  useStoreVersion();
  const item = store.get(id);
  const lift = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  // the cover flies from its place on the shelf to above the menu (FLIP)
  useLayoutEffect(() => {
    const el = lift.current;
    if (!el) return;
    const to = el.getBoundingClientRect();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches && to.width) {
      const k = from.width / to.width;
      el.style.transition = 'none';
      el.style.transform = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${k})`;
      el.getBoundingClientRect();
      el.style.transition = '';
      el.style.transform = '';
    }
    requestAnimationFrame(() => setShown(true));
  }, []);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', onKey);
    const html = document.documentElement, overflow = html.style.overflow;
    html.style.overflow = 'hidden';
    // the page behind can't take focus or clicks while the menu is open (keeps Tab inside the menu)
    const root = document.getElementById('root');
    if (root) root.inert = true;
    return () => { removeEventListener('keydown', onKey); html.style.overflow = overflow; if (root) root.inert = false; prev?.focus?.({ preventScroll: true }); };
  }, [onClose]);

  // drag the menu down to close it (anywhere but on a button); the lifted cover goes along
  const drag = useRef<{ y: number; t: number; dy: number; id: number } | null>(null);
  const move = (dy: number, animate: boolean) => {
    [panel.current, lift.current].forEach(el => {
      if (!el) return;
      el.style.transition = animate ? 'transform .26s cubic-bezier(.23,1,.32,1)' : 'none';
      el.style.transform = dy ? `translateY(${dy}px)` : '';
    });
    const scrim = panel.current?.closest('.quick')?.querySelector<HTMLElement>('.quick-scrim');
    if (scrim) scrim.style.opacity = dy ? String(Math.max(0.2, 1 - dy / 400)) : '';
  };
  const swipe = {
    onPointerDown: (e: React.PointerEvent) => {
      if ((e.target as Element).closest('button')) return;
      drag.current = { y: e.clientY, t: performance.now(), dy: 0, id: e.pointerId };
      try { (e.currentTarget as Element).setPointerCapture(e.pointerId); } catch { /* not capturable: works without */ }
    },
    onPointerMove: (e: React.PointerEvent) => {
      const g = drag.current;
      if (!g) return;
      g.dy = Math.max(0, e.clientY - g.y);
      move(g.dy, false);
    },
    onPointerUp: () => {
      const g = drag.current;
      drag.current = null;
      if (!g) return;
      const v = g.dy / Math.max(1, performance.now() - g.t);
      if (g.dy > 100 || (g.dy > 30 && v > 0.6)) onClose(); else move(0, true);
    },
  };

  if (!item) return null;
  const line = nextLine(item);
  const label = plusOneLabel(item);
  const t = item.type === 'game' ? progress(item.trophies) : null;
  const h = item.type === 'game' ? hoursOf(item) : null;
  const meta = [TYPES[item.type].label, item.platform, item.year].filter(Boolean).join(' · ');
  const go = () => { onClose(); location.hash = href('item', item.id); };

  return createPortal(
    <div data-room={room} className={cn('quick fixed inset-0 z-50', shown && 'is-shown')} role="dialog" aria-modal="true" aria-label={item.title}>
      <div className="quick-scrim absolute inset-0" onClick={onClose} />
      <div className="pointer-events-none relative mx-auto flex h-full max-w-[420px] flex-col items-center justify-end gap-4 px-4 pt-[max(20px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))] sm:justify-center">
        <div ref={lift} className="quick-lift w-[clamp(110px,34vw,150px)] shrink-0 origin-top-left">
          <div className="card-frame relative"><Cover item={item} /></div>
        </div>
        <div ref={panel} {...swipe} onPointerCancel={swipe.onPointerUp} className="quick-panel pointer-events-auto w-full touch-none rounded-[22px] bg-surface p-3.5 shadow-[0_0_0_1px_var(--color-line),0_24px_60px_#000c]">
          <div aria-hidden="true" className="mx-auto -mt-1 mb-2.5 h-1.5 w-10 rounded-full bg-line" />
          <div className="px-1">
            <div className="truncate font-display text-[18px] font-bold text-text">{item.title}</div>
            <div className="truncate text-[12.5px] text-muted">{meta}</div>
          </div>

          {line && (
            <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-ink/60 py-2.5 pl-3.5 pr-2.5">
              <div className="min-w-0">
                <b className="block truncate text-[14px] text-text">{line.next}</b>
                <small className="block truncate text-[12px] text-muted">{line.where}</small>
              </div>
              {label && <button type="button" className={cn(btn.primary, 'shrink-0')} onClick={() => { const it = store.get(id); if (it && plusOneLabel(it)) { tick(); plusOne(it); } }}>+1 {label.toLowerCase()}</button>}
            </div>
          )}
          {t && (t.total > 0 || h) ? (
            <div className="mt-3 rounded-2xl bg-ink/60 px-3.5 py-2.5 text-[13px] text-muted">
              {[t.total ? `${t.done} of ${t.total} trophies · ${t.pct}%` : '', h ? `${Math.round(h)} h played` : ''].filter(Boolean).join(' · ')}
            </div>
          ) : null}

          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Status">
            {(Object.entries(STATUS[item.type]) as [Status, string][]).map(([k, l]) => (
              <Chip key={k} on={item.status === k} onClick={() => store.update(item.id, { status: k })}>{l}</Chip>
            ))}
          </div>
          <div className="mt-2.5 px-0.5"><Stars value={item.rating || 0} onChange={n => store.update(item.id, { rating: n })} /></div>
          <button type="button" className={cn(btn.secondary, 'mt-3 w-full')} onClick={go}>Open page</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

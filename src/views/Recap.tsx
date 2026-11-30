/**
 * "Your year": the year's numbers drawn as one 4:5 card on a canvas. The picture you see is the picture
 * you save or share, so the two can never differ. Opened from the Scoreboard.
 */
import { useEffect, useState } from 'react';
import { store } from '../data/store';
import { yearRecap, type Recap } from '../data/stats';
import { Sheet, btn, cn, toast } from '../ui/kit';

const W = 1080, H = 1350;
const C = { cinema: '#F5B544', living: '#A77BFF', reading: '#FFD66B', trophies: '#5EEAD4', text: '#F1EEF8', muted: '#9A97AD' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DISPLAY = '"Space Grotesk", ui-sans-serif, system-ui, sans-serif';
const SANS = 'Inter, ui-sans-serif, system-ui, sans-serif';

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.roundRect(x, y, w, h, r);
}
function fit(g: CanvasRenderingContext2D, text: string, max: number) {
  if (g.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}
const fmt = (n: number) => n.toLocaleString('en');

function draw(r: Recap): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  // night, with the rooms' lights glowing in from the edges
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#120e1c'); bg.addColorStop(1, '#07070b');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const glow = (x: number, y: number, rad: number, col: string, a: string) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, col + a); gr.addColorStop(1, col + '00');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  };
  glow(120, 80, 620, C.living, '55'); glow(1000, 1300, 700, C.cinema, '30'); glow(1080, 520, 420, C.trophies, '22');

  g.textBaseline = 'alphabetic';
  g.fillStyle = C.muted; g.font = `600 28px ui-monospace, monospace`;
  g.letterSpacing = '8px'; g.fillText('AFTERGLOW', 80, 120); g.letterSpacing = '0px';
  g.fillStyle = C.text; g.font = `700 124px ${DISPLAY}`;
  g.fillText(`Your ${r.year}`, 76, 250);

  // four big numbers
  const tiles: [string, number, string][] = [['Episodes', r.episodes, C.living], ['Chapters', r.chapters, C.reading], ['Movies', r.movies, C.cinema], ['Platinum', r.platinum, C.trophies]];
  tiles.forEach(([label, n, col], i) => {
    const x = 80 + (i % 2) * 470, y = 310 + Math.floor(i / 2) * 230, w = 450, h = 210;
    rr(g, x, y, w, h, 28); g.fillStyle = '#ffffff0a'; g.fill(); g.strokeStyle = '#ffffff14'; g.lineWidth = 2; g.stroke();
    g.fillStyle = col + 'cc'; g.fillRect(x + 36, y + 40, 40, 6);
    g.save(); g.shadowColor = col; g.shadowBlur = 30; g.fillStyle = col; g.font = `700 104px ${DISPLAY}`;
    g.fillText(fit(g, fmt(n), w - 72), x + 34, y + 152); g.restore();
    g.fillStyle = C.muted; g.font = `500 30px ${SANS}`; g.fillText(label, x + 36, y + 190);
  });

  // most watched / most read
  const list = (title: string, rows: Recap['topShows'], unit: string, col: string, x: number) => {
    g.fillStyle = C.muted; g.font = `600 24px ui-monospace, monospace`; g.letterSpacing = '4px';
    g.fillText(title.toUpperCase(), x, 830); g.letterSpacing = '0px';
    if (!rows.length) { g.fillStyle = '#ffffff55'; g.font = `400 30px ${SANS}`; g.fillText('Nothing logged yet', x, 885); return; }
    rows.forEach((row, i) => {
      const y = 885 + i * 66;
      g.fillStyle = col; g.font = `700 34px ${DISPLAY}`; g.fillText(String(i + 1), x, y);
      g.fillStyle = C.text; g.font = `600 32px ${SANS}`; g.fillText(fit(g, row.title, 300), x + 44, y);
      g.fillStyle = C.muted; g.font = `400 24px ${SANS}`; g.fillText(`${fmt(row.n)} ${unit}`, x + 44, y + 30);
    });
  };
  list('Most watched', r.topShows, 'episodes', C.living, 80);
  list('Most read', r.topManga, 'chapters', C.reading, 550);

  // the year in one line each
  rr(g, 80, 1100, 920, 150, 28); g.fillStyle = '#ffffff0a'; g.fill(); g.strokeStyle = '#ffffff14'; g.stroke();
  const facts: [string, string][] = [
    [r.busiest ? MONTHS[r.busiest.month] : '—', 'busiest month'],
    [fmt(r.activeDays), r.activeDays === 1 ? 'active day' : 'active days'],
    [r.bestRun ? `${r.bestRun} ${r.bestRun === 1 ? 'day' : 'days'}` : '—', 'best run in a row'],
  ];
  facts.forEach(([big, small], i) => {
    const x = 116 + i * 300;
    g.fillStyle = i === 2 ? '#ffb27a' : C.text; g.font = `700 44px ${DISPLAY}`; g.fillText(fit(g, big, 270), x, 1170);
    g.fillStyle = C.muted; g.font = `400 26px ${SANS}`; g.fillText(small, x, 1210);
  });

  g.fillStyle = '#ffffff40'; g.font = `400 24px ${SANS}`;
  g.fillText(`${fmt(r.finished)} finished · ${fmt(r.trophies)} trophies`, 80, 1300);
  return c;
}

export function RecapSheet({ open, onClose, year }: { open: boolean; onClose: () => void; year: number }) {
  const [url, setUrl] = useState<string | null>(null);
  const [recap, setRecap] = useState<Recap | null>(null);
  useEffect(() => {
    if (!open) return;
    let live = true;
    const r = yearRecap(store.all(), year);
    // the card uses the page's fonts: wait for them so the canvas does not fall back to a system font
    document.fonts.ready.then(() => { if (live) { setRecap(r); setUrl(draw(r).toDataURL('image/png')); } });
    return () => { live = false; };
  }, [open, year]);

  const save = async () => {
    if (!url) return;
    const name = `afterglow-${year}.png`;
    const file = new File([await (await fetch(url)).blob()], name, { type: 'image/png' });
    // phones: the share sheet (Save Image, Messages …); elsewhere a download
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: `My ${year} in Afterglow` }); } catch { /* closed */ }
      return;
    }
    Object.assign(document.createElement('a'), { href: url, download: name }).click();
    toast('Saved', name);
  };

  const alt = recap ? `Your ${year}: ${recap.episodes} episodes, ${recap.chapters} chapters, ${recap.movies} movies, ${recap.platinum} platinum.` : '';
  return (
    <Sheet open={open} onClose={onClose} title={`Your ${year}`}>
      <div className="mx-auto w-full max-w-[440px]">
        {url ? <img src={url} alt={alt} className="block w-full rounded-2xl shadow-[0_20px_50px_#000a]" />
          : <div className="skel aspect-[4/5] w-full rounded-2xl" />}
        <div className="mt-4 flex gap-2">
          <button type="button" className={cn(btn.primary, 'flex-1')} disabled={!url} onClick={save}>Save or share</button>
          <button type="button" className={btn.secondary} onClick={onClose}>Close</button>
        </div>
      </div>
    </Sheet>
  );
}

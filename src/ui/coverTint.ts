/**
 * The main colour of a cover, for the soft glow behind an item page's title. The cover is read through a
 * CORS copy (see three/corsImage); covers that cannot be read simply give no glow.
 */
import { useEffect, useState } from 'react';
import { loadCanvasImage } from '../three/corsImage';

const cache = new Map<string, string | null>();

/** Weighted average of the colourful pixels, then lifted to a glow-friendly brightness. */
function tintOf(img: HTMLImageElement): string | null {
  const c = document.createElement('canvas');
  c.width = c.height = 24;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return null;
  let data: Uint8ClampedArray;
  try { g.drawImage(img, 0, 0, 24, 24); data = g.getImageData(0, 0, 24, 24).data; } catch { return null; }
  let r = 0, gr = 0, b = 0, w = 0;
  for (let i = 0; i < data.length; i += 4) {
    const R = data[i], G = data[i + 1], B = data[i + 2];
    const max = Math.max(R, G, B), min = Math.min(R, G, B);
    const sat = max ? (max - min) / max : 0;
    const k = sat * sat * (max / 255); // colourful and not too dark counts most
    r += R * k; gr += G * k; b += B * k; w += k;
  }
  if (w < 4) return null; // a grey or black cover: no glow
  r /= w; gr /= w; b /= w;
  // to HSL, then a fixed lightness and enough saturation to read as a glow on the dark rooms
  const R = r / 255, G = gr / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B), d = max - min;
  let h = 0;
  if (d) h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  h = Math.round(((h * 60) + 360) % 360);
  const l = (max + min) / 2;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  return `hsl(${h} ${Math.round(Math.min(85, Math.max(45, s * 100)))}% 58%)`;
}

export function useCoverTint(url?: string | null): string | null {
  const [tint, setTint] = useState<string | null>(() => (url && cache.get(url)) || null);
  useEffect(() => {
    if (!url) { setTint(null); return; }
    if (cache.has(url)) { setTint(cache.get(url)!); return; }
    setTint(null);
    let live = true;
    loadCanvasImage(url, img => { const t = tintOf(img); cache.set(url, t); if (live) setTint(t); });
    return () => { live = false; };
  }, [url]);
  return tint;
}

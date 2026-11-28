/**
 * Images for 3D canvases. WebGL may only use an image when its host allows it (CORS). Many cover hosts do;
 * for the others the image is fetched through our own worker's /img route (shared with Nightshelf), which
 * returns it with the header. That route needs the sync key, so on a device without it those covers keep
 * their fallback (initials or a coloured tile).
 */
import { authHeader, workerUrl } from '../data/worker';

/** A copy of the URL for canvas use: cache-separated from the page's own <img> copies (those carry no CORS). */
const direct = (url: string) => (url.startsWith('data:') ? url : url + (url.includes('?') ? '&' : '?') + 'cors=1');

/** Loads an image that can be drawn into a canvas and read back; calls onLoad with it, or never if both ways fail. */
export function loadCanvasImage(url: string, onLoad: (img: HTMLImageElement) => void) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  let viaWorker = url.startsWith('data:') || !/^https:\/\//.test(url);
  img.onload = () => onLoad(img);
  img.onerror = async () => {
    if (viaWorker) return;
    viaWorker = true;
    const key = authHeader();
    if (!Object.keys(key).length) return;
    try {
      const r = await fetch(`${workerUrl()}/img?u=${encodeURIComponent(url)}`, { headers: key });
      if (!r.ok) return;
      img.src = URL.createObjectURL(await r.blob()); // same-origin blob: always readable
    } catch { /* offline: keep the fallback */ }
  };
  img.src = direct(url);
  return img;
}

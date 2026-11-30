import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { startSync } from './data/sync';
import { registerServiceWorker } from './pwa';
import { startNewsChecks } from './news';
import { startMissingCovers } from './data/covers';
import { setOnRateLimit } from './data/lookup';
import { cleanGamePlusOne } from './data/items';
import { toast } from './ui/kit';

// A page still open on an older version asks for lazy parts (3D house, trophy case, command menu)
// that a newer deploy removed. Reload once to pick up the current version; never loop (offline).
window.addEventListener('vite:preloadError', event => {
  const last = Number(sessionStorage.getItem('afterglow.reloadedAt') || 0);
  if (!navigator.onLine || Date.now() - last < 30_000) return;
  event.preventDefault();
  sessionStorage.setItem('afterglow.reloadedAt', String(Date.now()));
  location.reload();
});

// AniList allows only so many requests a minute; when it says wait, the search waits and tries again by
// itself. Say so, once, instead of looking stuck.
let busySaidAt = 0;
setOnRateLimit(seconds => {
  if (Date.now() - busySaidAt < 30_000) return;
  busySaidAt = Date.now();
  toast('AniList is busy', `Trying again in ${seconds} s, nothing to do`);
});

// tidy what the old "+1 trophy" button left in games (see items.ts)
cleanGamePlusOne();

startSync();
registerServiceWorker();
startNewsChecks();
startMissingCovers();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

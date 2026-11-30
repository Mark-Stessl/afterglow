import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { startSync } from './data/sync';
import { registerServiceWorker } from './pwa';
import { startNewsChecks } from './news';

// A page still open on an older version asks for lazy parts (3D house, trophy case, command menu)
// that a newer deploy removed. Reload once to pick up the current version; never loop (offline).
window.addEventListener('vite:preloadError', event => {
  const last = Number(sessionStorage.getItem('afterglow.reloadedAt') || 0);
  if (!navigator.onLine || Date.now() - last < 30_000) return;
  event.preventDefault();
  sessionStorage.setItem('afterglow.reloadedAt', String(Date.now()));
  location.reload();
});

startSync();
registerServiceWorker();
startNewsChecks();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

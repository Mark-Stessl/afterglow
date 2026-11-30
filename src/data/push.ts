/**
 * Push notifications for new episodes and chapters. Your server (worker/) checks the synced library
 * every 30 minutes and sends through Apple's or Google's push service; the service worker shows them
 * (pwa/sw.js). Needs sync, because the server checks the synced library. On iPhone and iPad it only
 * works from the home-screen app (iOS 16.4+), not in a Safari tab.
 */
import { enabled as syncEnabled } from './sync';
import { fail, workerFetch } from './worker';

export type PushState = 'unsupported' | 'needs-home-screen' | 'blocked' | 'off' | 'on';

const ios = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

async function registration() {
  if (!('serviceWorker' in navigator)) return null;
  return (await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL)) || null;
}

export async function pushState(): Promise<PushState> {
  if (ios() && !standalone()) return 'needs-home-screen';
  if (!('PushManager' in window) || !('Notification' in window) || !('serviceWorker' in navigator)) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  const reg = await registration();
  const sub = await reg?.pushManager.getSubscription();
  return sub ? 'on' : 'off';
}

/** The server's public key (base64url) as the bytes PushManager wants. */
export const keyBytes = (b64: string) => {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4));
  return Uint8Array.from(s, c => c.charCodeAt(0));
};

const deviceName = () => {
  const ua = navigator.userAgent;
  return ios() ? (/iPad/.test(ua) || navigator.maxTouchPoints > 1 && !/iPhone/.test(ua) ? 'iPad' : 'iPhone')
    : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Browser';
};

/** Ask for permission (needs a tap), subscribe this device and tell the server. */
export async function enablePush() {
  if (!syncEnabled()) throw fail('sync_off', 'Turn on sync first');
  const reg = await registration();
  if (!reg) throw fail('no_sw', 'Open the installed app once, then try again');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw fail('denied', 'Notifications are not allowed for Afterglow');
  const { publicKey } = await workerFetch<{ publicKey: string }>('/push/key');
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
  await workerFetch('/push/subscribe', { method: 'POST', body: { subscription: sub.toJSON(), device: deviceName(), lang: 'en', app: 'afterglow' } });
}

export async function disablePush() {
  const reg = await registration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await workerFetch('/push/unsubscribe', { method: 'POST', body: { endpoint: sub.endpoint } }).catch(() => {});
  await sub.unsubscribe();
}

/** A test notification to this device. */
export async function testPush() {
  const reg = await registration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) throw fail('off', 'Notifications are off on this device');
  return workerFetch<{ sent: number }>('/push/test', { method: 'POST', body: { endpoint: sub.endpoint } });
}

import { assetReturnTo } from './authReturn.mjs';

// Solo vive en la pestaña durante la navegación de Next desde la vista previa.
const lifetime = 15_000;
const cancelEvents = ['click', 'popstate', 'pagehide'];
let pending = null;

function clearIntent(event) {
  if (!pending) return;
  if (event?.type === 'click' && !event.target?.closest?.('a[href]')) return;
  clearTimeout(pending.timer);
  for (const type of cancelEvents) window.removeEventListener(type, clearIntent, true);
  pending = null;
}

export function rememberAssetDownloadIntent(pathname) {
  clearIntent();
  const path = assetReturnTo(pathname);
  if (!path || typeof window === 'undefined') return;

  pending = { path, expires: Date.now() + lifetime, timer: setTimeout(clearIntent, lifetime) };
  // onNavigate se ejecuta después de la captura del clic que inició esta navegación.
  for (const event of cancelEvents) window.addEventListener(event, clearIntent, true);
}

export function takeAssetDownloadIntent(pathname) {
  const intent = pending;
  clearIntent();
  return Boolean(intent && intent.expires > Date.now() && intent.path === assetReturnTo(pathname));
}

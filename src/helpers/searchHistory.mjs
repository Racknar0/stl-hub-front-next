// Las fichas y las páginas visitadas solo viven en memoria en esta pestaña.
// El historial del navegador recibe como máximo una clave opaca.
const visits = new Map();
const MAX_VISITS = 8;
const MAX_AGE = 30 * 60 * 1000;
const pendingAssets = new WeakMap();
let sequence = 0;

export function searchHref(params, isEn, pageIndex = 0) {
  const query = new URLSearchParams();
  for (const key of ['q', 'categories', 'tags', 'plan', 'order', 'is_ai_search', 'image_search']) {
    if (params[key]) query.set(key, params[key]);
  }
  if (Number.isSafeInteger(pageIndex) && pageIndex > 0) query.set('pageIndex', String(pageIndex));
  const suffix = query.toString();
  return (isEn ? '/en/search' : '/search') + (suffix ? '?' + suffix : '');
}

export function visualResults(items, order) {
  if (order !== 'downloads') return items;
  return [...items].sort((a, b) =>
    (Number(b.downloads) || 0) - (Number(a.downloads) || 0) || Number(b.id) - Number(a.id));
}

function entryKey(win) {
  return win.navigation?.currentEntry?.key || win.history.state?.stlSearchEntry;
}

function readVisit(key, userId) {
  const visit = visits.get(key);
  if (!visit || visit.userId !== userId || Date.now() - visit.savedAt > MAX_AGE) {
    visits.delete(key);
    return null;
  }
  return visit;
}

export function rememberSearch(win, userId, snapshot, destination) {
  pendingAssets.delete(win);
  const { pathname, search } = win.location;
  if (!/^\/(?:en\/)?search\/?$/.test(pathname)) return;
  let key = entryKey(win);
  if (!key) {
    key = String(Date.now()) + '-' + (++sequence);
    try { win.history.replaceState({ ...win.history.state, stlSearchEntry: key }, ''); }
    catch { return; }
  }
  visits.delete(key);
  visits.set(key, { ...snapshot, savedAt: Date.now(), userId, url: pathname + search, destination });
  if (visits.size > MAX_VISITS) visits.delete(visits.keys().next().value);
  if (!win.navigation?.currentEntry && destination && /^\/(?:en\/)?asset\/[^/?#]+\/?$/.test(destination)) {
    pendingAssets.set(win, { key, destination });
  }
}

export function previousSearch(win, userId, lang, imageItems) {
  const saved = readVisit(entryKey(win), userId);
  if (!saved || saved.url !== win.location.pathname + win.location.search ||
      saved.lang !== lang || saved.imageItems !== imageItems) return null;
  return saved;
}

// Sólo un clic local que sale de la búsqueda puede asociar la ficha a ella.
// Un enlace compartido o abierto en otra pestaña conserva su destino habitual.
export function searchBeforeAsset(win, userId) {
  const nav = win.navigation;
  const pendingAsset = pendingAssets.get(win);
  const key = nav?.currentEntry
    ? nav.entries()[nav.currentEntry.index - 1]?.key
    : win.history.state?.stlFromSearch || pendingAsset?.key;
  const saved = readVisit(key, userId);
  if (!saved || saved.destination !== win.location.pathname) return null;
  if (!nav?.currentEntry && !win.history.state?.stlFromSearch) {
    if (pendingAsset?.destination !== win.location.pathname) return null;
    try { win.history.replaceState({ ...win.history.state, stlFromSearch: key }, ''); }
    catch { return null; }
    pendingAssets.delete(win);
  }
  return saved.url;
}

// Si se giró el móvil, conservar la altura de la tarjeta, aunque cambie de fila.
export function restoredTop(saved, columns, rowHeight) {
  if (!saved) return 0;
  if (saved.columns === columns || saved.index == null) return saved.top;
  const change = Math.floor(saved.index / columns) - Math.floor(saved.index / saved.columns);
  return Math.max(0, saved.top + change * rowHeight);
}

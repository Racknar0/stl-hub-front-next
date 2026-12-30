import test from 'node:test';
import assert from 'node:assert/strict';
import {
  previousSearch, rememberSearch, restoredTop, searchBeforeAsset, searchHref, visualResults,
} from '../src/helpers/searchHistory.mjs';

const filters = {
  q: 'dragón & +llave', categories: 'anime,figuras', tags: 'dragón,v1', plan: 'free', is_ai_search: 'false',
};
const page = {
  page: 2, pages: { 2: { items: [{ id: 101 }] } }, top: 2257,
  columns: 4, index: 21, lang: 'es', eventId: 72,
};
const asset = '/asset/dragon';
const start = { pathname: '/search', search: '?q=dragon&pageIndex=2' };

function browser() {
  return {
    location: { ...start },
    history: {
      state: { nextFlag: true },
      replaceState(value) { this.state = value; },
    },
  };
}

test('Ordenar y paginar respetan la consulta original, sin copiar parámetros ajenos', () => {
  const sorted = searchHref({ ...filters, order: 'downloads', pageIndex: 4, token: 'omit' }, true);
  const [path, query] = sorted.split('?');
  assert.equal(path, '/en/search');
  assert.deepEqual(Object.fromEntries(new URLSearchParams(query)), { ...filters, order: 'downloads' });
  assert.equal(searchHref(filters, false, 3), searchHref(filters, false) + '&pageIndex=3');
  assert.equal(searchHref({}, false), '/search');
});

test('En imágenes se ordena una copia, sin perder el orden de similitud ni el filtro visual', () => {
  const items = [{ id: 1, downloads: 10 }, { id: 4, downloads: 20 }, { id: 6, downloads: 20 }];
  assert.deepEqual(visualResults(items, 'downloads').map(i => i.id), [6, 4, 1]);
  assert.deepEqual(visualResults(items, '').map(i => i.id), [1, 4, 6]);
  const url = searchHref({ image_search: 'true', order: 'downloads' }, false);
  assert.match(url, /image_search=true/);
});

test('Volver desde una ficha recupera resultados y posición sólo para la misma entrada y persona', () => {
  const win = browser();
  rememberSearch(win, 35, page, asset);
  const state = win.history.state;
  assert.equal(state.nextFlag, true);
  assert.deepEqual(Object.keys(state), ['nextFlag', 'stlSearchEntry']);
  win.location = { pathname: asset };
  win.history.state = {};
  assert.equal(searchBeforeAsset(win, 35), start.pathname + start.search);
  assert.equal(searchBeforeAsset(win, 35), start.pathname + start.search);
  win.location = start;
  assert.equal(previousSearch(win, 35, 'es'), null);
  win.history.state = state;
  const result = previousSearch(win, 35, 'es');
  assert.equal(result.page, page.page);
  assert.equal(result.top, page.top);
  assert.equal(result.eventId, page.eventId);
  assert.deepEqual(result.pages, page.pages);
  assert.equal(previousSearch(win, 35, 'en'), null);
  assert.equal(previousSearch(win, 35, 'es', []), null);
  assert.equal(previousSearch(win, 11, 'es'), null);
});

test('La clave de navegación distingue entradas de igual URL y sólo vincula el modelo seleccionado', () => {
  const win = browser();
  const entries = [{ key: 'one', index: 0 }, { key: 'two', index: 1 }, { key: 'three', index: 2 }];
  win.navigation = { entries: () => entries, currentEntry: entries[0] };
  rememberSearch(win, null, page, asset);
  win.navigation.currentEntry = entries[1];
  assert.equal(previousSearch(win, null, 'es'), null);
  win.location = { pathname: '/asset/otro' };
  assert.equal(searchBeforeAsset(win, null), null);
  win.location = { pathname: asset };
  assert.equal(searchBeforeAsset(win, null), start.pathname + start.search);
  win.navigation.currentEntry = entries[2];
  assert.equal(searchBeforeAsset(win, null), null);
  win.navigation.currentEntry = entries[0];
  win.location = { ...start, search: '?q=otro' };
  assert.equal(previousSearch(win, null, 'es'), null);
});

test('Una entrada directa al modelo y una ruta externa no crean una vuelta a otra búsqueda', () => {
  const win = browser();
  win.location = { pathname: '//otro.example', search: '?next=/' };
  rememberSearch(win, null, page, asset);
  win.location = { pathname: asset };
  assert.equal(searchBeforeAsset(win, null), null);
});

test('Conserva la posición de la tarjeta si al volver hay menos o más columnas', () => {
  assert.equal(restoredTop(page, 4, 460), 2257);
  assert.equal(restoredTop(page, 2, 460), 2257 + 5 * 460);
  assert.equal(restoredTop({ ...page, index: null }, 1, 460), 2257);
  assert.equal(restoredTop(null, 2, 460), 0);
});

test('Evita restaurar páginas antiguas y limita la cantidad de resultados retenidos', t => {
  const entries = Array.from({ length: 9 }, browser);
  entries.forEach(win => rememberSearch(win, null, page, asset));
  assert.equal(previousSearch(entries[0], null, 'es'), null);
  assert.equal(previousSearch(entries.at(-1), null, 'es').page, page.page);
  const later = Date.now() + 31 * 60 * 1000;
  t.mock.method(Date, 'now', () => later);
  assert.equal(previousSearch(entries.at(-1), null, 'es'), null);
});

test('La navegación sigue disponible aunque el navegador impida escribir historial', () => {
  const win = browser();
  win.history.replaceState = () => { throw new Error('unavailable'); };
  rememberSearch(win, null, page, asset);
  assert.equal(previousSearch(win, null, 'es'), null);
  win.location = { pathname: asset };
  assert.equal(searchBeforeAsset(win, null), null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { rememberAssetDownloadIntent, takeAssetDownloadIntent } from '../src/helpers/assetDownloadIntent.mjs';

test.beforeEach(() => { globalThis.window = new EventTarget(); });
test.afterEach(() => {
  takeAssetDownloadIntent(null);
  delete globalThis.window;
});

test('solo la llegada desde la vista previa activa el aviso una vez, en ambos idiomas', () => {
  for (const prefix of ['', '/en']) {
    const pathname = `${prefix}/asset/drag%C3%B3n`;
    assert.equal(takeAssetDownloadIntent(pathname), false);
    rememberAssetDownloadIntent(`${prefix}/asset/dragón`);
    assert.equal(takeAssetDownloadIntent(pathname), true);
    assert.equal(takeAssetDownloadIntent(pathname), false);
  }
});

test('otra ficha o idioma descarta el intento pendiente y no lo arrastra al volver', () => {
  for (const other of ['/asset/otro', '/en/asset/test', '/search']) {
    rememberAssetDownloadIntent('/asset/test');
    assert.equal(takeAssetDownloadIntent(other), false);
    assert.equal(takeAssetDownloadIntent('/asset/test'), false);
  }
});

test('otro enlace cancela la intención, pero tocar el indicador de carga no la pierde', () => {
  rememberAssetDownloadIntent('/asset/test');
  window.dispatchEvent(new Event('click'));
  assert.equal(takeAssetDownloadIntent('/asset/test'), true);
  rememberAssetDownloadIntent('/asset/test');
  window.closest = selector => selector === 'a[href]' ? {} : null;
  window.dispatchEvent(new Event('click'));
  assert.equal(takeAssetDownloadIntent('/asset/test'), false);
});

test('el historial o la salida de la página cancelan una navegación pendiente', () => {
  for (const event of ['popstate', 'pagehide']) {
    rememberAssetDownloadIntent('/asset/test');
    window.dispatchEvent(new Event(event));
    assert.equal(takeAssetDownloadIntent('/asset/test'), false);
  }
});

test('el intento caduca a los 15 segundos aunque el navegador suspenda los temporizadores', t => {
  let now = 0;
  t.mock.method(Date, 'now', () => now);
  rememberAssetDownloadIntent('/asset/test');
  now += 15_000;
  assert.equal(takeAssetDownloadIntent('/asset/test'), false);
});

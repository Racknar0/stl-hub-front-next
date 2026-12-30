import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assetReturnTo, authHref, rememberActivationAsset, safeReturnTo, takeActivationAsset,
} from '../src/helpers/authReturn.mjs';

test('El registro, el acceso y la recuperación conservan la misma ficha e idioma', () => {
  for (const prefix of ['', '/en']) {
    const asset = `${prefix}/asset/stl-dragon_flexi-3`;
    let path = `${asset}?utm_source=red#modelo`;
    for (const step of ['register', 'login', 'forgot-password', 'login', 'register']) {
      const href = authHref(`${prefix}/${step}`, path);
      assert.equal(href, `${prefix}/${step}?returnTo=${encodeURIComponent(asset)}`);
      path = new URLSearchParams(href.split('?')[1]).get('returnTo');
      assert.equal(assetReturnTo(path), asset);
    }
  }
  assert.equal(assetReturnTo('/asset/ni%C3%B1o/'), '/asset/ni%C3%B1o');
});

test('Conserva enlaces internos anteriores sin confundirlos con un modelo', () => {
  for (const path of ['/account', '/en/freebies', '/en/soporte?case=3&assetId=7']) {
    assert.equal(safeReturnTo(path), path);
    assert.equal(assetReturnTo(path), null);
  }
  assert.equal(authHref('/login', null), '/login');
});

test('Rechaza redirecciones externas y rutas ambiguas', () => {
  for (const path of [
    'https://example.org', '//example.org', '/\\example.org', 'javascript:alert(1)',
    '/asset/', '/asset/.', '/asset/../other', '/asset/%2F', '/asset/%252F',
    '/asset/%2e%2e', '/asset/%5c', '/asset/%00', '/asset/%', '/asset/a/b',
    '/login', '/register', ['/asset/a', '/asset/b'],
  ]) {
    assert.equal(safeReturnTo(path), null);
    assert.equal(authHref('/register', path), '/register');
  }
});

test('La activación recuerda la ficha una sola vez y solo para la misma cuenta', t => {
  const store = new Map();
  globalThis.window = { localStorage: {
    setItem: (key, value) => store.set(key, value),
    getItem: key => store.get(key) ?? null,
    removeItem: key => store.delete(key),
  } };
  t.after(() => { delete globalThis.window; });
  const asset = '/en/asset/test';
  rememberActivationAsset(1, asset);
  assert.equal(takeActivationAsset(1), asset);
  assert.equal(takeActivationAsset(1), null);
  rememberActivationAsset(1, asset);
  assert.equal(takeActivationAsset(2), null);
  rememberActivationAsset(1, asset);
  t.mock.method(Date, 'now', () => Number.MAX_SAFE_INTEGER);
  assert.equal(takeActivationAsset(1), null);
});

test('Si el navegador bloquea el almacenamiento se mantiene el flujo normal', () => {
  assert.doesNotThrow(() => rememberActivationAsset(1, '/asset/test'));
  assert.equal(takeActivationAsset(1), null);
});

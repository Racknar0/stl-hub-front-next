import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assetReturnTo, authHref, plansHref, plansReturnTo, registrationReturnTo, rememberActivationAsset, safeReturnTo, takeActivationAsset,
} from '../src/helpers/authReturn.mjs';

test('Los planes conservan la ficha en ambos idiomas y descartan parámetros de campaña', () => {
  for (const prefix of ['', '/en']) {
    const path = `${prefix}/asset/drag%C3%B3n-3d`;
    const href = plansHref(!!prefix, `${path}?utm_source=link#foto`);
    assert.equal(href, `${prefix}/suscripcion?returnTo=${encodeURIComponent(path)}`);
    const query = new URLSearchParams(href.split('?')[1]);
    assert.equal(assetReturnTo(query.get('returnTo')), path);
  }
});

test('Una compra directa o con destino ajeno a una ficha no hereda ningún modelo', () => {
  for (const source of [null, undefined, '/account', '/freebies', '/soporte', '//example.org', '/asset/%2F', ['/asset/a', '/asset/b']]) {
    assert.equal(plansHref(false, source), '/suscripcion');
    assert.equal(plansHref(true, source), '/en/suscripcion');
  }
});

test('Al iniciar sesión o registrarse se conserva la duración elegida con o sin ficha en ambos idiomas', () => {
  for (const prefix of ['', '/en']) {
    for (const plan of ['1m', '3m', '6m', '12m']) {
      for (const asset of [null, `${prefix}/asset/drag%C3%B3n`]) {
        const target = plansHref(!!prefix, asset, plan);
        assert.equal(target, `${prefix}/suscripcion?plan=${plan}` + (asset ? '&returnTo=' + encodeURIComponent(asset) : ''));
        assert.equal(safeReturnTo(target), target);
        assert.equal(registrationReturnTo(target), target);
        assert.equal(registrationReturnTo(target, true), asset);
        for (const step of ['login', 'register', 'forgot-password']) {
          const href = authHref(`${prefix}/${step}`, target);
          assert.equal(new URLSearchParams(href.split('?')[1]).get('returnTo'), target);
        }
      }
    }
    assert.equal(safeReturnTo(plansHref(!!prefix)), `${prefix}/suscripcion`);
    const modelOnly = plansHref(!!prefix, '/asset/dragon');
    assert.equal(safeReturnTo(modelOnly), modelOnly);
  }
});

test('La vuelta a planes acepta exclusivamente enlaces canónicos con una duración válida y una sola ficha', () => {
  for (const path of [
    '/suscripcion#precio', '/suscripcion/otra', '/suscripcion?', '/en/suscripcion?plan=30',
    '/suscripcion?plan=1m&plan=3m', '/suscripcion?plan=12m&importe=1',
    '/suscripcion?plan=1m&returnTo=%2Fasset%2Fa&returnTo=%2Fasset%2Fb',
    '/suscripcion?returnTo=%2Flogin', '/suscripcion?returnTo=%2Fsuscripcion%3Fplan%3D1m',
    '/suscripcion?returnTo=%2F%2Fexample.org', '/suscripcion?returnTo=%2Fasset%2Fa%3Fextra%3D1',
    '/suscripcion?plan=6m#x', '/suscripcion?returnTo=%2Fasset%2Ffoto%23galeria',
    '/en/suscripcion?plan=3m&returnTo=%2Fasset%2F%252F', ['/suscripcion?plan=1m'],
  ]) {
    assert.equal(plansReturnTo(path), null);
    assert.equal(safeReturnTo(path), null);
    assert.equal(authHref('/login', path), '/login');
  }
  assert.equal(plansHref(false, null, 'otro'), '/suscripcion');
  assert.equal(plansHref(true, '/login', '3m'), '/en/suscripcion?plan=3m');
});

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
  const chosen = plansHref(true, asset, '12m');
  rememberActivationAsset(1, chosen);
  assert.equal(takeActivationAsset(1), chosen);
  assert.equal(takeActivationAsset(1), null);
  rememberActivationAsset(1, chosen, true);
  assert.equal(takeActivationAsset(1), asset);
  rememberActivationAsset(1, chosen);
  assert.equal(takeActivationAsset(1, true), asset);
  rememberActivationAsset(1, asset);
  t.mock.method(Date, 'now', () => Number.MAX_SAFE_INTEGER);
  assert.equal(takeActivationAsset(1), null);
});

test('Si el navegador bloquea el almacenamiento se mantiene el flujo normal', () => {
  assert.doesNotThrow(() => rememberActivationAsset(1, '/asset/test'));
  assert.equal(takeActivationAsset(1), null);
});

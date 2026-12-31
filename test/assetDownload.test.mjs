import test from 'node:test';
import assert from 'node:assert/strict';
import { startAssetDownload } from '../src/helpers/assetDownload.mjs';

const link = 'https://example.invalid/file/model#private-part';

function fixture() {
  const events = [];
  const tab = {
    closed: false,
    set location(url) { events.push(['navigate', url]); },
    close() { this.closed = true; },
  };
  const options = {
    assetId: 48, isPremium: true, access: 'premium', hasSession: true,
    browser: {
      open: () => tab,
      location: { assign: url => events.push(['same_tab', url]) },
    },
    request: async () => ({ data: { ok: true, link } }),
    signal: (name, reason) => events.push([name, reason]),
    sendGTMEvent: event => events.push([event.event, event]),
  };
  return { events, tab, options };
}

test('sin sesión solo hay intención, sin abrir pestaña ni solicitar enlace', async () => {
  const { events, options } = fixture();
  options.hasSession = false;
  options.browser.open = () => events.push('opened');
  options.request = () => events.push('requested');
  assert.equal(await startAssetDownload(options), 'login_required');
  assert.deepEqual(events, [['download_click', 'premium']]);
});

test('al entrar desde la ficha, Premium conserva el bloqueo sin pestaña ni segundo clic', async () => {
  const { events, options } = fixture();
  const error = { response: { status: 403, data: { code: 'NO_SUB' } } };
  options.browser.open = () => events.push('tab');
  options.request = async () => { events.push('check'); throw error; };
  await assert.rejects(startAssetDownload({ ...options, resume: true, afterAuth: true }), err => err === error);
  assert.deepEqual(events, ['check']);
});

test('el alta retoma la descarga solo si el servidor concede el enlace y sin duplicar eventos', async () => {
  const { events, options } = fixture();
  options.request = async () => { events.push(['check']); return { data: { link } }; };
  options.browser.open = () => { events.push(['tab']); return null; };
  assert.equal(await startAssetDownload({ ...options, resume: true, afterAuth: true }), 'opened');
  assert.deepEqual(events.map(([name]) => name), ['check', 'tab', 'same_tab', 'download_opened', 'download_started']);
});

test('la autorización y la navegación preceden a ambos eventos de apertura, sin compartir el enlace', async () => {
  const { events, options, tab } = fixture();
  let grant;
  options.request = () => new Promise(resolve => { grant = resolve; });
  const pending = startAssetDownload(options);
  assert.deepEqual(events, [['download_click', 'premium']]);
  grant({ data: { ok: true, link } });
  assert.equal(await pending, 'opened');
  assert.deepEqual(events, [
    ['download_click', 'premium'], ['navigate', link], ['download_opened', 'premium'],
    ['download_started', { event: 'download_started', asset_id: 48, is_premium: true, download_stage: 'link_opened' }],
  ]);
  assert.equal(tab.closed, false);
});

test('sesión vencida, bloqueo premium, límite y error conservan la respuesta y cierran la pestaña vacía', async () => {
  for (const [status, code] of [[401], [403, 'NO_SUB'], [403, 'EXPIRED'], [403, 'DAILY_LIMIT_REACHED'], [500]]) {
    const { events, options, tab } = fixture();
    const error = { response: { status, data: { code } } };
    options.request = async () => { throw error; };
    await assert.rejects(startAssetDownload(options), err => err === error);
    assert.deepEqual(events, [['download_click', 'premium']]);
    assert.equal(tab.closed, true);
  }
});

test('retomar tras verificar vuelve a pedir permiso sin duplicar la intención de descarga', async () => {
  const pending = fixture();
  const error = { response: { status: 403, data: { code: 'VERIFICATION_REQUIRED' } } };
  pending.options.request = async () => { throw error; };
  await assert.rejects(startAssetDownload({ ...pending.options, resume: true }), err => err === error);
  assert.equal(pending.tab.closed, true);
  assert.deepEqual(pending.events, []);
  const verified = fixture();
  assert.equal(await startAssetDownload({ ...verified.options, resume: true }), 'opened');
  assert.deepEqual(verified.events.map(([name]) => name), ['navigate', 'download_opened', 'download_started']);
});

test('una respuesta inválida no genera aperturas', async () => {
  for (const data of [null, {}, { ok: false, link }, { link: '  ' }, { link: 'about:blank' }, { link: 99 }]) {
    const { events, options, tab } = fixture();
    options.request = async () => ({ data });
    assert.equal(await startAssetDownload(options), 'missing_link');
    assert.deepEqual(events, [['download_click', 'premium']]);
    assert.equal(tab.closed, true);
  }
});

test('si el usuario cierra la pestaña o el navegador rechaza la navegación no se emite apertura', async () => {
  for (const mode of ['closed', 'rejected', 'blocked']) {
    const { events, options, tab } = fixture();
    const fail = () => { throw new Error('blocked'); };
    if (mode === 'closed') tab.closed = true;
    if (mode === 'rejected') Object.defineProperty(tab, 'location', { set: fail });
    if (mode === 'blocked') options.browser = { open: () => null, location: { assign: fail } };
    assert.equal(await startAssetDownload(options), 'window_blocked');
    assert.deepEqual(events, [['download_click', 'premium']]);
  }
});

test('con ventanas emergentes desactivadas se puede abrir en la página actual', async () => {
  const { events, options } = fixture();
  options.browser.open = () => null;
  options.access = 'free';
  options.isPremium = false;
  assert.equal(await startAssetDownload(options), 'opened');
  assert.deepEqual(events.slice(0, 3), [['download_click', 'free'], ['same_tab', link], ['download_opened', 'free']]);
  assert.equal(events[3][1].is_premium, false);
});

test('ni el fallo de GTM ni el de la telemetría interna cancelan la apertura', async () => {
  for (const key of ['sendGTMEvent', 'signal']) {
    const { events, options, tab } = fixture();
    options[key] = () => { throw new Error('tracking disabled'); };
    assert.equal(await startAssetDownload(options), 'opened');
    assert.equal(tab.closed, false);
    assert.deepEqual(events.filter(([name]) => name === 'navigate'), [['navigate', link]]);
    assert.equal(events.at(-1)[0], key === 'signal' ? 'download_started' : 'download_opened');
  }
});

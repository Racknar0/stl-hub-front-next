import test from 'node:test';
import assert from 'node:assert/strict';
import { createModelSignals } from '../src/helpers/modelSignals.js';

function fixture(t) {
  const events = [];
  const signals = createModelSignals((name, props) => events.push({ name, ...props }));
  const oldGlobals = new Map();
  function stub(key, value) {
    oldGlobals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, value });
  }
  t.after(() => {
    for (const [key, descriptor] of oldGlobals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  stub('performance', { now: () => Date.now() });
  stub('window', new EventTarget());
  stub('document', Object.assign(new EventTarget(), {
    hidden: false, body: { classList: { contains: () => false } },
  }));
  let intersect;
  stub('IntersectionObserver', class {
    constructor(callback) { intersect = callback; }
    observe() {}
    unobserve() {}
  });
  const card = (surface, position) => {
    const props = signals.cardProps(42, surface, position);
    const node = { dataset: { surface, modelId: '42', position: String(position) }, isConnected: true };
    const detach = props.ref(node);
    return {
      detach,
      show: (ratio) => intersect([{ target: node, intersectionRatio: ratio, isIntersecting: ratio > 0 }]),
      click: (selector) => props.onClickCapture({
        currentTarget: node, target: { closest: (query) => query === selector },
      }),
    };
  };
  const hide = (value) => {
    document.hidden = value;
    document.dispatchEvent(new Event('visibilitychange'));
  };
  return { ...signals, events, hide, card, tick: (ms) => t.mock.timers.tick(ms) };
}

test('exige visibilidad continua, no duplica en un remonte virtual y guarda la posición', (t) => {
  const { events, card, hide, tick } = fixture(t);
  const result = card('search', 52);
  result.show(0.49);
  tick(1000);
  result.show(0.8);
  tick(600);
  hide(true);
  tick(3000);
  hide(false);
  tick(799);
  assert.equal(events.length, 0);
  tick(1);
  result.detach();
  const remount = card('search', 52);
  remount.show(1);
  tick(2000);
  remount.click();
  assert.deepEqual(events.map(e => [e.name, e.position]), [['model_impression', 52], ['search_result_click', 52]]);
  remount.detach();
});

test('separa etiquetas y galería de una apertura rápida de relacionados', (t) => {
  const { events, card } = fixture(t);
  const related = card('related', 1);
  related.click('.chip--link');
  related.click('.card-image-slider-nav');
  related.click();
  assert.deepEqual(events.map(e => e.name), ['gallery_interaction', 'model_impression', 'related_model_click']);
  related.detach();
});

test('la vista superior pausa el fondo, excluye pestaña oculta y limita la inactividad', (t) => {
  const { events, hide, tick, openView } = fixture(t);
  hide(true);
  const closeDetail = openView(20, 'detail');
  tick(10000);
  assert.equal(events.length, 0);
  hide(false);
  tick(2400);
  const closeModal = openView(42, 'modal');
  tick(50000);
  window.dispatchEvent(new Event('pointerdown'));
  tick(1000);
  closeModal();
  tick(1200);
  hide(true);
  tick(10000);
  closeDetail();
  assert.deepEqual(events.filter(e => e.name === 'model_view').map(e => e.assetId), [20, 42]);
  assert.deepEqual(events.filter(e => e.name === 'model_active_time').map(e => [e.assetId, e.durationMs]),
    [[20, 2400], [42, 31000], [20, 1200]]);
});

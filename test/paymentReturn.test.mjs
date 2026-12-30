import test from 'node:test';
import assert from 'node:assert/strict';
import {
  rememberPaymentAsset, confirmPaymentAsset, confirmedPayment, takePaymentReturn,
} from '../src/helpers/paymentReturn.mjs';

const paypal = { success: true, capture: { id: 'ORDER-1', status: 'COMPLETED' } };
const mp = { success: true, status: 'COMPLETED', paymentId: '1234', activated: false };
const active = { status: 'ACTIVE' };
const asset = '/en/asset/dragon';

function storage(t, blocked = false) {
  const saved = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const mock = {
    getItem: key => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
    removeItem: key => saved.delete(key),
  };
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    get() {
      if (blocked) throw new Error('Storage blocked');
      return mock;
    },
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'sessionStorage', previous);
    else delete globalThis.sessionStorage;
  });
  return saved;
}

test('PayPal vuelve a la ficha original solo tras captura y acceso activo, una vez', t => {
  storage(t);
  rememberPaymentAsset('paypal', 'ORDER-1', 7, asset + '?utm_source=red#galeria');
  assert.equal(confirmedPayment(7), null);
  confirmPaymentAsset('paypal', 'ORDER-1', paypal);
  const order = confirmedPayment(7);
  assert.equal(confirmedPayment(8), null);
  assert.equal(takePaymentReturn(8, order, active), null);
  assert.equal(takePaymentReturn(7, order, undefined), null);
  assert.equal(takePaymentReturn(7, order, { status: 'EXPIRED' }), null);
  assert.equal(takePaymentReturn(7, order, active).asset, asset);
  confirmPaymentAsset('paypal', 'ORDER-1', paypal);
  assert.equal(takePaymentReturn(7, order, active), null);
});

test('Mercado Pago pendiente puede confirmarse después del webhook, sin reactivar el plan', t => {
  storage(t);
  rememberPaymentAsset('mercadopago', 'pref-A', 3, '/asset/niño');
  for (const status of ['PENDING', 'REJECTED', 'CANCELLED']) {
    confirmPaymentAsset('mercadopago', 'pref-A', { ...mp, status });
    assert.equal(confirmedPayment(3), null);
  }
  confirmPaymentAsset('mercadopago', 'pref-A', mp);
  assert.equal(takePaymentReturn(3, confirmedPayment(3), active).asset, '/asset/ni%C3%B1o');
});

test('No acepta una captura de otra orden, otro proveedor ni un pago sin confirmar', t => {
  storage(t);
  rememberPaymentAsset('paypal', 'ORDER-1', 1, asset);
  confirmPaymentAsset('mercadopago', 'ORDER-1', mp);
  confirmPaymentAsset('paypal', 'ORDER-2', paypal);
  confirmPaymentAsset('paypal', 'ORDER-1', { ...paypal, success: false });
  confirmPaymentAsset('paypal', 'ORDER-1', { success: true, capture: { ...paypal.capture, id: 'ORDER-2' } });
  assert.equal(confirmedPayment(1), null);
  confirmPaymentAsset('paypal', 'ORDER-1', { success: true, alreadyProcessed: true });
  const order = confirmedPayment(1);
  assert.equal(order.asset, asset);
  rememberPaymentAsset('mercadopago', 'pref-B', 1, null);
  confirmPaymentAsset('mercadopago', 'pref-A', mp);
  assert.equal(confirmedPayment(1), null);
  confirmPaymentAsset('mercadopago', 'pref-B', mp);
  assert.equal(takePaymentReturn(1, order, active), null);
  assert.equal(takePaymentReturn(1, confirmedPayment(1), active).asset, null);
});

test('Solo admite rutas de ficha, incluso al leer de nuevo el almacenamiento', t => {
  const saved = storage(t);
  for (const path of [null, '//otro', '/account', '/asset/%2e%2e', '/payment-success', '/asset/test/otra']) {
    rememberPaymentAsset('paypal', 'ORDER-1', 2, path);
    confirmPaymentAsset('paypal', 'ORDER-1', paypal);
    assert.equal(takePaymentReturn(2, confirmedPayment(2), active).asset, null);
  }
  rememberPaymentAsset('paypal', 'ORDER-1', 2, asset);
  confirmPaymentAsset('paypal', 'ORDER-1', paypal);
  for (const [key, raw] of saved) saved.set(key, raw.replace(asset, 'https://otro.example'));
  assert.equal(takePaymentReturn(2, confirmedPayment(2), active).asset, null);
});

test('El intento y su confirmación caducan por separado', t => {
  storage(t);
  let now = 100;
  t.mock.method(Date, 'now', () => now);
  rememberPaymentAsset('paypal', 'ORDER-1', 1, asset);
  now += 3 * 60 * 60 * 1000;
  confirmPaymentAsset('paypal', 'ORDER-1', paypal);
  assert.equal(confirmedPayment(1), null);
  rememberPaymentAsset('paypal', 'ORDER-1', 1, asset);
  confirmPaymentAsset('paypal', 'ORDER-1', paypal);
  now += 11 * 60 * 1000;
  assert.equal(confirmedPayment(1), null);
});

test('El bloqueo del almacenamiento no interrumpe el pago', t => {
  storage(t, true);
  rememberPaymentAsset('paypal', 'ORDER-1', 1, asset);
  confirmPaymentAsset('paypal', 'ORDER-1', paypal);
  assert.equal(confirmedPayment(1), null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearPayPal, holdPayPal, paymentReference, pendingPayPal, recoveryResult,
} from '../src/helpers/paypalRecovery.mjs';

const order = {
  userId: 728, planId: '3m', assetPath: '/asset/dragon', attemptId: 1729, total: 18,
  orderID: 'PAYPALORDER0001', captureRequested: true,
};
const response = {
  orderID: order.orderID, planId: order.planId, attemptId: order.attemptId,
  success: true, activated: true, status: 'COMPLETED', capture: { id: order.orderID, status: 'COMPLETED' },
};

function storage(t, value) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
}

test('Guarda solo el plan, modelo y referencias de la compra. Descarta enlaces externos y datos ajenos', () => {
  const ref = paymentReference({ ...order, token: 'omit', assetPath: '/asset/dragon?src=social' });
  assert.deepEqual(ref, { ...order, userId: '728' });
  for (const assetPath of ['//otro.example', '/asset/%2Fotra', '/account', 'https://otro.example']) {
    assert.equal(paymentReference({ ...order, assetPath }).assetPath, null);
  }
  for (const change of [{ userId: null }, { orderID: '../a' }, { planId: 'otro' }]) {
    assert.equal(paymentReference({ ...order, ...change }), null);
  }
});

test('La orden sobrevive a una recarga, no cruza cuentas y solo se elimina por su ID', async t => {
  const data = new Map();
  storage(t, { getItem: key => data.get(key) ?? null, setItem: (k,v) => data.set(k,v), removeItem: k => data.delete(k) });
  const held = holdPayPal(order);
  const fresh = await import('../src/helpers/paypalRecovery.mjs?reload');
  assert.deepEqual(fresh.pendingPayPal(order.userId), held);
  assert.equal(fresh.pendingPayPal(777), null);
  assert.equal(fresh.holdPayPal({ ...order, captureRequested: false }).captureRequested, true);
  assert.deepEqual(fresh.holdPayPal({ ...order, orderID: 'NEWORDER' }), held);
  fresh.clearPayPal(order.userId, 'NEWORDER');
  assert.deepEqual(pendingPayPal(order.userId), held);
  fresh.clearPayPal(order.userId, order.orderID);
  assert.equal(pendingPayPal(order.userId), null);
});

test('Sin almacenamiento disponible, mantiene la protección mientras la página está abierta', t => {
  storage(t, null);
  const held = holdPayPal(order);
  assert.deepEqual(pendingPayPal(order.userId), held);
  clearPayPal(order.userId, order.orderID);
  assert.equal(pendingPayPal(order.userId), null);
});

test('Solo una respuesta de la misma orden con captura y activación permite volver al modelo', () => {
  assert.equal(recoveryResult(order, response), 'paid');
  for (const change of [{ orderID: 'OTHER' }, { attemptId: 75 }, { planId: '1m' },
    { activated: false }, { capture: null }, { capture: { ...response.capture, status: 'PENDING' } }]) {
    assert.equal(recoveryResult(order, { ...response, ...change }), 'review');
  }
});

test('Una respuesta ambigua no ofrece volver a pagar después de solicitar la captura', () => {
  const result = { ...response, activated: false, success: false, capture: null, canRetry: true };
  assert.equal(recoveryResult(order, { ...result, status: 'PENDING' }), 'pending');
  assert.equal(recoveryResult(order, { ...result, status: 'REJECTED' }), 'declined');
  assert.equal(recoveryResult(order, { ...result, status: 'CANCELLED' }), 'cancelled');
  const unapproved = { ...result, status: 'NOT_APPROVED' };
  assert.equal(recoveryResult(order, unapproved), 'review');
  assert.equal(recoveryResult({ ...order, captureRequested: false }, unapproved), 'error');
});

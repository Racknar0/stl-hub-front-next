import test from 'node:test';
import assert from 'node:assert/strict';
import { rememberPurchase, sendPendingPurchase } from '../src/helpers/purchaseReceipt.mjs';

function withStorage(t) {
  const saved = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: {
    getItem: key => saved.get(key),
    setItem: (key, data) => saved.set(key, data),
    removeItem: key => saved.delete(key),
  } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'sessionStorage', previous);
    else delete globalThis.sessionStorage;
  });
  return saved;
}

const paypal = { success: true, capture: { id: 'ORDER-1', status: 'COMPLETED' }, amount: 7, currency: 'USD' };
const mp = { success: true, paymentId: '98765', status: 'COMPLETED', currency: 'COP', amount: '29000' };

test('compra GTM solo tras confirmación y una vez por retorno', t => {
  withStorage(t);
  const events = [];
  const send = event => events.push(event);
  sendPendingPurchase(send);
  for (const data of [paypal, paypal, mp, mp]) {
    rememberPurchase(data, send);
    sendPendingPurchase(send);
    sendPendingPurchase(send);
  }
  assert.deepEqual(events.map(e => [e.event, e.transaction_id, e.currency, e.value]), [
    ['purchase', 'ORDER-1', 'USD', 7], ['purchase', '98765', 'COP', 29000],
  ]);
  for (const event of events) assert.equal(event.event_id, event.ecommerce.transaction_id);
});

test('sin compra para retornos pendientes, rechazados, duplicados o incompletos', t => {
  withStorage(t);
  const events = [];
  const send = e => events.push(e);
  for (const data of [{ ...mp, success: false }, { ...mp, status: 'PENDING' }, { ...paypal, alreadyProcessed: true },
    { ...paypal, sandbox: true }, { ...paypal, amount: 0 }, { ...mp, paymentId: null }, {}]) {
    rememberPurchase(data, send);
    sendPendingPurchase(send);
  }
  assert.equal(events.length, 0);
});

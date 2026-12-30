import test from 'node:test';
import assert from 'node:assert/strict';
import { createPayPalCheckout, captureOutcome } from '../src/components/common/PaypalButton/paypalCheckout.mjs';

const orderID = 'ORDER-TEST-01';
const planId = '3m';
const ids = { orderID, attemptId: 'server-01' };
const approved = {
    orderID, planId, success: true, activated: true, status: 'COMPLETED',
    capture: { id: orderID, status: 'COMPLETED' },
};

function setup(overrides = {}) {
    const calls = { created: [], orders: [], captured: [], tracked: [], processing: [], recovered: [], completed: [] };
    const checkout = createPayPalCheckout({
        planId, active: () => true, getAttempt: () => 'client-01',
        order: async id => { calls.orders.push(id); return { id: orderID, attemptId: ids.attemptId }; },
        created: id => calls.created.push(id),
        processing: info => calls.processing.push(info),
        capture: async id => { calls.captured.push(id); return approved; },
        track: (id, type) => calls.tracked.push([id, type]),
        recover: info => calls.recovered.push(info),
        complete: info => calls.completed.push(info),
        ...overrides,
    });
    return { checkout, calls };
}

test('PayPal: dos clics, dos solicitudes de orden y dos aprobaciones comparten una sola captura', async () => {
    const { checkout, calls } = setup();
    let blocked = 0;
    const click = () => checkout.onClick({}, { reject: () => blocked++ });
    click();
    click();
    assert.equal(blocked, 1);
    assert.deepEqual(await Promise.all([checkout.createOrder(), checkout.createOrder()]), [orderID, orderID]);
    const capture = checkout.onApprove({ orderID });
    checkout.onError();
    checkout.onCancel({ orderID });
    await Promise.all([capture, checkout.onApprove({ orderID })]);
    assert.deepEqual(calls, {
        orders: ['client-01'], created: [orderID], captured: [orderID],
        tracked: [['client-01', 'paypal_button_clicked'], [ids.attemptId, 'paypal_approved']],
        processing: [ids], recovered: [], completed: [{ ...ids, data: approved }],
    });
});

test('PayPal: cancelar antes de aprobar avisa una vez y descarta callbacks tardíos', async () => {
    const { checkout, calls } = setup();
    await checkout.createOrder();
    checkout.onCancel({});
    checkout.onError();
    await checkout.onApprove({ orderID });
    assert.deepEqual(calls.recovered, [{ ...ids, state: 'cancelled', captureRequested: false }]);
    assert.deepEqual(calls.tracked, [[ids.attemptId, 'paypal_cancelled']]);
    assert.equal(calls.captured.length, 0);
});

test('PayPal: un SDK inaccesible o un fallo al crear la orden permiten reintentar sin captura', async () => {
    for (const method of ['unavailable', 'onError', 'createOrder']) {
        const { checkout, calls } = setup({ order: async () => { throw new Error('offline'); } });
        if (method === 'createOrder') await assert.rejects(checkout.createOrder());
        else checkout[method]();
        checkout.onError();
        assert.deepEqual(calls.recovered, [{ orderID: null, attemptId: 'client-01', state: 'error', captureRequested: false }]);
        assert.deepEqual(calls.tracked, [['client-01', 'paypal_error']]);
        assert.equal(calls.captured.length, 0);
    }
});

test('PayPal: una orden incierta, ajena o que falla tras aprobarse solo se puede consultar', async () => {
    for (const method of ['onError', 'onCancel', 'onApprove', 'offline']) {
        const { checkout, calls } = setup({ capture: async () => { throw new Error('timeout'); } });
        await checkout.createOrder();
        if (method === 'offline') await checkout.onApprove({ orderID });
        else await checkout[method]({ orderID: 'other' });
        checkout.onCancel({ orderID });
        assert.deepEqual(calls.recovered, [{ ...ids, state: 'pending', captureRequested: method === 'offline' }]);
        assert.equal(calls.completed.length, 0);
    }
});

test('PayPal: solo el servidor habilita pagar de nuevo para la misma orden tras aprobar', async () => {
    const noCharge = { orderID, planId, success: false, canRetry: true, status: 'REJECTED' };
    for (const [status, state] of [['REJECTED', 'declined'], ['CANCELLED', 'cancelled'], ['NOT_APPROVED', 'pending']]) {
        const { checkout, calls } = setup({ capture: async () => ({ ...noCharge, status }) });
        await checkout.createOrder();
        await checkout.onApprove({ orderID });
        assert.deepEqual(calls.recovered, [{ ...ids, state, captureRequested: true }]);
        assert.equal(calls.completed.length, 0);
    }
    for (const data of [undefined, {}, { ...noCharge, orderID: 'other' }, { ...noCharge, planId: '12m' },
        { ...noCharge, canRetry: false }, { ...noCharge, status: 'REVIEW' }, { ...noCharge, status: 'PENDING' },
        { ...approved, activated: false }, { ...approved, orderID: 'other' }, { ...approved, capture: null },
        { ...approved, planId: undefined }, { ...noCharge, planId: null }]) {
        assert.equal(captureOutcome(data, orderID, planId), 'pending');
    }
    assert.equal(captureOutcome({ ...approved, alreadyProcessed: true }, orderID, planId), 'completed');
    const unopened = { ...noCharge, status: 'NOT_APPROVED' };
    assert.equal(captureOutcome(unopened, orderID, planId, false), 'error');
    assert.equal(captureOutcome(unopened, orderID, planId, true), 'pending');
    assert.equal(captureOutcome({ ...unopened, orderID: 'other' }, orderID, planId, false), 'pending');
});

test('PayPal: el padre puede impedir una segunda captura y el desmontaje evita efectos tardíos', async () => {
    let mounted = true;
    const stopped = setup({ processing: () => false });
    await stopped.checkout.createOrder();
    await stopped.checkout.onApprove({ orderID });
    assert.deepEqual(stopped.calls.captured, []);
    assert.deepEqual(stopped.calls.recovered, []);

    const closed = setup({ active: () => mounted });
    const order = closed.checkout.createOrder();
    mounted = false;
    await assert.rejects(order);
    assert.deepEqual(closed.calls.created, []);
    assert.deepEqual(closed.calls.recovered, []);
});

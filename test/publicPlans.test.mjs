import assert from 'node:assert/strict';
import test from 'node:test';
import { PLAN_TERMS, readPublicPlans } from '../src/helpers/publicPlans.mjs';

function catalog() {
    return {
        success: true,
        plans: [
            { id: '1m', name: '30', total: 9.99, monthly: 9.99, save: null },
            { id: '3m', name: '90', total: 18, monthly: 6, save: { amount: '$12' } },
            { id: '6m', name: '180', total: 33, monthly: 5.5, highlight: true },
            { id: '12m', name: '365', total: 49, monthly: 4.03 },
        ],
    };
}

test('el primer render solo dispone de plazos, sin precios ni ahorros provisionales', () => {
    assert.equal(PLAN_TERMS.length, 4);
    for (const plan of PLAN_TERMS) {
        for (const field of ['monthly', 'total', 'save']) assert.ok(!(field in plan));
    }
});

test('conserva los importes del servidor y el orden de los plazos, incluso al cambiar precios', () => {
    const response = catalog();
    response.plans.reverse();
    assert.deepEqual(readPublicPlans(response), catalog().plans);
    response.plans[3] = { id: '1m', name: '30', total: 7.25, monthly: 7.25 };
    assert.equal(readPublicPlans(response)[0].total, 7.25);
});

test('una respuesta incompleta, vacía, duplicada o con errores nunca habilita la compra', () => {
    const { plans } = catalog();
    for (const data of [null, {}, { success: false, plans }, { success: true, plans: [] },
        { success: true, plans: plans.slice(1) }, { success: true, plans: [...plans, plans[0]] },
        { success: true, plans: [null, ...plans.slice(1)] },
        { success: true, plans: [plans[1], ...plans.slice(1)] }]) {
        assert.equal(readPublicPlans(data), null);
    }
});

test('rechaza importes nulos, no numéricos, negativos o incoherentes con la duración', () => {
    for (const field of ['monthly', 'total']) {
        for (const value of [null, 0, -1, false, '', '5', {}, Infinity, NaN, 5]) {
            const data = catalog();
            data.plans[0][field] = value;
            assert.equal(readPublicPlans(data), null);
        }
    }
    for (const invalid of [{ name: '60' }, { id: 'unknown' }, { save: { amount: {} } }]) {
        const data = catalog();
        Object.assign(data.plans[2], invalid);
        assert.equal(readPublicPlans(data), null);
    }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { guestRegistrationExposure, guestRegistrationVariant } from '../src/helpers/guestRegistrationExperiment.mjs';

test('la versión v1 mantiene el grupo aunque se recargue la ficha o cambie la sesión', () => {
  // Fijar los resultados de v1 protege contra reasignaciones al cambiar el algoritmo.
  for (let i = 0; i < 10; i++) {
    const expected = 'BBBABABAAB'[i];
    assert.equal(guestRegistrationVariant('anonymous_' + i), expected);
    assert.equal(guestRegistrationVariant('anonymous_' + i), expected);
  }
});

test('los grupos se acercan al 50/50 incluso con identificadores muy parecidos', () => {
  for (const id of [
    i => 'anonymous_' + i,
    i => '00000000-0000-4000-8000-' + i.toString(16).padStart(12, '0'),
    i => 'id_' + (1798628400000 + i) + '_de9z0',
  ]) {
    const split = { A: 0, B: 0 };
    for (let i = 0; i < 10000; i++) split[guestRegistrationVariant(id(i))]++;
    assert.equal(split.A + split.B, 10000);
    assert.ok(Math.abs(split.A - 5000) < 200, 'A recibió ' + split.A + ' de 10000');
  }
});

test('sin identificación válida o sin modelo no se genera telemetría', () => {
  for (const value of [null, undefined, '', 'corto', 90000001, 'a'.repeat(65), 'no@correo.com']) {
    const variant = guestRegistrationVariant(value);
    assert.equal(variant, null);
    assert.equal(guestRegistrationExposure(variant, 1, '/asset/x', assert.fail), null);
  }
  for (const assetId of [undefined, 0, -1, 1.25, 'incorrecto']) {
    assert.equal(guestRegistrationExposure('A', assetId, '/asset/x', assert.fail), null);
  }
});

test('una sola vista por montaje real del portal, incluidas reconexiones de StrictMode', () => {
  for (const [variant, reason] of [['A', 'guest_a_v1'], ['B', 'guest_b_v1'], ['inline', 'guest_inline_v2']]) {
    const events = [];
    const expose = guestRegistrationExposure(variant, '42', '/en/asset/flexi', (...args) => events.push(args));
    const node = { ownerDocument: new EventTarget(), isConnected: true };
    assert.equal(events.length, 0);
    const cleanup = expose(node);
    cleanup();
    expose(node);
    expose(null);
    assert.deepEqual(events, [['guest_registration_view', {
      assetId: 42,
      surface: 'detail',
      reason,
      returnTo: '/en/asset/flexi',
    }]]);
  }
});

test('un diálogo oculto solo cuenta al volver a primer plano y si sigue abierto', () => {
  const ownerDocument = Object.assign(new EventTarget(), { hidden: true });
  const node = { ownerDocument, isConnected: true };
  const closed = guestRegistrationExposure('A', 15, '/asset/dragon', assert.fail);
  const unmount = closed(node);
  unmount();
  let count = 0;
  const current = guestRegistrationExposure('A', 15, '/asset/dragon', () => count++);
  current(node);
  ownerDocument.dispatchEvent(new Event('visibilitychange'));
  assert.equal(count, 0);
  ownerDocument.hidden = false;
  ownerDocument.dispatchEvent(new Event('visibilitychange'));
  ownerDocument.dispatchEvent(new Event('visibilitychange'));
  assert.equal(count, 1);
});

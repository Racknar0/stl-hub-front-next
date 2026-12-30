import test from 'node:test';
import assert from 'node:assert/strict';
import { contextForConversion } from '../src/helpers/conversionContext.mjs';
import { plansHref } from '../src/helpers/authReturn.mjs';

const ctx = { sessionId: 'session_123', journeyId: 'journey_123', originAssetId: 11, intentAssetId: 13 };

test('solo transmite el slug de la ficha de destino al registrarse o comprar', () => {
  for (const path of ['/asset/drag%C3%B3n?utm_source=prueba', plansHref(true, '/en/asset/dragón', '3m')]) {
    assert.deepEqual(contextForConversion(ctx, path), { ...ctx, intentAssetId: null, intentAssetSlug: 'dragón' });
  }
  assert.equal(ctx.intentAssetId, 13);
});

test('una compra genérica o un destino inválido no hereda el bloqueo anterior', () => {
  for (const path of [null, '/account', '/suscripcion?plan=3m', '/asset/%', '/asset/abc%2Fxyz',
    'https://example.org/asset/1', '/suscripcion?returnTo=%2Fasset%2Funo&returnTo=%2Fasset%2Fdos']) {
    assert.deepEqual(contextForConversion(ctx, path), { ...ctx, intentAssetId: null, intentAssetSlug: null });
  }
  assert.deepEqual(contextForConversion({}, '/asset/modelo'), {});
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { guestStartAsset, nextJourney, rememberGuestView } from '../src/helpers/commerceJourney.js';

test('vincula el inicio con la ficha del invitado, también al volver a cargar la página de registro', () => {
  const returnTo = '/en/asset/flexi-3';
  const view = rememberGuestView(nextJourney(null, 's1', null, () => 'journey1'),
    { assetId: 89, returnTo: returnTo + '?utm_campaign=ignored' });
  assert.equal(view.intentAssetId, null);
  assert.deepEqual(view.guestView, { path: returnTo, assetId: 89 });
  const restored = nextJourney(JSON.parse(JSON.stringify(view)), 's1', null, () => 'journey2');
  const email = { returnTo, surface: 'register', reason: 'email' };
  assert.equal(guestStartAsset(restored, email), 89);
  assert.equal(guestStartAsset(restored, { ...email, reason: 'google' }), 89);
  assert.equal(guestStartAsset(restored, { returnTo, surface: 'detail', reason: 'google' }), 89);
  assert.equal(guestStartAsset(restored, { returnTo, surface: 'detail', reason: 'email' }), 89);
  assert.equal(guestStartAsset(restored, { returnTo: '/asset/other', surface: 'detail', reason: 'email' }), undefined);
  for (const other of [null, '/en/asset/other', '/en/suscripcion?returnTo=%2Fen%2Fasset%2Fflexi-3', 'https://invalid.example']) {
    assert.equal(guestStartAsset(restored, { ...email, returnTo: other }), undefined);
  }
  assert.equal(guestStartAsset(restored, { ...email, surface: 'login' }), undefined);
  assert.equal(guestStartAsset(nextJourney(restored, 's2', null, () => 'j2'), email), undefined);
  assert.equal(guestStartAsset(nextJourney(restored, 's1', 'reel-7', () => 'j3'), email), undefined);
});

test('atribuye la primera ficha y el último bloqueo sin confundir impresiones con intención', () => {
  let n = 0;
  const visit = (prev, name, id, campaign = null, session = 's1') =>
    nextJourney(prev, session, campaign, () => 'j' + ++n, name, id);
  const first = visit(null, 'model_impression', 35, 'reel_113');
  assert.equal(first.originAssetId, null);
  const opened = visit(first, 'model_view', 62);
  const blocked = visit(opened, 'premium_blocked', 110);
  const plan = visit(blocked, 'plan_selected');
  assert.equal(plan.originAssetId, 62);
  assert.equal(plan.intentAssetId, 110);
  assert.equal(plan.journeyId, first.journeyId);
  assert.equal(plan.reelId, 113);
  assert.equal(opened.intentAssetId, null);
  const other = visit(plan, 'model_click', 15, 'reel-99');
  assert.equal(other.reelId, 99);
  assert.notEqual(other.journeyId, first.journeyId);
  assert.equal(other.intentAssetId, null);
  const expired = visit(other, 'pricing_view', null, null, 's2');
  assert.equal(expired.originAssetId, null);
  assert.equal(expired.reelId, null);
});

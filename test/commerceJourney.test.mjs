import test from 'node:test';
import assert from 'node:assert/strict';
import { nextJourney } from '../src/helpers/commerceJourney.js';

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

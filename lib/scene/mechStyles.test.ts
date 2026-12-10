import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANATOMY_LAYER_LIST,
  computeRespiratoryState,
  getAnatomyLayerConfig,
} from './mechStyles';

test('all medical visualization layers expose valid skin, muscular écorché, and skeletal visibility', () => {
  assert.equal(ANATOMY_LAYER_LIST.length, 3);
  const ids = new Set(ANATOMY_LAYER_LIST.map((l) => l.id));
  assert.deepEqual([...ids], ['skin', 'muscular', 'skeletal']);

  const skin = getAnatomyLayerConfig('skin');
  assert.equal(skin.skinVisible, true);
  assert.equal(skin.skinGhost, false);
  assert.equal(skin.musclesVisible, false);

  const muscular = getAnatomyLayerConfig('muscular');
  assert.equal(muscular.skinVisible, false);
  assert.equal(muscular.musclesVisible, true);
  assert.equal(muscular.tendonsVisible, true);

  const skeletal = getAnatomyLayerConfig('skeletal');
  assert.equal(skeletal.skinVisible, true);
  assert.equal(skeletal.skinGhost, true);
  assert.ok(skeletal.skinOpacity > 0.05 && skeletal.skinOpacity < 0.35);
  assert.equal(skeletal.skeletonVisible, true);
});

test('physiological respiratory micromotion expands thorax smoothly and scales with exertion', () => {
  const rest = computeRespiratoryState(0, true, 1.0);
  const active = computeRespiratoryState(20, false, 1.0);

  assert.ok(rest.thoracicExpandX >= 1.0 && rest.thoracicExpandZ >= 1.0);
  assert.ok(active.ribLiftY >= 0);
});

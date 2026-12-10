import test from 'node:test';
import assert from 'node:assert/strict';
import { HUMAN_ANATOMY_PROPORTIONS, computeAnatomyMetrics } from './mechProportions';

test('clinical adult human proportions match 7.5-8.0 head canon with grounded plantar soles', () => {
  const m = computeAnatomyMetrics(HUMAN_ANATOMY_PROPORTIONS);

  // Standard clinical adult human stature: ~7.5 to 8.0 heads tall
  assert.ok(
    m.headToBodyRatio >= 7.3 && m.headToBodyRatio <= 8.2,
    `expected human head ratio 7.3..8.2, got ${m.headToBodyRatio.toFixed(2)}`,
  );

  // Natural anatomical leg proportion (greater trochanter at ~49%..54% of height)
  assert.ok(
    m.legToBodyRatio >= 0.49 && m.legToBodyRatio <= 0.54,
    `expected natural leg ratio 0.49..0.54, got ${m.legToBodyRatio.toFixed(3)}`,
  );

  // Soles sit flush at y = 0.00
  assert.ok(Math.abs(m.soleWorldY) < 0.02, `expected sole at y=0, got ${m.soleWorldY}`);

  // Balanced natural adult shoulder-to-hip span
  assert.ok(m.shoulderToHipWidthRatio >= 1.75 && m.shoulderToHipWidthRatio <= 2.3);
});

test('arm length places elbow near waist/umbilicus and fingertips naturally at upper-mid thigh', () => {
  const m = computeAnatomyMetrics(HUMAN_ANATOMY_PROPORTIONS);

  assert.ok(
    m.elbowWorldY >= HUMAN_ANATOMY_PROPORTIONS.pelvisCenterY &&
      m.elbowWorldY <= HUMAN_ANATOMY_PROPORTIONS.pelvisCenterY + 1.8,
    `elbow y=${m.elbowWorldY} should sit near waist/umbilicus`,
  );

  assert.ok(
    m.fingertipWorldY > m.kneeWorldY + 1.0 &&
      m.fingertipWorldY < HUMAN_ANATOMY_PROPORTIONS.hipY - 1.8,
    `fingertips y=${m.fingertipWorldY} should rest at upper-mid thigh above knee y=${m.kneeWorldY}`,
  );
});

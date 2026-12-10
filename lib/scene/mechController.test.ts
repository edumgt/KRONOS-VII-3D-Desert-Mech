import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STUDIO_ARENA_RADIUS,
  createEmptyInput,
  createInitialHumanState,
  stepHumanKinematics,
} from './mechController';

const flatStudioFloor = () => 0;

test('walking forward moves human subject along yaw, cycles gait walkPhase, and remains grounded', () => {
  const state = createInitialHumanState();
  const input = createEmptyInput();
  input.forward = true;

  for (let i = 0; i < 40; i++) {
    stepHumanKinematics(state, input, 0.05, flatStudioFloor);
  }

  assert.ok(state.z > 8, `expected subject to walk forward (+z), got z=${state.z}`);
  assert.ok(state.walkPhase > 1.0, `expected walkPhase to advance, got ${state.walkPhase}`);
  assert.equal(state.grounded, true);
  assert.ok(Math.abs(state.y) < 0.02);
});

test('jump input launches subject vertically and lands smoothly on y=0 studio floor', () => {
  const state = createInitialHumanState();
  const input = createEmptyInput();
  input.jump = true;

  stepHumanKinematics(state, input, 0.05, flatStudioFloor);
  assert.equal(state.grounded, false);
  assert.ok(state.y > 0.2, `expected y > 0.2 after jump, got ${state.y}`);

  input.jump = false;
  for (let i = 0; i < 40; i++) {
    stepHumanKinematics(state, input, 0.05, flatStudioFloor);
  }

  assert.equal(state.grounded, true);
  assert.ok(Math.abs(state.y) < 0.02);
});

test('upper and lower limb flexion inputs articulate anatomical joints and settle cleanly on release', () => {
  const state = createInitialHumanState();
  const input = createEmptyInput();
  input.raiseLeftArm = true;
  input.reachRightArm = true;
  input.flexLeftLeg = true;

  for (let i = 0; i < 20; i++) {
    stepHumanKinematics(state, input, 0.05, flatStudioFloor);
  }

  assert.ok(state.leftShoulderPitch < -1.2, `expected left shoulder flexion, got ${state.leftShoulderPitch}`);
  assert.ok(state.rightShoulderPitch < -1.1, `expected right arm reach, got ${state.rightShoulderPitch}`);
  assert.ok(state.leftHipPitch < -0.7 && state.leftKneePitch > 0.7);

  input.raiseLeftArm = false;
  input.reachRightArm = false;
  input.flexLeftLeg = false;
  for (let i = 0; i < 40; i++) {
    stepHumanKinematics(state, input, 0.05, flatStudioFloor);
  }

  assert.ok(Math.abs(state.leftShoulderPitch) < 0.15);
  assert.ok(Math.abs(state.rightShoulderPitch) < 0.15);
  assert.ok(Math.abs(state.leftHipPitch) < 0.15);
  assert.ok(Math.abs(state.leftKneePitch) < 0.15);
});

test('subject movement stays within calibrated studio platform radius', () => {
  const state = createInitialHumanState();
  state.z = STUDIO_ARENA_RADIUS - 0.5;
  const input = createEmptyInput();
  input.forward = true;
  input.sprint = true;

  for (let i = 0; i < 40; i++) {
    stepHumanKinematics(state, input, 0.05, flatStudioFloor);
  }

  const r = Math.hypot(state.x, state.z);
  assert.ok(r <= STUDIO_ARENA_RADIUS + 1e-6);
});

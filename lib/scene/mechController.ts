/**
 * Pure biomechanical locomotion & joint articulation controller for clinical human movement study.
 * Scale: 1 world unit = 10 cm (17.8u = 178 cm).
 */

export interface AnatomyInputState {
  forward: boolean; // W / ArrowUp
  backward: boolean; // S / ArrowDown
  turnLeft: boolean; // A / ArrowLeft
  turnRight: boolean; // D / ArrowRight
  jump: boolean; // Space
  sprint: boolean; // Shift
  crouch: boolean; // Ctrl / X
  raiseLeftArm: boolean; // Q (Shoulder Abduction/Flexion)
  raiseRightArm: boolean; // E
  reachLeftArm: boolean; // Z (Anterior Reach)
  reachRightArm: boolean; // C
  flexLeftLeg: boolean; // 1 (Hip & Knee Flexion)
  flexRightLeg: boolean; // 2
}

export interface HumanSimulationState {
  x: number;
  y: number;
  z: number;
  vy: number;
  yaw: number;
  grounded: boolean;
  landingImpact: number; // 0..1 knee absorption on touchdown
  walkPhase: number;
  moveSpeed: number; // world units/s (10 u/s = 1.0 m/s)
  turnRate: number; // rad/s

  // Articulated anatomical joint angles (radians)
  leftShoulderPitch: number;
  leftShoulderRoll: number;
  leftElbowPitch: number;
  rightShoulderPitch: number;
  rightShoulderRoll: number;
  rightElbowPitch: number;

  leftHipPitch: number;
  leftKneePitch: number;
  rightHipPitch: number;
  rightKneePitch: number;

  torsoPitch: number;
  torsoYaw: number;
  headYaw: number;
}

export const STUDIO_ARENA_RADIUS = 22.0; // Stay comfortably on the calibrated studio platform
export const HUMAN_GRAVITY = 98.0; // 9.8 m/s^2 in decimeters/s^2
export const HUMAN_JUMP_VELOCITY = 32.0; // ~0.52m physiological vertical leap

export function createEmptyInput(): AnatomyInputState {
  return {
    forward: false,
    backward: false,
    turnLeft: false,
    turnRight: false,
    jump: false,
    sprint: false,
    crouch: false,
    raiseLeftArm: false,
    raiseRightArm: false,
    reachLeftArm: false,
    reachRightArm: false,
    flexLeftLeg: false,
    flexRightLeg: false,
  };
}

export function createInitialHumanState(): HumanSimulationState {
  return {
    x: 0,
    y: 0,
    z: 0,
    vy: 0,
    yaw: 0,
    grounded: true,
    landingImpact: 0,
    walkPhase: 0,
    moveSpeed: 0,
    turnRate: 0,
    leftShoulderPitch: 0,
    leftShoulderRoll: 0,
    leftElbowPitch: 0,
    rightShoulderPitch: 0,
    rightShoulderRoll: 0,
    rightElbowPitch: 0,
    leftHipPitch: 0,
    leftKneePitch: 0,
    rightHipPitch: 0,
    rightKneePitch: 0,
    torsoPitch: 0,
    torsoYaw: 0,
    headYaw: 0,
  };
}

function dampValue(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function stepHumanKinematics(
  state: HumanSimulationState,
  input: AnatomyInputState,
  deltaSec: number,
  floorHeightFn: (x: number, z: number) => number,
): HumanSimulationState {
  const dt = Math.min(Math.max(deltaSec, 0), 0.1);

  // 1. Yaw Turning (A / D)
  const turnInput = (input.turnLeft ? 1 : 0) - (input.turnRight ? 1 : 0);
  const maxTurnSpeed = input.sprint ? 2.2 : 1.5;
  const targetTurnRate = turnInput * maxTurnSpeed;
  state.turnRate = dampValue(state.turnRate, targetTurnRate, 10.0, dt);
  state.yaw += state.turnRate * dt;

  // 2. Forward / Backward Human Gait Velocity (W / S + Shift jog)
  const moveInput = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
  const maxWalkSpeed = input.sprint ? 22.0 : 12.5; // 1.25 m/s walk, 2.2 m/s jog
  const targetSpeed = moveInput * maxWalkSpeed * (input.crouch ? 0.55 : 1.0);
  state.moveSpeed = dampValue(state.moveSpeed, targetSpeed, 8.5, dt);

  const dirX = Math.sin(state.yaw);
  const dirZ = Math.cos(state.yaw);
  state.x += dirX * state.moveSpeed * dt;
  state.z += dirZ * state.moveSpeed * dt;

  // Keep inside circular examination stage
  const radialDist = Math.hypot(state.x, state.z);
  if (radialDist > STUDIO_ARENA_RADIUS) {
    const scale = STUDIO_ARENA_RADIUS / radialDist;
    state.x *= scale;
    state.z *= scale;
  }

  // 3. Vertical Grounding & Physiological Jump (Space)
  const groundY = floorHeightFn(state.x, state.z);

  if (input.jump && state.grounded) {
    state.vy = HUMAN_JUMP_VELOCITY * (input.sprint ? 1.12 : 1.0);
    state.grounded = false;
  }

  state.vy -= HUMAN_GRAVITY * dt;
  state.y += state.vy * dt;

  if (state.y <= groundY) {
    if (!state.grounded && state.vy < -12) {
      state.landingImpact = Math.min(1, Math.abs(state.vy) / 38);
    }
    state.y = groundY;
    state.vy = 0;
    state.grounded = true;
  } else if (state.y > groundY + 0.05) {
    state.grounded = false;
  }

  state.landingImpact = dampValue(state.landingImpact, 0, 9.0, dt);

  // 4. Natural Human Bipedal Gait Cycle
  const absSpeed = Math.abs(state.moveSpeed);
  const isWalking = state.grounded && (absSpeed > 0.35 || Math.abs(state.turnRate) > 0.15);
  if (isWalking) {
    const strideFreq = (absSpeed / 12.5) * 5.2 + Math.abs(state.turnRate) * 2.0;
    const dirSign = state.moveSpeed >= -0.1 ? 1 : -1;
    state.walkPhase += strideFreq * dirSign * dt;
  } else {
    const nearestNeutral = Math.round(state.walkPhase / Math.PI) * Math.PI;
    state.walkPhase = dampValue(state.walkPhase, nearestNeutral, 7.5, dt);
  }

  const walkBlend = state.grounded
    ? Math.min(1, absSpeed / 7.5 + Math.abs(state.turnRate) * 0.35)
    : 0;
  const sinPhase = Math.sin(state.walkPhase);

  // 5. Lower Limb Target Angles (Gait, Squat, Hip/Knee Flexion)
  let targetLHip = sinPhase * 0.4 * walkBlend;
  let targetLKnee = Math.max(0, -sinPhase) * 0.56 * walkBlend;
  let targetRHip = -sinPhase * 0.4 * walkBlend;
  let targetRKnee = Math.max(0, sinPhase) * 0.56 * walkBlend;

  if (!state.grounded) {
    targetLHip = -0.26;
    targetLKnee = 0.48;
    targetRHip = -0.2;
    targetRKnee = 0.38;
  } else if (input.crouch || state.landingImpact > 0.06) {
    const crouchAmt = input.crouch ? 0.58 : state.landingImpact * 0.42;
    targetLHip -= crouchAmt * 0.72;
    targetLKnee += crouchAmt * 1.28;
    targetRHip -= crouchAmt * 0.72;
    targetRKnee += crouchAmt * 1.28;
  }

  if (input.flexLeftLeg) {
    targetLHip = -1.08;
    targetLKnee = 1.22;
  }
  if (input.flexRightLeg) {
    targetRHip = -1.08;
    targetRKnee = 1.22;
  }

  // 6. Upper Limb Target Angles (Contralateral Arm Swing, Elevation Q/E, Anterior Reach Z/C)
  let targetLShoulderPitch = -sinPhase * 0.3 * walkBlend;
  let targetLShoulderRoll = input.sprint && absSpeed > 3 ? 0.1 : 0;
  let targetLElbow = -0.16 * walkBlend - Math.max(0, sinPhase) * 0.24 * walkBlend;

  let targetRShoulderPitch = sinPhase * 0.3 * walkBlend;
  let targetRShoulderRoll = input.sprint && absSpeed > 3 ? -0.1 : 0;
  let targetRElbow = -0.16 * walkBlend - Math.max(0, -sinPhase) * 0.24 * walkBlend;

  if (!state.grounded) {
    targetLShoulderPitch = -0.45;
    targetLShoulderRoll = 0.2;
    targetLElbow = -0.42;
    targetRShoulderPitch = -0.45;
    targetRShoulderRoll = -0.2;
    targetRElbow = -0.42;
  }

  if (input.raiseLeftArm) {
    targetLShoulderPitch = -1.48;
    targetLShoulderRoll = 0.28;
    targetLElbow = -0.35;
  }
  if (input.raiseRightArm) {
    targetRShoulderPitch = -1.48;
    targetRShoulderRoll = -0.28;
    targetRElbow = -0.35;
  }
  if (input.reachLeftArm) {
    targetLShoulderPitch = -1.42;
    targetLShoulderRoll = -0.12;
    targetLElbow = -0.18;
  }
  if (input.reachRightArm) {
    targetRShoulderPitch = -1.42;
    targetRShoulderRoll = 0.12;
    targetRElbow = -0.18;
  }

  // 7. Thoracic Counter-Rotation & Spine Alignment
  let targetTorsoPitch = (state.moveSpeed / 22.0) * 0.09 + (input.crouch ? 0.22 : 0);
  if (state.landingImpact > 0.06) targetTorsoPitch += state.landingImpact * 0.14;

  let targetTorsoYaw = -sinPhase * 0.055 * walkBlend;
  if (input.reachLeftArm && !input.reachRightArm) targetTorsoYaw -= 0.15;
  if (input.reachRightArm && !input.reachLeftArm) targetTorsoYaw += 0.15;

  const targetHeadYaw = state.turnRate * 0.18;

  const jSpeed = 12.0;
  state.leftShoulderPitch = dampValue(state.leftShoulderPitch, targetLShoulderPitch, jSpeed, dt);
  state.leftShoulderRoll = dampValue(state.leftShoulderRoll, targetLShoulderRoll, jSpeed, dt);
  state.leftElbowPitch = dampValue(state.leftElbowPitch, targetLElbow, jSpeed, dt);

  state.rightShoulderPitch = dampValue(state.rightShoulderPitch, targetRShoulderPitch, jSpeed, dt);
  state.rightShoulderRoll = dampValue(state.rightShoulderRoll, targetRShoulderRoll, jSpeed, dt);
  state.rightElbowPitch = dampValue(state.rightElbowPitch, targetRElbow, jSpeed, dt);

  state.leftHipPitch = dampValue(state.leftHipPitch, targetLHip, jSpeed, dt);
  state.leftKneePitch = dampValue(state.leftKneePitch, targetLKnee, jSpeed, dt);
  state.rightHipPitch = dampValue(state.rightHipPitch, targetRHip, jSpeed, dt);
  state.rightKneePitch = dampValue(state.rightKneePitch, targetRKnee, jSpeed, dt);

  state.torsoPitch = dampValue(state.torsoPitch, targetTorsoPitch, 9.0, dt);
  state.torsoYaw = dampValue(state.torsoYaw, targetTorsoYaw, 10.0, dt);
  state.headYaw = dampValue(state.headYaw, targetHeadYaw, 8.0, dt);

  return state;
}

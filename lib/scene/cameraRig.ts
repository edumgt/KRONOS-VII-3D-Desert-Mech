/**
 * Pure clinical inspection camera rig & 360-degree turntable orbit math.
 * Calibrated for a 17.8-unit (178cm) anatomical human model at 38° natural portrait/clinical FOV.
 */

export type CameraMode =
  | 'orbit360'
  | 'anterior'
  | 'lateral'
  | 'posterior'
  | 'upper'
  | 'free';

export type LightingPreset = 'clinical' | 'surgical' | 'contrast';

export interface SubjectOrigin {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface ClinicalOrbitConfig {
  radius: number;
  midHeight: number;
  targetY: number;
  baseAngularSpeed: number; // rad/s at 1.0x
  fovDeg: number;
}

export const DEFAULT_CLINICAL_CAMERA: ClinicalOrbitConfig = {
  // Human spans y = 0..17.8u; targetY=7.25 places soles ~60px above the bottom dock while keeping crown well inside top edge
  radius: 34.4,
  midHeight: 8.6,
  targetY: 7.25,
  baseAngularSpeed: 0.45,
  fovDeg: 38,
};

export interface CameraPose {
  x: number;
  y: number;
  z: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  azimuthDeg: number;
}

/**
 * Normalizes an angle in radians to [0, 360) degrees.
 */
export function normalizeAzimuthDeg(radians: number): number {
  const deg = ((radians * 180) / Math.PI) % 360;
  return deg < 0 ? deg + 360 : deg;
}

/**
 * Advances orbit angle smoothly by deltaTime * speedMultiplier.
 */
export function advanceOrbitAngle(
  currentAngle: number,
  deltaSec: number,
  speedMultiplier: number,
  isPlaying: boolean,
  config: ClinicalOrbitConfig = DEFAULT_CLINICAL_CAMERA,
): number {
  if (!isPlaying) return currentAngle;
  const clampedDt = Math.min(Math.max(deltaSec, 0), 0.5);
  return currentAngle + clampedDt * config.baseAngularSpeed * speedMultiplier;
}

/**
 * Computes exact clinical camera pose relative to the anatomical subject.
 */
export function computeCameraPose(
  mode: CameraMode,
  orbitAngle: number,
  floorHeightFn: (x: number, z: number) => number,
  config: ClinicalOrbitConfig = DEFAULT_CLINICAL_CAMERA,
  subjectOrigin: SubjectOrigin = { x: 0, y: 0, z: 0, yaw: 0 },
): CameraPose {
  const sx = subjectOrigin.x;
  const sy = subjectOrigin.y;
  const sz = subjectOrigin.z;
  const yaw = subjectOrigin.yaw;

  if (mode === 'anterior') {
    const r = config.radius * 0.94;
    const x = sx + Math.sin(yaw) * r;
    const z = sz + Math.cos(yaw) * r;
    const minGroundY = floorHeightFn(x, z) + 1.2;
    return {
      x,
      y: Math.max(minGroundY, sy + config.midHeight),
      z,
      targetX: sx,
      targetY: sy + config.targetY,
      targetZ: sz,
      azimuthDeg: normalizeAzimuthDeg(yaw),
    };
  }

  if (mode === 'lateral') {
    const angle = yaw + Math.PI * 0.5;
    const r = config.radius * 0.94;
    const x = sx + Math.sin(angle) * r;
    const z = sz + Math.cos(angle) * r;
    const minGroundY = floorHeightFn(x, z) + 1.2;
    return {
      x,
      y: Math.max(minGroundY, sy + config.midHeight),
      z,
      targetX: sx,
      targetY: sy + config.targetY,
      targetZ: sz,
      azimuthDeg: normalizeAzimuthDeg(angle),
    };
  }

  if (mode === 'posterior') {
    const angle = yaw + Math.PI;
    const r = config.radius * 0.94;
    const x = sx + Math.sin(angle) * r;
    const z = sz + Math.cos(angle) * r;
    const minGroundY = floorHeightFn(x, z) + 1.2;
    return {
      x,
      y: Math.max(minGroundY, sy + config.midHeight),
      z,
      targetX: sx,
      targetY: sy + config.targetY,
      targetZ: sz,
      azimuthDeg: normalizeAzimuthDeg(angle),
    };
  }

  if (mode === 'upper') {
    // Upper torso, thorax, cervical spine & craniofacial clinical close-up
    const angle = yaw + 0.28;
    const r = 13.4;
    const x = sx + Math.sin(angle) * r;
    const z = sz + Math.cos(angle) * r;
    const minGroundY = floorHeightFn(x, z) + 2.0;
    return {
      x,
      y: Math.max(minGroundY, sy + 14.3),
      z,
      targetX: sx,
      targetY: sy + 13.7,
      targetZ: sz,
      azimuthDeg: normalizeAzimuthDeg(angle),
    };
  }

  // Default / 'orbit360': Continuous smooth circular turntable rotation
  const x = sx + Math.sin(orbitAngle) * config.radius;
  const z = sz + Math.cos(orbitAngle) * config.radius;
  const minGroundY = floorHeightFn(x, z) + 1.2;
  const y = Math.max(minGroundY, sy + config.midHeight);

  return {
    x,
    y,
    z,
    targetX: sx,
    targetY: sy + config.targetY,
    targetZ: sz,
    azimuthDeg: normalizeAzimuthDeg(orbitAngle),
  };
}

/**
 * Verifies that the entire subject height [0..subjectHeight] fits vertically inside the frustum.
 */
export function isFullBodyInFrame(
  pose: CameraPose,
  subjectHeight: number,
  fovDeg: number,
  marginFactor = 0.9,
): boolean {
  const dx = pose.x - pose.targetX;
  const dy = pose.y - pose.targetY;
  const dz = pose.z - pose.targetZ;
  const dist = Math.hypot(dx, dy, dz);
  const halfFovRad = ((fovDeg * Math.PI) / 180) * 0.5;
  const visibleHalfHeight = Math.tan(halfFovRad) * dist * marginFactor;
  const topFits = pose.targetY + visibleHalfHeight >= subjectHeight;
  const bottomFits = pose.targetY - visibleHalfHeight <= 0;
  return topFits && bottomFits;
}

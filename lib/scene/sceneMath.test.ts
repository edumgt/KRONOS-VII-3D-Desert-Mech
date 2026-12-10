import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CLINICAL_CAMERA,
  advanceOrbitAngle,
  computeCameraPose,
  isFullBodyInFrame,
  normalizeAzimuthDeg,
} from './cameraRig';

const flatStudioFloor = () => 0;

test('360 clinical orbit maintains mid-height and keeps full 17.8u human stature cleanly framed across all angles', () => {
  const humanHeight = 17.8;
  for (let deg = 0; deg < 360; deg += 15) {
    const rad = (deg * Math.PI) / 180;
    const pose = computeCameraPose('orbit360', rad, flatStudioFloor, DEFAULT_CLINICAL_CAMERA);
    assert.ok(
      pose.y >= DEFAULT_CLINICAL_CAMERA.midHeight,
      `camera y=${pose.y} dropped below midHeight at ${deg}°`,
    );
    assert.equal(
      isFullBodyInFrame(pose, humanHeight, DEFAULT_CLINICAL_CAMERA.fovDeg),
      true,
      `full human body clipped at ${deg}°`,
    );
  }
});

test('anterior, lateral, posterior, and upper presets orient cleanly around subject', () => {
  const ant = computeCameraPose('anterior', 0, flatStudioFloor, DEFAULT_CLINICAL_CAMERA);
  const lat = computeCameraPose('lateral', 0, flatStudioFloor, DEFAULT_CLINICAL_CAMERA);
  const post = computeCameraPose('posterior', 0, flatStudioFloor, DEFAULT_CLINICAL_CAMERA);
  const upper = computeCameraPose('upper', 0, flatStudioFloor, DEFAULT_CLINICAL_CAMERA);

  assert.ok(ant.z > 20 && Math.abs(ant.x) < 1);
  assert.ok(lat.x > 20 && Math.abs(lat.z) < 1);
  assert.ok(post.z < -20 && Math.abs(post.x) < 1);
  assert.ok(upper.targetY > 12 && upper.y > 13);
});

test('advanceOrbitAngle advances smoothly only when playing and normalizes azimuth cleanly', () => {
  const paused = advanceOrbitAngle(1.0, 0.05, 2.0, false);
  assert.equal(paused, 1.0);

  const playing = advanceOrbitAngle(0, 0.05, 1.0, true);
  assert.ok(Math.abs(playing - 0.0225) < 1e-6);

  const spiked = advanceOrbitAngle(0, 2.5, 1.0, true);
  assert.ok(Math.abs(spiked - 0.225) < 1e-6);

  assert.equal(Math.round(normalizeAzimuthDeg(-Math.PI / 2)), 270);
  assert.equal(Math.round(normalizeAzimuthDeg(Math.PI * 2.5)), 90);
});

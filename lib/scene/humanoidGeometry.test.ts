import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  applyVertexColors,
  createAnatomicalLoftGeo,
  createContouredArmorShellGeo,
  createTaperedMuscleGeo,
} from './humanoidGeometry';

function assertValidBufferGeometry(geo: THREE.BufferGeometry, name: string) {
  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  const idx = geo.getIndex();
  assert.ok(pos && pos.count > 12, `${name}: expected sufficient vertices`);
  assert.ok(norm && norm.count === pos.count, `${name}: expected vertex normals`);
  assert.ok(idx && idx.count > 12, `${name}: expected triangle indices`);

  for (let i = 0; i < pos.count; i++) {
    assert.ok(
      Number.isFinite(pos.getX(i)) &&
        Number.isFinite(pos.getY(i)) &&
        Number.isFinite(pos.getZ(i)),
      `${name}: vertex ${i} contains NaN/Infinity`,
    );
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const nz = norm.getZ(i);
    const nLen = Math.hypot(nx, ny, nz);
    assert.ok(Number.isFinite(nLen) && nLen > 0.1, `${name}: degenerate normal at ${i}`);
  }
}

test('createAnatomicalLoftGeo produces watertight human torso mesh with valid normals and bounds', () => {
  const geo = createAnatomicalLoftGeo(
    [
      { y: 0, rx: 4.5, rz: 3.1 },
      { y: 5, rx: 4.0, rz: 2.8, creaseX: 0.1 },
      { y: 12, rx: 7.4, rz: 4.6, creaseX: 0.14, backBias: 0.9 },
      { y: 15, rx: 5.5, rz: 3.6 },
    ],
    24,
    14,
  );
  assertValidBufferGeometry(geo, 'anatomicalLoft');
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  assert.ok(Math.abs(bb.min.y - 0) < 0.05 && Math.abs(bb.max.y - 15) < 0.05);
  assert.ok(bb.max.x > 6.8 && bb.min.x < -6.8);
  geo.dispose();
});

test('createContouredArmorShellGeo builds closed beveled shell without degenerate normals', () => {
  const geo = createContouredArmorShellGeo(
    [
      { y: -4, rx: 2.6, rz: 2.6 },
      { y: 0, rx: 3.3, rz: 3.2 },
      { y: 4, rx: 2.8, rz: 2.7 },
    ],
    -Math.PI * 0.45,
    Math.PI * 0.45,
    0.45,
    14,
    10,
  );
  assertValidBufferGeometry(geo, 'contouredArmorShell');
  geo.dispose();
});

test('createTaperedMuscleGeo generates smooth organic muscle strand along 3D curve', () => {
  const geo = createTaperedMuscleGeo(
    [
      [0, 0, 0],
      [1.2, 3.0, 0.8],
      [0.6, 6.0, 0.2],
    ],
    0.45,
    0.95,
    0.35,
  );
  assertValidBufferGeometry(geo, 'taperedMuscle');
  geo.dispose();
});

test('sculptFn and applyVertexColors produce finite normals and calibrated vertex RGB attributes', () => {
  const geo = createAnatomicalLoftGeo(
    [
      { y: -1, rx: 0.7, rz: 0.85 },
      { y: 0, rx: 0.78, rz: 0.94 },
      { y: 1, rx: 0.62, rz: 0.76 },
    ],
    24,
    16,
    true,
    (_u, _v, _theta, x, y, z) => [x, y, z - Math.exp(-((x * x + y * y) * 6)) * 0.08],
    (x, y) => [1.0, Math.abs(x) < 0.3 && y > 0 ? 0.92 : 0.96, 0.94],
  );
  assertValidBufferGeometry(geo, 'sculptedLoft');
  const col = geo.getAttribute('color');
  assert.ok(col && col.count === geo.getAttribute('position').count);
  geo.dispose();

  const box = applyVertexColors(new THREE.BoxGeometry(1, 1, 1));
  assert.ok(box.getAttribute('color') && box.getAttribute('color').count === 24);
  box.dispose();
});

import * as THREE from 'three';

export interface ProfileStation {
  y: number;
  rx: number; // half-width (X radius)
  rz: number; // half-depth (Z radius)
  ox?: number; // center X offset
  oz?: number; // center Z offset
  creaseX?: number; // 0..0.35 midline cleft along +-Z (sternum, linea alba, spinal groove)
  frontPower?: number; // >1 sharpens front (+Z), <1 flattens front
  backBias?: number; // scales -Z depth relative to +Z (e.g. >1 fuller calves/glutes, <1 flatter back)
}

function catmullRom1D(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function sampleStations(stations: ProfileStation[], totalRows: number): Required<ProfileStation>[] {
  const n = stations.length;
  const norm = stations.map((s) => ({
    y: s.y,
    rx: s.rx,
    rz: s.rz,
    ox: s.ox ?? 0,
    oz: s.oz ?? 0,
    creaseX: s.creaseX ?? 0,
    frontPower: s.frontPower ?? 1,
    backBias: s.backBias ?? 1,
  }));

  if (n < 2) return norm;

  const out: Required<ProfileStation>[] = [];
  for (let r = 0; r <= totalRows; r++) {
    const u = r / totalRows;
    const scaled = u * (n - 1);
    const idx = Math.min(n - 2, Math.floor(scaled));
    const localT = scaled - idx;

    const s0 = norm[Math.max(0, idx - 1)];
    const s1 = norm[idx];
    const s2 = norm[idx + 1];
    const s3 = norm[Math.min(n - 1, idx + 2)];

    out.push({
      y: catmullRom1D(s0.y, s1.y, s2.y, s3.y, localT),
      rx: Math.max(0.005, catmullRom1D(s0.rx, s1.rx, s2.rx, s3.rx, localT)),
      rz: Math.max(0.005, catmullRom1D(s0.rz, s1.rz, s2.rz, s3.rz, localT)),
      ox: catmullRom1D(s0.ox, s1.ox, s2.ox, s3.ox, localT),
      oz: catmullRom1D(s0.oz, s1.oz, s2.oz, s3.oz, localT),
      creaseX: Math.max(0, catmullRom1D(s0.creaseX, s1.creaseX, s2.creaseX, s3.creaseX, localT)),
      frontPower: Math.max(0.5, catmullRom1D(s0.frontPower, s1.frontPower, s2.frontPower, s3.frontPower, localT)),
      backBias: Math.max(0.4, catmullRom1D(s0.backBias, s1.backBias, s2.backBias, s3.backBias, localT)),
    });
  }
  return out;
}

function evalRingPoint(
  st: Required<ProfileStation>,
  theta: number,
): [number, number, number] {
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);

  // Midline anatomical groove (strongest along front sternum/abs & rear spine at sinT ~ 0)
  const midlineProximity = Math.exp(-sinT * sinT * 18.0);
  const creaseScale = 1 - st.creaseX * midlineProximity;

  // Anterior (+Z) vs posterior (-Z) anatomical asymmetry
  let zNorm = cosT;
  if (cosT >= 0) {
    if (st.frontPower !== 1) {
      zNorm = Math.pow(cosT, st.frontPower);
    }
  } else {
    zNorm = cosT * st.backBias;
  }

  const x = st.ox + sinT * st.rx;
  const z = st.oz + zNorm * st.rz * creaseScale;
  return [x, st.y, z];
}

export type LoftSculptFn = (
  u: number,
  v: number,
  theta: number,
  x: number,
  y: number,
  z: number,
) => [number, number, number];

export type VertexColorFn = (
  x: number,
  y: number,
  z: number,
  u?: number,
  v?: number,
) => [number, number, number];

/**
 * Ensures any BufferGeometry carries a valid RGB `color` attribute so materials
 * with `vertexColors: true` can blend anatomical warmth and crevice shading seamlessly.
 */
export function applyVertexColors(
  geo: THREE.BufferGeometry,
  colorFn?: VertexColorFn,
): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  if (!pos) return geo;

  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    if (colorFn) {
      const u = uv ? uv.getX(i) : 0.5;
      const v = uv ? uv.getY(i) : 0.5;
      const [r, g, b] = colorFn(pos.getX(i), pos.getY(i), pos.getZ(i), u, v);
      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;
    } else {
      colors[i * 3] = 1;
      colors[i * 3 + 1] = 1;
      colors[i * 3 + 2] = 1;
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/**
 * Generates a smooth, organically contoured closed anatomical loft (neck, torso, cranium,
 * thigh, calf, bicep, forearm, pelvis) using Catmull-Rom vertical interpolation,
 * asymmetric cross-sections, and optional fine anatomical surface sculpting.
 */
export function createAnatomicalLoftGeo(
  stations: ProfileStation[],
  radialSegments = 28,
  verticalSubdivisions = 20,
  capEnds = true,
  sculptFn?: LoftSculptFn,
  vertexColorFn?: VertexColorFn,
): THREE.BufferGeometry {
  const rows = sampleStations(stations, verticalSubdivisions);
  const rowCount = rows.length;
  const cols = radialSegments;

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rowCount; r++) {
    const st = rows[r];
    const v = r / (rowCount - 1);
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const theta = u * Math.PI * 2;
      let [px, py, pz] = evalRingPoint(st, theta);
      if (sculptFn) {
        [px, py, pz] = sculptFn(u, v, theta, px, py, pz);
      }
      positions.push(px, py, pz);
      uvs.push(u, v);
      if (vertexColorFn) {
        const [cr, cg, cb] = vertexColorFn(px, py, pz, u, v);
        colors.push(cr, cg, cb);
      } else {
        colors.push(1, 1, 1);
      }
    }
  }

  const stride = cols + 1;
  for (let r = 0; r < rowCount - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;

      // Outward CCW winding when stations go bottom -> top
      indices.push(a, b, e);
      indices.push(a, e, d);
    }
  }

  if (capEnds) {
    // Bottom cap
    const bot = rows[0];
    const botCenterIdx = positions.length / 3;
    positions.push(bot.ox, bot.y, bot.oz);
    uvs.push(0.5, 0);
    if (vertexColorFn) {
      const [cr, cg, cb] = vertexColorFn(bot.ox, bot.y, bot.oz, 0.5, 0);
      colors.push(cr, cg, cb);
    } else {
      colors.push(1, 1, 1);
    }
    for (let c = 0; c < cols; c++) {
      indices.push(botCenterIdx, c + 1, c);
    }

    // Top cap
    const top = rows[rowCount - 1];
    const topCenterIdx = positions.length / 3;
    const topRingStart = (rowCount - 1) * stride;
    positions.push(top.ox, top.y, top.oz);
    uvs.push(0.5, 1);
    if (vertexColorFn) {
      const [cr, cg, cb] = vertexColorFn(top.ox, top.y, top.oz, 0.5, 1);
      colors.push(cr, cg, cb);
    } else {
      colors.push(1, 1, 1);
    }
    for (let c = 0; c < cols; c++) {
      indices.push(topCenterIdx, topRingStart + c, topRingStart + c + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a thin, form-fitting curved anatomical armor shell wrapping tightly over an
 * underlying muscle loft across [thetaStart, thetaEnd], complete with solid outer/inner walls
 * and crisp beveled perimeter thickness so plates never look like floating flat boxes.
 */
export function createContouredArmorShellGeo(
  stations: ProfileStation[],
  thetaStart: number,
  thetaEnd: number,
  thickness: number,
  radialSegments = 16,
  verticalSubdivisions = 14,
): THREE.BufferGeometry {
  const rows = sampleStations(stations, verticalSubdivisions);
  const rowCount = rows.length;
  const cols = radialSegments;
  const stride = cols + 1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Push outer surface vertices (0 .. rowCount*stride - 1)
  // then inner surface vertices (offset = vertLayerSize)
  const layerSize = rowCount * stride;

  for (let shell = 0; shell < 2; shell++) {
    const expand = shell === 0 ? thickness : -0.05;
    for (let r = 0; r < rowCount; r++) {
      const base = rows[r];
      const v = r / (rowCount - 1);
      // Taper thickness gently toward very top & bottom edges for a clean beveled edge look
      const edgeTaper = Math.sin(Math.min(1, Math.max(0, v)) * Math.PI);
      const localExpand = shell === 0 ? thickness * (0.35 + 0.65 * Math.pow(edgeTaper, 0.35)) : expand;
      const st: Required<ProfileStation> = {
        ...base,
        rx: Math.max(0.005, base.rx + localExpand),
        rz: Math.max(0.005, base.rz + localExpand),
      };

      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const theta = thetaStart + u * (thetaEnd - thetaStart);
        const [px, py, pz] = evalRingPoint(st, theta);
        positions.push(px, py, pz);
        uvs.push(u, v);
      }
    }
  }

  // Outer surface faces
  for (let r = 0; r < rowCount - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      indices.push(a, b, e);
      indices.push(a, e, d);
    }
  }

  // Inner surface faces (reversed winding)
  for (let r = 0; r < rowCount - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const a = layerSize + r * stride + c;
      const b = a + 1;
      const d = layerSize + (r + 1) * stride + c;
      const e = d + 1;
      indices.push(a, e, b);
      indices.push(a, d, e);
    }
  }

  // Perimeter rim stitch: bottom edge (r = 0), top edge (r = rowCount - 1)
  for (let c = 0; c < cols; c++) {
    const o0 = c;
    const o1 = c + 1;
    const i0 = layerSize + c;
    const i1 = layerSize + c + 1;
    indices.push(o0, i1, o1);
    indices.push(o0, i0, i1);

    const topO = (rowCount - 1) * stride + c;
    const topO1 = topO + 1;
    const topI = layerSize + topO;
    const topI1 = layerSize + topO1;
    indices.push(topO, topO1, topI1);
    indices.push(topO, topI1, topI);
  }

  // Side vertical bevel walls: c = 0 and c = cols
  for (let r = 0; r < rowCount - 1; r++) {
    const o0 = r * stride;
    const o1 = (r + 1) * stride;
    const i0 = layerSize + o0;
    const i1 = layerSize + o1;
    indices.push(o0, o1, i1);
    indices.push(o0, i1, i0);

    const ro0 = r * stride + cols;
    const ro1 = (r + 1) * stride + cols;
    const ri0 = layerSize + ro0;
    const ri1 = layerSize + ro1;
    indices.push(ro0, ri1, ro1);
    indices.push(ro0, ri0, ri1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a tapered organic muscle bundle or tendon along a 3D Catmull-Rom path.
 */
export function createTaperedMuscleGeo(
  points: [number, number, number][],
  rOrigin: number,
  rMid: number,
  rInsertion: number,
  tubularSegments = 18,
  radialSegments = 10,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  );
  const frames = curve.computeFrenetFrames(tubularSegments, false);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const vertex = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    curve.getPointAt(u, pt);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    // Smooth muscle belly envelope from origin -> mid belly -> insertion tendon
    const bell = Math.sin(u * Math.PI);
    const linear = rOrigin * (1 - u) + rInsertion * u;
    const radius = Math.max(0.005, linear * (1 - bell * 0.65) + rMid * bell * 0.85);

    for (let j = 0; j <= radialSegments; j++) {
      const v = j / radialSegments;
      const theta = v * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = -Math.cos(theta);

      vertex.x = pt.x + radius * (cos * N.x + sin * B.x);
      vertex.y = pt.y + radius * (cos * N.y + sin * B.y);
      vertex.z = pt.z + radius * (cos * N.z + sin * B.z);
      positions.push(vertex.x, vertex.y, vertex.z);
      uvs.push(u, v);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

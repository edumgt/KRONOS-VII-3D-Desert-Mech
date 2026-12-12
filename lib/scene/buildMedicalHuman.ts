import * as THREE from 'three';
import { MedicalMaterialLibrary } from './proceduralMaterials';
import { HumanSimulationState } from './mechController';
import {
  AnatomyLayerId,
  computeRespiratoryState,
  getAnatomyLayerConfig,
} from './mechStyles';
import { HUMAN_ANATOMY_PROPORTIONS } from './mechProportions';
import {
  ProfileStation,
  VertexColorFn,
  applyVertexColors,
  createAnatomicalLoftGeo,
  createContouredArmorShellGeo,
  createTaperedMuscleGeo,
} from './humanoidGeometry';

export interface MedicalHumanHandle {
  group: THREE.Group;
  setLayer: (layerId: AnatomyLayerId) => void;
  applyPose: (sim: HumanSimulationState, elapsedSec: number, groundY: number) => void;
  update: (elapsedSec: number) => void;
  dispose: () => void;
}

/**
 * Pure Medical-Grade Articulated Human Body Model (178 cm adult clinical standard).
 * Zero mechanical/sci-fi components. Supports three synchronized anatomical visualization layers:
 * 1. Surface Skin & Facial Landmarks ('skin')
 * 2. Striated Écorché Myology & Collagen Tendons ('muscular')
 * 3. Translucent Surface Contour + Complete Internal Skeleton ('skeletal')
 */
export function buildMedicalHuman(mats: MedicalMaterialLibrary): MedicalHumanHandle {
  const P = HUMAN_ANATOMY_PROPORTIONS;
  const root = new THREE.Group();
  root.name = 'MedicalHumanAnatomy';

  const geometries: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const skinMeshes: THREE.Mesh[] = [];
  const skinDetailMeshes: THREE.Mesh[] = [];
  const lipMeshes: THREE.Mesh[] = [];
  const hairMeshes: THREE.Mesh[] = [];
  const eyeMeshes: THREE.Mesh[] = [];
  const muscleGroups: THREE.Group[] = [];
  const skeletonGroups: THREE.Group[] = [];

  const makeMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    castShadow = true,
    receiveShadow = true,
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = castShadow;
    m.receiveShadow = receiveShadow;
    return m;
  };

  const addSkinMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material = mats.skin,
    colorFn?: VertexColorFn,
  ) => {
    if (mat === mats.skin && (!geo.getAttribute('color') || colorFn)) {
      applyVertexColors(geo, colorFn);
    }
    const m = makeMesh(geo, mat);
    parent.add(m);
    if (mat === mats.skin) skinMeshes.push(m);
    else if (mat === mats.skinLip) lipMeshes.push(m);
    else if (mat === mats.skinHair) hairMeshes.push(m);
    return m;
  };

  const gauss2 = (a: number, a0: number, sa: number, b: number, b0: number, sb: number) => {
    const da = (a - a0) / sa;
    const db = (b - b0) / sb;
    return Math.exp(-(da * da + db * db));
  };

  const smoothStep = (e0: number, e1: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  const makeBoneShaft = (
    points: [number, number, number][],
    rProximal: number,
    rShaft: number,
    rDistal: number,
    tubularSegs = 14,
    radialSegs = 10,
  ) =>
    makeMesh(
      track(createTaperedMuscleGeo(points, rProximal, rShaft, rDistal, tubularSegs, radialSegs)),
      mats.corticalBone,
    );

  // =========================================================================
  // 1. PELVIS & LOWER EXTREMITIES (world y = 0.00 .. 10.4)
  // =========================================================================
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, P.pelvisCenterY, 0);
  root.add(pelvisGroup);

  const pelvisMuscleGroup = new THREE.Group();
  const pelvisBoneGroup = new THREE.Group();
  pelvisGroup.add(pelvisMuscleGroup, pelvisBoneGroup);
  muscleGroups.push(pelvisMuscleGroup);
  skeletonGroups.push(pelvisBoneGroup);

  // Surface Skin: Smooth iliac/hip/gluteal contour flowing seamlessly into waist and thigh sockets
  const pelvisStations: ProfileStation[] = [
    { y: -1.15, rx: 0.72, rz: 0.72, oz: 0.04, creaseX: 0.06, backBias: 1.08 },
    { y: -0.62, rx: 1.62, rz: 1.02, oz: 0.02, creaseX: 0.14, frontPower: 1.12, backBias: 1.24 },
    { y: 0.0, rx: 1.7, rz: 1.08, oz: 0.0, creaseX: 0.15, frontPower: 1.08, backBias: 1.22 },
    { y: 0.46, rx: 1.5, rz: 0.98, oz: 0.02, creaseX: 0.12, frontPower: 1.05, backBias: 1.08 },
    { y: 1.02, rx: 1.22, rz: 0.8, oz: 0.04, creaseX: 0.08, frontPower: 1.02, backBias: 1.0 },
  ];
  addSkinMesh(
    pelvisGroup,
    track(
      createAnatomicalLoftGeo(
        pelvisStations,
        36,
        20,
        true,
        (_u, _v, _theta, x, y, z) => {
          // Iliac V-line anterior taper + posterior gluteal cleft
          const groinCrease =
            z > 0.15
              ? smoothStep(-0.1, 0.7, y) *
                (gauss2(Math.abs(x), 0.78, 0.32, y, -0.35, 0.42)) *
                0.045
              : 0;
          const gluteCleft =
            z < -0.2 ? Math.exp(-((x / 0.2) ** 2)) * smoothStep(-0.9, 0.4, y) * 0.12 : 0;
          return [x, y, z - groinCrease + gluteCleft];
        },
        (x, y, z) => {
          const groinAo =
            (z > 0 ? gauss2(Math.abs(x), 0.68, 0.38, y, -0.58, 0.38) : 0) * 0.08 +
            (y > 0.9 ? (y - 0.9) * 0.05 : 0);
          return [1.0 - groinAo * 0.5, 0.97 - groinAo * 0.9, 0.96 - groinAo];
        },
      ),
    ),
  );

  // Muscle Layer: Deep pelvic substrate + contoured Gluteus Maximus/Medius shells + Sacral Fascia (zero spherical balls!)
  const pelvisDeepStations = pelvisStations.map((s) => ({
    ...s,
    rx: s.rx * 0.92,
    rz: s.rz * 0.9,
  }));
  pelvisMuscleGroup.add(
    makeMesh(track(createAnatomicalLoftGeo(pelvisDeepStations, 26, 12)), mats.muscleDeep),
  );

  const sacralFasciaGeo = track(
    createContouredArmorShellGeo(pelvisStations.slice(1, 5), 2.62, Math.PI * 2 - 2.62, 0.035, 12, 8),
  );
  pelvisMuscleGroup.add(makeMesh(sacralFasciaGeo, mats.tendonFascia));

  for (const side of [-1, 1] as const) {
    // Contoured anatomical Gluteus Maximus shell (natural rounded sweep, never spherical)
    const [gStart, gEnd] = side === 1 ? [1.98, 2.94] : [Math.PI * 2 - 2.94, Math.PI * 2 - 1.98];
    pelvisMuscleGroup.add(
      makeMesh(
        track(createContouredArmorShellGeo(pelvisStations.slice(0, 4), gStart, gEnd, 0.06, 12, 10)),
        mats.musclePrimary,
      ),
    );

    // Gluteus medius superior-lateral fan
    const gluteMed = makeMesh(
      track(
        createTaperedMuscleGeo(
          [
            [side * 0.68, 0.92, -0.35],
            [side * 1.32, 0.52, -0.18],
            [side * 1.48, 0.05, 0.02],
          ],
          0.22,
          0.34,
          0.18,
          12,
          10,
        ),
      ),
      mats.muscleDeep,
    );
    pelvisMuscleGroup.add(gluteMed);

    // Tensor fasciae latae (anterior-lateral hip)
    const tfl = makeMesh(
      track(
        createTaperedMuscleGeo(
          [
            [side * 1.28, 0.65, 0.42],
            [side * 1.44, 0.12, 0.25],
            [side * 1.48, -0.42, 0.1],
          ],
          0.14,
          0.22,
          0.12,
          10,
          8,
        ),
      ),
      mats.musclePrimary,
    );
    pelvisMuscleGroup.add(tfl);
  }

  // Bone Layer: Sacrum, Iliac Wings, Ischium & Pubic Symphysis
  const sacrumGeo = track(new THREE.ConeGeometry(0.46, 1.12, 8));
  sacrumGeo.rotateX(Math.PI);
  sacrumGeo.scale(1.0, 1.0, 0.55);
  const sacrum = makeMesh(sacrumGeo, mats.corticalBone);
  sacrum.position.set(0, 0.22, -0.58);
  sacrum.rotation.x = 0.22;
  pelvisBoneGroup.add(sacrum);

  const pubicPad = makeMesh(track(new THREE.BoxGeometry(0.16, 0.34, 0.22)), mats.cartilage);
  pubicPad.position.set(0, -0.58, 0.52);
  pelvisBoneGroup.add(pubicPad);

  for (const side of [-1, 1] as const) {
    // Iliac blade sweeping laterally and anteriorly
    const iliumPts: [number, number][] = [
      [0.34, 0.1],
      [0.82, 0.96],
      [1.46, 0.82],
      [1.42, 0.12],
      [1.04, -0.45],
      [0.52, -0.32],
    ];
    const shape = new THREE.Shape();
    const ordered = side === 1 ? iliumPts : [...iliumPts].reverse();
    shape.moveTo(ordered[0][0] * side, ordered[0][1]);
    for (let i = 1; i < ordered.length; i++) shape.lineTo(ordered[i][0] * side, ordered[i][1]);
    shape.closePath();
    const iliumGeo = track(
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.18,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.04,
        bevelSegments: 2,
      }),
    );
    iliumGeo.translate(0, 0, -0.09);
    const ilium = makeMesh(iliumGeo, mats.corticalBone);
    ilium.position.set(0, 0.04, -0.1);
    ilium.rotation.y = side * -0.46;
    ilium.rotation.x = 0.18;
    pelvisBoneGroup.add(ilium);

    // Pubic & Ischial rami ring closing toward symphysis
    const pubisRamus = makeBoneShaft(
      [
        [side * 0.08, -0.54, 0.5],
        [side * 0.62, -0.46, 0.36],
        [side * 1.02, -0.34, 0.02],
      ],
      0.11,
      0.1,
      0.16,
      10,
      8,
    );
    pelvisBoneGroup.add(pubisRamus);

    const ischiumLoop = makeBoneShaft(
      [
        [side * 0.14, -0.68, 0.42],
        [side * 0.72, -0.92, -0.18],
        [side * 0.98, -0.45, -0.22],
      ],
      0.09,
      0.12,
      0.15,
      10,
      8,
    );
    pelvisBoneGroup.add(ischiumLoop);
  }

  // Build articulated left/right human lower limb
  const buildLeg = (side: -1 | 1) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * P.hipHalfSpanX, P.hipY, 0);
    root.add(legGroup);

    const thighMuscleGroup = new THREE.Group();
    const thighBoneGroup = new THREE.Group();
    legGroup.add(thighMuscleGroup, thighBoneGroup);
    muscleGroups.push(thighMuscleGroup);
    skeletonGroups.push(thighBoneGroup);

    // Skin Thigh + Smooth Hip Trochanter Blend (eliminates articulation seam)
    const thighStations: ProfileStation[] = [
      { y: -4.48, rx: 0.5, rz: 0.54, ox: side * 0.02, oz: 0.1, creaseX: 0.04, frontPower: 1.1 },
      { y: -3.2, rx: 0.75, rz: 0.81, ox: side * 0.03, oz: 0.1, creaseX: 0.06, frontPower: 1.12, backBias: 1.08 },
      { y: -1.85, rx: 0.94, rz: 1.0, ox: side * 0.04, oz: 0.08, creaseX: 0.08, frontPower: 1.1, backBias: 1.12 },
      { y: -0.6, rx: 1.0, rz: 1.06, ox: -side * 0.06, oz: 0.02, creaseX: 0.06, backBias: 1.12 },
      { y: 0.44, rx: 0.76, rz: 0.84, ox: -side * 0.24, oz: -0.02 },
    ];
    addSkinMesh(legGroup, track(createAnatomicalLoftGeo(thighStations, 32, 20)));

    const hipBlend = makeMesh(
      applyVertexColors(track(new THREE.SphereGeometry(0.82, 16, 12))),
      mats.skin,
    );
    hipBlend.scale.set(0.92, 1.02, 1.02);
    hipBlend.position.set(-side * 0.16, 0.08, 0);
    legGroup.add(hipBlend);
    skinMeshes.push(hipBlend);

    // Inset deep thigh muscle core so no gaps appear between quadriceps/hamstrings
    const thighDeepCore = thighStations.map((s) => ({
      ...s,
      rx: s.rx * 0.86,
      rz: s.rz * 0.86,
    }));
    thighMuscleGroup.add(
      makeMesh(track(createAnatomicalLoftGeo(thighDeepCore, 22, 12)), mats.muscleDeep),
    );

    // Muscle Thigh: Rectus Femoris, Vastus Lateralis/Medialis, Hamstrings, Sartorius, IT Tract
    thighMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [side * 0.02, -0.25, 0.34],
              [side * 0.04, -1.9, 0.64],
              [side * 0.04, -3.55, 0.42],
            ],
            0.22,
            0.4,
            0.16,
            14,
            10,
          ),
        ),
        mats.musclePrimary,
      ),
    );
    // Vastus lateralis
    thighMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [side * 0.56, -0.35, 0.08],
              [side * 0.66, -1.95, 0.15],
              [side * 0.42, -3.75, 0.28],
            ],
            0.24,
            0.44,
            0.18,
            14,
            10,
          ),
        ),
        mats.muscleDeep,
      ),
    );
    // Vastus medialis (teardrop above medial knee)
    thighMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [-side * 0.36, -1.25, 0.22],
              [-side * 0.44, -2.75, 0.36],
              [-side * 0.28, -3.95, 0.32],
            ],
            0.18,
            0.34,
            0.2,
            12,
            10,
          ),
        ),
        mats.musclePrimary,
      ),
    );
    // Adductor magnus / longus inner thigh
    thighMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [-side * 0.42, 0.05, -0.05],
              [-side * 0.48, -1.45, -0.04],
              [-side * 0.32, -3.1, -0.02],
            ],
            0.28,
            0.38,
            0.16,
            12,
            10,
          ),
        ),
        mats.muscleDeep,
      ),
    );
    // Posterior hamstrings (biceps femoris + semitendinosus)
    thighMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [side * 0.18, -0.15, -0.44],
              [side * 0.24, -2.1, -0.58],
              [side * 0.28, -4.05, -0.32],
            ],
            0.26,
            0.42,
            0.14,
            14,
            10,
          ),
        ),
        mats.muscleDeep,
      ),
    );
    thighMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [-side * 0.16, -0.22, -0.44],
              [-side * 0.22, -2.15, -0.56],
              [-side * 0.26, -4.05, -0.32],
            ],
            0.24,
            0.38,
            0.12,
            14,
            10,
          ),
        ),
        mats.musclePrimary,
      ),
    );
    // Iliotibial (IT) Band (ivory fascia strip hugging lateral thigh contour)
    thighMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [side * 0.62, 0.1, 0.04],
              [side * 0.7, -1.85, 0.06],
              [side * 0.46, -4.35, 0.14],
            ],
            0.1,
            0.09,
            0.075,
            12,
            8,
          ),
        ),
        mats.tendonFascia,
      ),
    );
    // Quadriceps distal tendon wrapping into knee
    thighMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [side * 0.04, -3.4, 0.52],
              [side * 0.04, -4.05, 0.48],
              [side * 0.04, -4.45, 0.42],
            ],
            0.28,
            0.24,
            0.22,
            8,
            8,
          ),
        ),
        mats.tendonFascia,
      ),
    );

    // Bone Thigh: Femoral Head, Neck, Shaft & Distal Bicondylar Knee
    const femoralHead = makeMesh(track(new THREE.SphereGeometry(0.24, 12, 10)), mats.corticalBone);
    femoralHead.position.set(-side * 0.25, 0.05, 0);
    thighBoneGroup.add(femoralHead);

    thighBoneGroup.add(
      makeBoneShaft(
        [
          [-side * 0.24, 0.04, 0],
          [side * 0.16, -0.2, 0.0],
          [side * 0.12, -2.25, 0.12],
          [side * 0.03, -4.4, 0.14],
        ],
        0.16,
        0.18,
        0.28,
        16,
        10,
      ),
    );
    const distalCondyles = makeMesh(
      track(new THREE.CylinderGeometry(0.24, 0.24, 0.68, 12)),
      mats.corticalBone,
    );
    distalCondyles.rotation.z = Math.PI / 2;
    distalCondyles.position.set(side * 0.03, -4.4, 0.14);
    thighBoneGroup.add(distalCondyles);

    // Knee Joint & Lower Leg (world y = 4.75 -> 0.00)
    const kneePivot = new THREE.Group();
    kneePivot.position.set(side * 0.03, -P.thighLengthU, 0.14);
    legGroup.add(kneePivot);

    const shinMuscleGroup = new THREE.Group();
    const shinBoneGroup = new THREE.Group();
    kneePivot.add(shinMuscleGroup, shinBoneGroup);
    muscleGroups.push(shinMuscleGroup);
    skeletonGroups.push(shinBoneGroup);

    // Seamless Patellar Knee Cap (eliminates horizontal knee seam)
    const kneeSkinCap = makeMesh(
      applyVertexColors(track(new THREE.SphereGeometry(0.55, 18, 14)), (_x, y, z) => {
        const blush = z > 0.1 ? Math.exp(-(y * y * 8)) * 0.06 : 0;
        return [1.0, 0.98 - blush, 0.96 - blush * 1.1];
      }),
      mats.skin,
    );
    kneeSkinCap.scale.set(0.94, 1.12, 1.02);
    kneeSkinCap.position.set(0, 0.02, -0.02);
    kneePivot.add(kneeSkinCap);
    skinMeshes.push(kneeSkinCap);

    // Skin Lower Leg + Malleolus + Arched Human Foot (sole flush at y = -4.75 => world y = 0.00)
    const soleY = -(P.shinLengthU + P.footHeightU);
    const calfStations: ProfileStation[] = [
      { y: soleY + 0.65, rx: 0.35, rz: 0.41, ox: side * 0.02, oz: -0.12, frontPower: 1.15, backBias: 1.12 },
      { y: soleY + 1.45, rx: 0.46, rz: 0.54, ox: side * 0.02, oz: -0.18, creaseX: 0.04, frontPower: 1.2, backBias: 1.2 },
      { y: soleY + 2.6, rx: 0.66, rz: 0.72, ox: side * 0.02, oz: -0.28, creaseX: 0.08, frontPower: 1.25, backBias: 1.38 },
      { y: soleY + 3.45, rx: 0.64, rz: 0.68, ox: side * 0.02, oz: -0.22, creaseX: 0.06, frontPower: 1.22, backBias: 1.26 },
      { y: 0.24, rx: 0.49, rz: 0.53, ox: 0, oz: -0.04, frontPower: 1.15, backBias: 1.08 },
    ];
    addSkinMesh(kneePivot, track(createAnatomicalLoftGeo(calfStations, 30, 22)));

    // Medial & lateral ankle malleoli anatomical landmarks
    for (const mSide of [-1, 1] as const) {
      const malleolus = makeMesh(
        applyVertexColors(track(new THREE.SphereGeometry(0.135, 10, 8))),
        mats.skin,
      );
      malleolus.scale.set(0.75, 1.15, 0.95);
      malleolus.position.set(
        mSide * 0.31,
        soleY + (mSide === -side ? 0.68 : 0.6),
        -0.11,
      );
      kneePivot.add(malleolus);
      skinMeshes.push(malleolus);
    }

    const shinDeepCore = calfStations.map((s) => ({
      ...s,
      rx: s.rx * 0.85,
      rz: s.rz * 0.85,
    }));
    shinMuscleGroup.add(
      makeMesh(track(createAnatomicalLoftGeo(shinDeepCore, 20, 12)), mats.muscleDeep),
    );

    // Skin Foot Instep + Heel + Anatomical 5-Toe Forefoot
    const footInstepStations: ProfileStation[] = [
      { y: soleY + 0.01, rx: 0.46, rz: 1.05, ox: side * 0.04, oz: 0.22, frontPower: 1.1, backBias: 0.95 },
      { y: soleY + 0.32, rx: 0.44, rz: 0.92, ox: side * 0.04, oz: 0.14, frontPower: 1.15, backBias: 0.92 },
      { y: soleY + 0.62, rx: 0.38, rz: 0.58, ox: side * 0.02, oz: -0.06, frontPower: 1.08, backBias: 0.9 },
      { y: soleY + 0.84, rx: 0.34, rz: 0.42, ox: side * 0.02, oz: -0.14 },
    ];
    addSkinMesh(kneePivot, track(createAnatomicalLoftGeo(footInstepStations, 26, 12)));

    // 5 Anatomical Human Toes (flush on y = soleY, warm skin tip tint)
    const toeSpecs = [
      { xOff: -0.27, zPos: 1.36, len: 0.44, r: 0.11 }, // Hallux (big toe)
      { xOff: -0.09, zPos: 1.38, len: 0.42, r: 0.075 },
      { xOff: 0.07, zPos: 1.33, len: 0.36, r: 0.068 },
      { xOff: 0.21, zPos: 1.26, len: 0.3, r: 0.062 },
      { xOff: 0.33, zPos: 1.16, len: 0.24, r: 0.055 }, // Little toe
    ];
    for (const toe of toeSpecs) {
      const toeGeo = track(new THREE.CapsuleGeometry(toe.r, toe.len, 6, 10));
      toeGeo.rotateX(Math.PI / 2);
      applyVertexColors(toeGeo, (_x, _y, z) => {
        const tipWarmth = z > 0.1 ? 0.05 : 0;
        return [1.0, 0.96 - tipWarmth, 0.94 - tipWarmth * 1.1];
      });
      const toeMesh = makeMesh(toeGeo, mats.skin);
      toeMesh.position.set(side * toe.xOff, soleY + toe.r + 0.01, toe.zPos);
      kneePivot.add(toeMesh);
      skinMeshes.push(toeMesh);
    }

    // Muscle Shin: Gastrocnemius medial & lateral heads, Soleus, Tibialis Anterior, Achilles Tendon
    shinMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [-side * 0.16, -0.35, -0.32],
              [-side * 0.22, -1.35, -0.58],
              [-side * 0.12, -2.35, -0.44],
            ],
            0.16,
            0.34,
            0.14,
            12,
            10,
          ),
        ),
        mats.musclePrimary,
      ),
    );
    shinMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [side * 0.18, -0.35, -0.32],
              [side * 0.24, -1.28, -0.56],
              [side * 0.14, -2.25, -0.42],
            ],
            0.16,
            0.32,
            0.14,
            12,
            10,
          ),
        ),
        mats.muscleDeep,
      ),
    );
    // Tibialis anterior & fibularis lateral
    shinMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [side * 0.18, -0.55, 0.1],
              [side * 0.22, -1.9, 0.14],
              [side * 0.06, -3.55, 0.08],
            ],
            0.14,
            0.24,
            0.09,
            12,
            10,
          ),
        ),
        mats.musclePrimary,
      ),
    );
    // Prominent ivory Achilles (calcaneal) tendon & patellar ligament
    shinMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [0, -2.15, -0.46],
              [0, -3.25, -0.38],
              [0, soleY + 0.36, -0.42],
            ],
            0.22,
            0.11,
            0.14,
            12,
            8,
          ),
        ),
        mats.tendonFascia,
      ),
    );
    shinMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [0, 0.0, 0.38],
              [0, -0.38, 0.36],
              [0, -0.72, 0.26],
            ],
            0.15,
            0.12,
            0.11,
            8,
            8,
          ),
        ),
        mats.tendonFascia,
      ),
    );
    // Foot extensor tendons over dorsal arch
    for (const tx of [-0.18, -0.06, 0.06, 0.18, 0.28]) {
      shinMuscleGroup.add(
        makeMesh(
          track(
            createTaperedMuscleGeo(
              [
                [side * 0.02, soleY + 0.68, 0.05],
                [side * tx * 0.85, soleY + 0.4, 0.68],
                [side * tx, soleY + 0.18, 1.18],
              ],
              0.04,
              0.032,
              0.025,
              8,
              6,
            ),
          ),
          mats.tendonFascia,
        ),
      );
    }

    // Bone Shin: Patella Kneecap, Paired Tibia & Fibula, Calcaneus & 5 Metatarsals/Phalanges
    const patella = makeMesh(track(new THREE.SphereGeometry(0.22, 12, 10)), mats.corticalBone);
    patella.scale.set(1.0, 1.1, 0.62);
    patella.position.set(0, 0.04, 0.36);
    shinBoneGroup.add(patella);

    const tibialPlateau = makeMesh(
      track(new THREE.CylinderGeometry(0.32, 0.22, 0.42, 12)),
      mats.corticalBone,
    );
    tibialPlateau.scale.set(1.2, 1.0, 0.9);
    tibialPlateau.position.set(0, -0.25, -0.04);
    shinBoneGroup.add(tibialPlateau);

    // Medial stout Tibia
    shinBoneGroup.add(
      makeBoneShaft(
        [
          [-side * 0.04, -0.32, -0.04],
          [-side * 0.05, -2.05, -0.06],
          [-side * 0.06, soleY + 0.68, -0.1],
        ],
        0.18,
        0.13,
        0.17,
        14,
        10,
      ),
    );
    // Lateral slender Fibula
    shinBoneGroup.add(
      makeBoneShaft(
        [
          [side * 0.26, -0.45, -0.14],
          [side * 0.24, -2.15, -0.18],
          [side * 0.2, soleY + 0.62, -0.14],
        ],
        0.09,
        0.06,
        0.1,
        14,
        8,
      ),
    );
    // Tarsals & Calcaneus heel bone
    const calcaneus = makeBoneShaft(
      [
        [0, soleY + 0.56, -0.12],
        [0, soleY + 0.28, -0.24],
        [0, soleY + 0.22, -0.52],
      ],
      0.16,
      0.17,
      0.15,
      8,
      8,
    );
    shinBoneGroup.add(calcaneus);

    for (const toe of toeSpecs) {
      shinBoneGroup.add(
        makeBoneShaft(
          [
            [side * toe.xOff * 0.62, soleY + 0.42, 0.16],
            [side * toe.xOff * 0.88, soleY + 0.2, 0.78],
            [side * toe.xOff, soleY + 0.1, toe.zPos + toe.len * 0.45],
          ],
          0.055,
          0.042,
          0.04,
          10,
          7,
        ),
      );
    }

    const footShadow = new THREE.Mesh(
      track(new THREE.CircleGeometry(1.75, 28)),
      mats.contactShadow,
    );
    footShadow.rotation.x = -Math.PI / 2;
    footShadow.position.set(side * (P.hipHalfSpanX + 0.04), 0.02, 0.24);
    root.add(footShadow);

    return { hipPivot: legGroup, kneePivot, footShadow };
  };

  const leftLegRig = buildLeg(1);
  const rightLegRig = buildLeg(-1);

  // =========================================================================
  // 2. THORAX, ABDOMEN, VERTEBRAL COLUMN & RIBCAGE (world y = 10.2 .. 15.2)
  // =========================================================================
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, P.torsoBaseY, 0);
  root.add(torsoGroup);

  const ribBreathGroup = new THREE.Group();
  torsoGroup.add(ribBreathGroup);

  const torsoMuscleGroup = new THREE.Group();
  const torsoBoneGroup = new THREE.Group();
  ribBreathGroup.add(torsoMuscleGroup, torsoBoneGroup);
  muscleGroups.push(torsoMuscleGroup);
  skeletonGroups.push(torsoBoneGroup);

  // Skin Torso: High-resolution sculpted adult trunk (clavicles, jugular notch, pectorals, costal arch, navel, spine)
  const torsoStations: ProfileStation[] = [
    { y: -0.55, rx: 1.22, rz: 0.82, oz: 0.04, creaseX: 0.05, frontPower: 1.02, backBias: 1.02 },
    { y: 0.1, rx: 1.38, rz: 0.94, oz: 0.05, creaseX: 0.1, frontPower: 1.06, backBias: 1.0 },
    { y: 0.95, rx: 1.4, rz: 0.99, oz: 0.07, creaseX: 0.13, frontPower: 1.08, backBias: 0.98 },
    { y: 2.05, rx: 1.62, rz: 1.13, oz: 0.12, creaseX: 0.16, frontPower: 1.1, backBias: 0.96 },
    { y: 3.15, rx: 1.9, rz: 1.25, oz: 0.19, creaseX: 0.2, frontPower: 1.13, backBias: 0.95 },
    { y: 3.95, rx: 1.97, rz: 1.22, oz: 0.15, creaseX: 0.18, frontPower: 1.08, backBias: 0.96 },
    { y: 4.55, rx: 1.5, rz: 0.96, oz: 0.04, creaseX: 0.12, frontPower: 1.02, backBias: 0.98 },
    { y: 4.92, rx: 0.72, rz: 0.65, oz: -0.04, creaseX: 0.06 },
  ];
  addSkinMesh(
    ribBreathGroup,
    track(
      createAnatomicalLoftGeo(
        torsoStations,
        48,
        36,
        true,
        (_u, _v, _theta, x, y, z) => {
          let dz = 0;
          const ax = Math.abs(x);
          if (z > 0.22) {
            // Suprasternal (jugular) fossa + bilateral clavicular collarbones
            const jugularFossa = gauss2(x, 0, 0.22, y, 4.24, 0.18);
            const clavY = 4.18 + ax * 0.08;
            const clavicleRidge =
              smoothStep(0.18, 0.45, ax) *
              (1 - smoothStep(1.45, 1.85, ax)) *
              Math.exp(-(((y - clavY) / 0.12) ** 2));
            // Smooth pectoralis relief + soft inframammary lower crease
            const pecMound =
              (gauss2(ax, 0.88, 0.62, y, 3.45, 0.52)) * 0.092;
            const infraCrease =
              smoothStep(0.2, 0.55, ax) *
              (1 - smoothStep(1.3, 1.65, ax)) *
              Math.exp(-(((y - 2.84) / 0.14) ** 2)) *
              0.036;
            // Subtle linea semilunaris + umbilicus (navel) dimple
            const navel = gauss2(x, 0, 0.085, y, 0.1, 0.085) * 0.068;
            const absOutline = gauss2(ax, 0.52, 0.12, y, 1.35, 0.85) * 0.025;
            dz += clavicleRidge * 0.072 + pecMound - jugularFossa * 0.085 - infraCrease - navel - absOutline;
          } else if (z < -0.22) {
            // Posterior spinal furrow, erector spinae ridges & scapulae
            const spineGroove =
              Math.exp(-((x / 0.16) ** 2)) * smoothStep(-0.4, 4.3, y) * 0.072;
            const erectors =
              gauss2(ax, 0.38, 0.2, y, 1.6, 1.8) * 0.05;
            const scapula =
              gauss2(ax, 0.96, 0.42, y, 3.35, 0.65) * 0.062;
            dz += spineGroove - erectors - scapula;
          }
          return [x, y, z + dz];
        },
        (x, y, z) => {
          const ax = Math.abs(x);
          const navelAo = z > 0 ? gauss2(x, 0, 0.1, y, 0.1, 0.1) * 0.12 : 0;
          const axillaAo = gauss2(ax, 1.75, 0.35, y, 3.1, 0.5) * 0.07;
          const clavicleHighlight = z > 0.3 ? gauss2(ax, 0.9, 0.5, y, 4.24, 0.18) * 0.03 : 0;
          const shade = 1 - navelAo - axillaAo + clavicleHighlight;
          return [Math.min(1, shade), Math.min(1, shade * 0.97), Math.min(1, shade * 0.95)];
        },
      ),
    ),
  );

  // Deep muscular trunk core inside superficial Écorché muscles (prevents hollow gaps!)
  const torsoDeepCore = torsoStations.map((s) => ({
    ...s,
    rx: s.rx * 0.9,
    rz: s.rz * 0.89,
  }));
  torsoMuscleGroup.add(
    makeMesh(track(createAnatomicalLoftGeo(torsoDeepCore, 28, 18)), mats.muscleDeep),
  );

  // Muscle Layer: Pectoralis Major, Rectus Abdominis, Obliques, Serratus, Trapezius, Latissimus, Linea Alba
  // Ivory Linea Alba & Thoracolumbar Fascia
  torsoMuscleGroup.add(
    makeMesh(
      track(
        createTaperedMuscleGeo(
          [
            [0, -0.35, 1.0],
            [0, 1.0, 1.12],
            [0, 2.35, 1.28],
            [0, 3.85, 1.24],
          ],
          0.11,
          0.14,
          0.18,
          14,
          8,
        ),
      ),
      mats.tendonFascia,
    ),
  );
  torsoMuscleGroup.add(
    makeMesh(
      track(
        createContouredArmorShellGeo(
          torsoStations.slice(0, 3),
          2.38,
          Math.PI * 2 - 2.38,
          0.04,
          12,
          8,
        ),
      ),
      mats.tendonFascia,
    ),
  );

  for (const side of [-1, 1] as const) {
    // Rectus Abdominis (3 flattened anatomical muscular bellies along anterior abdomen)
    for (let seg = 0; seg < 3; seg++) {
      const sy = 0.28 + seg * 0.72;
      const zOff = 0.89 + seg * 0.11;
      const abBelly = makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [side * 0.34, sy - 0.25, zOff],
              [side * 0.37, sy, zOff + 0.045],
              [side * 0.35, sy + 0.25, zOff + 0.02],
            ],
            0.13,
            0.185,
            0.13,
            8,
            10,
          ),
        ),
        mats.musclePrimary,
      );
      torsoMuscleGroup.add(abBelly);
    }

    // Pectoralis Major (upper clavicular + lower sternal heads sweeping toward arm)
    torsoMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [side * 0.24, 3.92, 1.22],
              [side * 1.1, 3.85, 1.26],
              [side * 2.05, 3.56, 0.56],
            ],
            0.3,
            0.42,
            0.2,
            14,
            10,
          ),
        ),
        mats.musclePrimary,
      ),
    );
    torsoMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [side * 0.24, 3.12, 1.32],
              [side * 1.15, 3.36, 1.32],
              [side * 2.08, 3.55, 0.45],
            ],
            0.34,
            0.48,
            0.2,
            14,
            10,
          ),
        ),
        mats.musclePrimary,
      ),
    );

    // External Obliques & Serratus Anterior slips
    torsoMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [side * 0.98, 0.1, 0.86],
              [side * 1.36, 1.05, 0.54],
              [side * 1.54, 1.98, 0.12],
            ],
            0.22,
            0.38,
            0.26,
            12,
            10,
          ),
        ),
        mats.muscleDeep,
      ),
    );
    for (let s = 0; s < 3; s++) {
      const sy = 2.08 + s * 0.38;
      torsoMuscleGroup.add(
        makeMesh(
          track(
            createTaperedMuscleGeo(
              [
                [side * 1.18, sy - 0.14, 0.85],
                [side * 1.62, sy + 0.04, 0.38],
                [side * 1.64, sy + 0.18, -0.35],
              ],
              0.09,
              0.15,
              0.11,
              10,
              8,
            ),
          ),
          mats.musclePrimary,
        ),
      );
    }

    // Posterior Trapezius & Latissimus Dorsi
    torsoMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [side * 0.18, 4.92, -0.58],
              [side * 0.88, 4.35, -0.86],
              [side * 1.78, 4.1, -0.38],
            ],
            0.28,
            0.42,
            0.18,
            12,
            10,
          ),
        ),
        mats.musclePrimary,
      ),
    );
    torsoMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [side * 0.22, 2.35, -0.96],
              [side * 1.18, 2.85, -0.92],
              [side * 1.92, 3.55, -0.22],
            ],
            0.28,
            0.52,
            0.22,
            14,
            10,
          ),
        ),
        mats.muscleDeep,
      ),
    );
  }

  // Bone Layer: Vertebral Column (L5..T1), Sternum, Costal Cartilage, 10 Rib Pairs, Clavicles, Scapulae
  for (let v = 0; v < 14; v++) {
    const vy = -0.3 + v * 0.37;
    const zCurve = -0.78 - Math.sin((v / 13) * Math.PI) * 0.16;
    const vertBody = makeMesh(
      track(new THREE.CylinderGeometry(0.22, 0.24, 0.26, 12)),
      mats.corticalBone,
    );
    vertBody.position.set(0, vy, zCurve);
    torsoBoneGroup.add(vertBody);

    const disc = makeMesh(
      track(new THREE.CylinderGeometry(0.21, 0.21, 0.08, 12)),
      mats.cartilage,
    );
    disc.position.set(0, vy + 0.17, zCurve);
    torsoBoneGroup.add(disc);

    const spinous = makeMesh(
      track(new THREE.BoxGeometry(0.1, 0.14, 0.26)),
      mats.corticalBone,
    );
    spinous.position.set(0, vy - 0.04, zCurve - 0.22);
    spinous.rotation.x = 0.25;
    torsoBoneGroup.add(spinous);
  }

  // Sternum (Manubrium + Body)
  const manubrium = makeMesh(track(new THREE.CylinderGeometry(0.28, 0.19, 0.56, 8)), mats.corticalBone);
  manubrium.scale.set(1.2, 1.0, 0.38);
  manubrium.position.set(0, 4.02, 0.92);
  manubrium.rotation.x = -0.22;
  torsoBoneGroup.add(manubrium);

  const sternumBody = makeMesh(track(new THREE.BoxGeometry(0.28, 1.25, 0.14)), mats.corticalBone);
  sternumBody.position.set(0, 3.16, 1.08);
  sternumBody.rotation.x = -0.06;
  torsoBoneGroup.add(sternumBody);

  // 10 Pairs of Anatomical Ribs + Hyaline Costal Cartilage
  for (let r = 0; r < 10; r++) {
    const u = r / 9; // 0 = lower false rib, 1 = top 1st rib
    const ryBack = 1.65 + u * 2.7;
    const ryFront = ryBack - 0.36;
    const rxWidth = 1.2 + Math.sin(u * Math.PI * 0.85) * 0.48;
    const zFront = 0.72 + Math.sin(u * Math.PI * 0.75) * 0.34;
    const zBack = -0.82 - Math.sin(u * Math.PI) * 0.14;

    for (const side of [-1, 1] as const) {
      const ribCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.18, ryBack, zBack),
        new THREE.Vector3(side * rxWidth * 0.88, ryBack - 0.12, -0.45),
        new THREE.Vector3(side * rxWidth, (ryBack + ryFront) * 0.5, 0.22),
        new THREE.Vector3(side * (rxWidth * 0.54), ryFront, zFront),
      ]);
      torsoBoneGroup.add(
        makeMesh(track(new THREE.TubeGeometry(ribCurve, 18, 0.058, 7, false)), mats.corticalBone),
      );

      // True & upper false ribs connect anteriorly via hyaline costal cartilage
      if (r >= 2) {
        const cartCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * (rxWidth * 0.54), ryFront, zFront),
          new THREE.Vector3(side * 0.16, r >= 4 ? ryFront + 0.1 : 2.58, 1.02),
        ]);
        torsoBoneGroup.add(
          makeMesh(track(new THREE.TubeGeometry(cartCurve, 8, 0.05, 6, false)), mats.cartilage),
        );
      }
    }
  }

  for (const side of [-1, 1] as const) {
    // S-curved Clavicle (Collarbone) articulating directly with acromion at x = ±1.92
    torsoBoneGroup.add(
      makeBoneShaft(
        [
          [side * 0.2, 4.22, 0.88],
          [side * 1.05, 4.32, 0.56],
          [side * 1.92, 4.08, 0.04],
        ],
        0.1,
        0.075,
        0.11,
        14,
        8,
      ),
    );

    // Triangular Scapula + Acromion Process connecting seamlessly to humeral head
    const scapPts: [number, number][] = [
      [0.44, 3.98],
      [1.76, 3.88],
      [1.24, 2.85],
      [0.54, 2.28],
    ];
    const sShape = new THREE.Shape();
    const ord = side === 1 ? scapPts : [...scapPts].reverse();
    sShape.moveTo(ord[0][0] * side, ord[0][1]);
    for (let i = 1; i < ord.length; i++) sShape.lineTo(ord[i][0] * side, ord[i][1]);
    sShape.closePath();
    const scapGeo = track(
      new THREE.ExtrudeGeometry(sShape, {
        depth: 0.075,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.02,
        bevelSegments: 2,
      }),
    );
    const scap = makeMesh(scapGeo, mats.corticalBone);
    scap.position.set(0, 0, -0.96);
    scap.rotation.y = side * 0.28;
    torsoBoneGroup.add(scap);

    // Scapular spine extending to acromion tip
    torsoBoneGroup.add(
      makeBoneShaft(
        [
          [side * 0.5, 3.68, -0.88],
          [side * 1.32, 3.88, -0.58],
          [side * 1.9, 4.04, -0.06],
        ],
        0.06,
        0.08,
        0.1,
        10,
        8,
      ),
    );
  }

  // =========================================================================
  // 3. UPPER EXTREMITIES: DELTOIDS, BICEPS, FOREARM, 5-FINGER HANDS
  // =========================================================================
  const buildArm = (side: -1 | 1) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(side * P.shoulderHalfSpanX, P.shoulderLocalY, 0.0);
    torsoGroup.add(shoulderPivot);

    const armAssembly = new THREE.Group();
    armAssembly.position.set(0, -0.32, 0);
    armAssembly.rotation.z = side * 0.07;
    armAssembly.rotation.x = -0.04;
    shoulderPivot.add(armAssembly);

    const upperArmMuscleGroup = new THREE.Group();
    const upperArmBoneGroup = new THREE.Group();
    armAssembly.add(upperArmMuscleGroup, upperArmBoneGroup);
    muscleGroups.push(upperArmMuscleGroup);
    skeletonGroups.push(upperArmBoneGroup);

    // Seamless Sculpted Skin Deltoid Cap + Upper Arm (tucks smoothly inside shoulder slope)
    const shoulderSkinDome = makeMesh(
      applyVertexColors(track(new THREE.SphereGeometry(0.63, 18, 14))),
      mats.skin,
    );
    shoulderSkinDome.scale.set(0.92, 1.0, 1.0);
    shoulderSkinDome.position.set(-side * 0.18, 0.04, 0);
    armAssembly.add(shoulderSkinDome);
    skinMeshes.push(shoulderSkinDome);

    const upperArmStations: ProfileStation[] = [
      { y: -P.upperArmLengthU - 0.1, rx: 0.4, rz: 0.42, oz: 0.02 },
      { y: -2.1, rx: 0.54, rz: 0.6, oz: 0.04, frontPower: 1.12, backBias: 1.1 },
      { y: -1.1, rx: 0.58, rz: 0.64, oz: 0.04, frontPower: 1.14, backBias: 1.1 },
      { y: -0.25, rx: 0.65, rz: 0.71, ox: -side * 0.09, oz: 0.0 },
      { y: 0.34, rx: 0.52, rz: 0.58, ox: -side * 0.28, oz: -0.02 },
    ];
    addSkinMesh(armAssembly, track(createAnatomicalLoftGeo(upperArmStations, 28, 18)));

    // Deep upper-arm muscle substrate
    const upperArmDeepCore = upperArmStations.map((s) => ({
      ...s,
      rx: s.rx * 0.85,
      rz: s.rz * 0.85,
    }));
    upperArmMuscleGroup.add(
      makeMesh(track(createAnatomicalLoftGeo(upperArmDeepCore, 20, 12)), mats.muscleDeep),
    );

    // Contoured Multi-Head Deltoid Shell (replaces bulging sphere-tube!)
    upperArmMuscleGroup.add(
      makeMesh(
        track(
          createContouredArmorShellGeo(
            upperArmStations.slice(2),
            side === 1 ? 0.15 : Math.PI * 2 - 2.98,
            side === 1 ? 2.98 : Math.PI * 2 - 0.15,
            0.08,
            14,
            10,
          ),
        ),
        mats.musclePrimary,
      ),
    );
    upperArmMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [0, -0.55, 0.22],
              [0, -1.75, 0.3],
              [0, -3.05, 0.16],
            ],
            0.18,
            0.34,
            0.12,
            12,
            10,
          ),
        ),
        mats.musclePrimary,
      ),
    );
    upperArmMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [0, -0.55, -0.22],
              [0, -1.55, -0.32],
              [0, -2.95, -0.18],
            ],
            0.2,
            0.36,
            0.14,
            12,
            10,
          ),
        ),
        mats.muscleDeep,
      ),
    );
    upperArmMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [0, -2.25, -0.28],
              [0, -3.15, -0.2],
            ],
            0.18,
            0.14,
            0.12,
            8,
            8,
          ),
        ),
        mats.tendonFascia,
      ),
    );

    // Bone Upper Arm: Humerus (Head, Shaft, Distal Condyle)
    const humeralHead = makeMesh(track(new THREE.SphereGeometry(0.24, 12, 10)), mats.corticalBone);
    humeralHead.position.set(-side * 0.12, 0.02, 0);
    upperArmBoneGroup.add(humeralHead);

    upperArmBoneGroup.add(
      makeBoneShaft(
        [
          [-side * 0.08, 0.0, 0],
          [0, -1.55, 0.04],
          [0, -P.upperArmLengthU, 0.0],
        ],
        0.16,
        0.13,
        0.2,
        14,
        10,
      ),
    );
    const elbowCondyle = makeMesh(
      track(new THREE.CylinderGeometry(0.16, 0.16, 0.48, 12)),
      mats.corticalBone,
    );
    elbowCondyle.rotation.z = Math.PI / 2;
    elbowCondyle.position.set(0, -P.upperArmLengthU, 0);
    upperArmBoneGroup.add(elbowCondyle);

    // Forearm & Hand
    const forearmGroup = new THREE.Group();
    forearmGroup.position.set(0, -P.upperArmLengthU, 0);
    forearmGroup.rotation.x = -0.18;
    forearmGroup.rotation.z = -side * 0.05;
    armAssembly.add(forearmGroup);

    const forearmMuscleGroup = new THREE.Group();
    const forearmBoneGroup = new THREE.Group();
    forearmGroup.add(forearmMuscleGroup, forearmBoneGroup);
    muscleGroups.push(forearmMuscleGroup);
    skeletonGroups.push(forearmBoneGroup);

    // Seamless Elbow & Wrist Skin Blends + Forearm + Deep Muscle Substrate
    const elbowSkinDome = makeMesh(
      applyVertexColors(track(new THREE.SphereGeometry(0.44, 16, 12)), (_x, _y, z) => {
        const olecranonWarm = z < -0.1 ? 0.05 : 0;
        return [1.0, 0.98 - olecranonWarm, 0.96 - olecranonWarm];
      }),
      mats.skin,
    );
    elbowSkinDome.scale.set(0.94, 1.1, 1.02);
    elbowSkinDome.position.set(0, 0.02, 0);
    forearmGroup.add(elbowSkinDome);
    skinMeshes.push(elbowSkinDome);

    const wristSkinDome = makeMesh(
      applyVertexColors(track(new THREE.SphereGeometry(0.31, 12, 10))),
      mats.skin,
    );
    wristSkinDome.scale.set(1.04, 0.8, 0.8);
    wristSkinDome.position.set(0, -P.forearmLengthU, 0.04);
    forearmGroup.add(wristSkinDome);
    skinMeshes.push(wristSkinDome);

    const forearmStations: ProfileStation[] = [
      { y: -P.forearmLengthU - 0.06, rx: 0.32, rz: 0.26, oz: 0.04 },
      { y: -1.8, rx: 0.41, rz: 0.39, oz: 0.05, backBias: 1.08 },
      { y: -0.75, rx: 0.51, rz: 0.53, ox: side * 0.02, oz: 0.06, frontPower: 1.1, backBias: 1.12 },
      { y: 0.12, rx: 0.4, rz: 0.42, oz: 0.0 },
    ];
    addSkinMesh(forearmGroup, track(createAnatomicalLoftGeo(forearmStations, 28, 18)));

    const forearmDeepCore = forearmStations.map((s) => ({
      ...s,
      rx: s.rx * 0.84,
      rz: s.rz * 0.84,
    }));
    forearmMuscleGroup.add(
      makeMesh(track(createAnatomicalLoftGeo(forearmDeepCore, 18, 10)), mats.muscleDeep),
    );

    // Muscle Forearm: Brachioradialis, Flexors, Extensors & Wrist Retinaculum
    forearmMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [side * 0.22, -0.1, 0.12],
              [side * 0.24, -1.05, 0.2],
              [side * 0.1, -2.35, 0.08],
            ],
            0.16,
            0.28,
            0.08,
            12,
            10,
          ),
        ),
        mats.musclePrimary,
      ),
    );
    forearmMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [-side * 0.16, -0.15, 0.12],
              [-side * 0.16, -1.1, 0.16],
              [-side * 0.06, -2.4, 0.06],
            ],
            0.16,
            0.25,
            0.08,
            12,
            10,
          ),
        ),
        mats.muscleDeep,
      ),
    );
    const wristRetinaculum = makeMesh(
      track(new THREE.CylinderGeometry(0.32, 0.3, 0.22, 12)),
      mats.tendonFascia,
    );
    wristRetinaculum.scale.set(1.02, 1.0, 0.78);
    wristRetinaculum.position.set(0, -P.forearmLengthU + 0.1, 0.04);
    forearmMuscleGroup.add(wristRetinaculum);

    // Bone Forearm: Paired Radius (lateral/thumb side = -side) & Ulna (medial/pinky side = +side)
    forearmBoneGroup.add(
      makeBoneShaft(
        [
          [-side * 0.13, -0.08, 0.04],
          [-side * 0.15, -1.3, 0.06],
          [-side * 0.16, -P.forearmLengthU, 0.06],
        ],
        0.09,
        0.08,
        0.13,
        12,
        8,
      ),
    );
    forearmBoneGroup.add(
      makeBoneShaft(
        [
          [side * 0.11, 0.06, -0.06],
          [side * 0.13, -1.3, -0.02],
          [side * 0.14, -P.forearmLengthU, 0.02],
        ],
        0.13,
        0.08,
        0.09,
        12,
        8,
      ),
    );

    // Articulated Human Hand (Palm + 4 Fingers + Opposable Thumb)
    const palmStations: ProfileStation[] = [
      { y: -P.forearmLengthU - 0.88, rx: 0.4, rz: 0.16, oz: 0.08 },
      { y: -P.forearmLengthU - 0.48, rx: 0.44, rz: 0.2, oz: 0.07 },
      { y: -P.forearmLengthU - 0.05, rx: 0.34, rz: 0.2, oz: 0.05 },
    ];
    addSkinMesh(forearmGroup, track(createAnatomicalLoftGeo(palmStations, 20, 8)));

    // Palmar & dorsal hand muscle + carpal bone cluster
    const palmDeepMuscle = makeMesh(
      track(
        createAnatomicalLoftGeo(
          palmStations.map((s) => ({ ...s, rx: s.rx * 0.86, rz: s.rz * 0.86 })),
          14,
          6,
        ),
      ),
      mats.muscleDeep,
    );
    forearmMuscleGroup.add(palmDeepMuscle);

    const thenarMuscle = makeMesh(track(new THREE.SphereGeometry(0.18, 10, 8)), mats.musclePrimary);
    thenarMuscle.scale.set(0.85, 1.45, 0.75);
    thenarMuscle.position.set(-side * 0.26, -P.forearmLengthU - 0.45, 0.14);
    forearmMuscleGroup.add(thenarMuscle);

    const carpals = makeMesh(track(new THREE.BoxGeometry(0.46, 0.22, 0.2)), mats.corticalBone);
    carpals.position.set(0, -P.forearmLengthU - 0.16, 0.05);
    forearmBoneGroup.add(carpals);

    const fingerSpecs = [
      { xInner: -0.27, len1: 0.36, len2: 0.26, len3: 0.2, r: 0.07, curl1: 0.14, curl2: 0.22, curl3: 0.2 }, // Index
      { xInner: -0.09, len1: 0.41, len2: 0.29, len3: 0.22, r: 0.072, curl1: 0.18, curl2: 0.26, curl3: 0.24 }, // Middle
      { xInner: 0.1, len1: 0.37, len2: 0.26, len3: 0.2, r: 0.068, curl1: 0.22, curl2: 0.3, curl3: 0.28 }, // Ring
      { xInner: 0.28, len1: 0.29, len2: 0.21, len3: 0.17, r: 0.058, curl1: 0.26, curl2: 0.34, curl3: 0.32 }, // Pinky
    ];

    for (const f of fingerSpecs) {
      // Metacarpal bone in palm
      forearmBoneGroup.add(
        makeBoneShaft(
          [
            [side * f.xInner * 0.65, -P.forearmLengthU - 0.24, 0.05],
            [side * f.xInner, -P.forearmLengthU - 0.86, 0.08],
          ],
          0.048,
          0.036,
          0.048,
          6,
          7,
        ),
      );

      // Articulated 3-phalanx skin finger
      const knuckle = new THREE.Group();
      knuckle.position.set(side * f.xInner, -P.forearmLengthU - 0.86, 0.08);
      knuckle.rotation.x = f.curl1;
      forearmGroup.add(knuckle);

      const proxSkinGeo = applyVertexColors(track(new THREE.CapsuleGeometry(f.r, f.len1 * 0.78, 4, 8)));
      const proxSkin = makeMesh(proxSkinGeo, mats.skin);
      proxSkin.position.y = -f.len1 * 0.48;
      knuckle.add(proxSkin);
      skinMeshes.push(proxSkin);

      const proxBone = makeBoneShaft(
        [
          [0, 0, 0],
          [0, -f.len1, 0],
        ],
        f.r * 0.6,
        f.r * 0.45,
        f.r * 0.55,
        6,
        6,
      );
      const proxBoneGrp = new THREE.Group();
      proxBoneGrp.add(proxBone);
      knuckle.add(proxBoneGrp);
      skeletonGroups.push(proxBoneGrp);

      const pipJoint = new THREE.Group();
      pipJoint.position.y = -f.len1;
      pipJoint.rotation.x = f.curl2;
      knuckle.add(pipJoint);

      const midSkinGeo = applyVertexColors(
        track(new THREE.CapsuleGeometry(f.r * 0.88, f.len2 * 0.76, 4, 8)),
      );
      const midSkin = makeMesh(midSkinGeo, mats.skin);
      midSkin.position.y = -f.len2 * 0.48;
      pipJoint.add(midSkin);
      skinMeshes.push(midSkin);

      const midBoneGrp = new THREE.Group();
      midBoneGrp.add(
        makeBoneShaft(
          [
            [0, 0, 0],
            [0, -f.len2, 0],
          ],
          f.r * 0.52,
          f.r * 0.4,
          f.r * 0.45,
          6,
          6,
        ),
      );
      pipJoint.add(midBoneGrp);
      skeletonGroups.push(midBoneGrp);

      const dipJoint = new THREE.Group();
      dipJoint.position.y = -f.len2;
      dipJoint.rotation.x = f.curl3;
      pipJoint.add(dipJoint);

      const distSkinGeo = applyVertexColors(
        track(new THREE.CapsuleGeometry(f.r * 0.78, f.len3 * 0.65, 4, 8)),
        (_x, y) => {
          const tipWarm = y < -f.len3 * 0.2 ? 0.06 : 0;
          return [1.0, 0.96 - tipWarm, 0.94 - tipWarm];
        },
      );
      const distSkin = makeMesh(distSkinGeo, mats.skin);
      distSkin.position.y = -f.len3 * 0.46;
      dipJoint.add(distSkin);
      skinMeshes.push(distSkin);

      const distBoneGrp = new THREE.Group();
      distBoneGrp.add(
        makeBoneShaft(
          [
            [0, 0, 0],
            [0, -f.len3, 0],
          ],
          f.r * 0.45,
          f.r * 0.34,
          f.r * 0.34,
          6,
          6,
        ),
      );
      dipJoint.add(distBoneGrp);
      skeletonGroups.push(distBoneGrp);
    }

    // Opposable Thumb
    const thumbBase = new THREE.Group();
    thumbBase.position.set(-side * 0.38, -P.forearmLengthU - 0.56, 0.18);
    thumbBase.rotation.z = -side * 0.48;
    thumbBase.rotation.x = 0.28;
    thumbBase.rotation.y = side * 0.38;
    forearmGroup.add(thumbBase);

    const thumbSkin = makeMesh(
      applyVertexColors(track(new THREE.CapsuleGeometry(0.088, 0.52, 5, 8))),
      mats.skin,
    );
    thumbSkin.position.y = -0.34;
    thumbBase.add(thumbSkin);
    skinMeshes.push(thumbSkin);

    const thumbBoneGrp = new THREE.Group();
    thumbBoneGrp.add(
      makeBoneShaft(
        [
          [0, 0.14, 0],
          [0, -0.28, 0],
          [side * 0.05, -0.62, 0.06],
        ],
        0.055,
        0.044,
        0.04,
        8,
        6,
      ),
    );
    thumbBase.add(thumbBoneGrp);
    skeletonGroups.push(thumbBoneGrp);

    return { shoulderPivot: armAssembly, elbowPivot: forearmGroup };
  };

  const leftArmRig = buildArm(1);
  const rightArmRig = buildArm(-1);

  // =========================================================================
  // 4. CERVICAL NECK & SCULPTED ANATOMICAL HUMAN HEAD (world y = 14.9 .. 17.8)
  // =========================================================================
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, P.neckBaseY - P.torsoBaseY, -0.02);
  torsoGroup.add(neckGroup);

  const neckMuscleGroup = new THREE.Group();
  const neckBoneGroup = new THREE.Group();
  neckGroup.add(neckMuscleGroup, neckBoneGroup);
  muscleGroups.push(neckMuscleGroup);
  skeletonGroups.push(neckBoneGroup);

  const neckStations: ProfileStation[] = [
    { y: -0.34, rx: 0.78, rz: 0.68, oz: -0.06, creaseX: 0.06 },
    { y: 0.55, rx: 0.58, rz: 0.58, oz: 0.0, creaseX: 0.04 },
    { y: 1.25, rx: 0.55, rz: 0.58, oz: 0.06 },
    { y: 1.75, rx: 0.54, rz: 0.58, oz: 0.1 },
  ];
  addSkinMesh(
    neckGroup,
    track(
      createAnatomicalLoftGeo(neckStations, 30, 14, true, undefined, (_x, y, z) => {
        const submentalShadow = y > 1.3 && z > 0.2 ? 0.08 : 0;
        return [1 - submentalShadow * 0.4, 0.97 - submentalShadow * 0.8, 0.96 - submentalShadow];
      }),
    ),
  );

  for (const side of [-1, 1] as const) {
    // Sternocleidomastoid muscle strap
    neckMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [side * 0.14, 0.02, 0.58],
              [side * 0.42, 0.85, 0.36],
              [side * 0.56, 1.65, -0.02],
            ],
            0.1,
            0.16,
            0.1,
            12,
            8,
          ),
        ),
        mats.musclePrimary,
      ),
    );
  }

  // Cervical Spine (C1-C7)
  for (let c = 0; c < 6; c++) {
    const cv = makeMesh(track(new THREE.CylinderGeometry(0.17, 0.18, 0.19, 10)), mats.corticalBone);
    cv.position.set(0, 0.12 + c * 0.26, -0.16 + c * 0.02);
    neckBoneGroup.add(cv);
  }

  // Head Group (world y = 16.45, top crown = 17.80)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, P.headCenterY - P.neckBaseY, 0.14);
  neckGroup.add(headGroup);

  const headMuscleGroup = new THREE.Group();
  const headBoneGroup = new THREE.Group();
  headGroup.add(headMuscleGroup, headBoneGroup);
  muscleGroups.push(headMuscleGroup);
  skeletonGroups.push(headBoneGroup);

  // High-Resolution Sculpted Cranium & Face (orbital sockets, brow ridge, cheekbones, nasal bridge, philtrum, jawline)
  const craniumStations: ProfileStation[] = [
    { y: -1.04, rx: 0.28, rz: 0.38, oz: 0.48, frontPower: 1.22, backBias: 0.82 }, // Chin
    { y: -0.66, rx: 0.56, rz: 0.72, oz: 0.28, frontPower: 1.15, backBias: 0.94 }, // Jaw / Lips
    { y: -0.18, rx: 0.74, rz: 0.88, oz: 0.12, frontPower: 1.1, backBias: 1.02 }, // Cheekbones
    { y: 0.24, rx: 0.78, rz: 0.96, oz: 0.04, frontPower: 1.06, backBias: 1.06 }, // Brow / Temple
    { y: 0.72, rx: 0.76, rz: 0.98, oz: -0.04, frontPower: 1.04, backBias: 1.06 }, // Forehead / Parietal
    { y: 1.14, rx: 0.58, rz: 0.78, oz: -0.1, frontPower: 1.02, backBias: 1.04 },
    { y: 1.35, rx: 0.24, rz: 0.34, oz: -0.14 }, // Crown at world y = 17.80
  ];
  addSkinMesh(
    headGroup,
    track(
      createAnatomicalLoftGeo(
        craniumStations,
        48,
        36,
        true,
        (_u, _v, _theta, x, y, z) => {
          if (z <= 0.2) return [x, y, z];
          const ax = Math.abs(x);
          // Deep recessed eye sockets so eyeballs sit realistically inside orbits
          const eyeSocket = gauss2(ax, 0.27, 0.155, y, 0.15, 0.115) * 0.145;
          // Brow ridge & glabella
          const browRidge =
            gauss2(ax, 0.25, 0.2, y, 0.36, 0.085) * 0.052 +
            gauss2(x, 0, 0.12, y, 0.32, 0.1) * 0.036;
          // Nasal bridge flowing seamlessly from glabella
          const nasalBridge =
            Math.exp(-((x / 0.082) ** 2)) * smoothStep(-0.24, 0.12, y) * (1 - smoothStep(0.2, 0.34, y)) * 0.085;
          // Zygomatic cheekbones + buccal cheek hollow below
          const cheekbone = gauss2(ax, 0.44, 0.18, y, -0.04, 0.13) * 0.065;
          const cheekHollow = gauss2(ax, 0.44, 0.16, y, -0.38, 0.17) * 0.042;
          // Perioral mouth mound, philtrum & mentolabial chin crease
          const mouthMound = gauss2(x, 0, 0.23, y, -0.54, 0.15) * 0.045;
          const philtrum = gauss2(x, 0, 0.04, y, -0.38, 0.075) * 0.024;
          const chinCrease = gauss2(x, 0, 0.18, y, -0.74, 0.07) * 0.042;
          const chinTip = gauss2(x, 0, 0.16, y, -0.9, 0.1) * 0.042;
          const dx = Math.sign(x) * (gauss2(ax, 0.56, 0.16, y, -0.62, 0.18) * 0.04);
          const dz =
            browRidge +
            nasalBridge +
            cheekbone +
            mouthMound +
            chinTip -
            eyeSocket -
            cheekHollow -
            philtrum -
            chinCrease;
          return [x + dx, y, z + dz];
        },
        (x, y, z) => {
          const ax = Math.abs(x);
          const socketAo = z > 0.35 ? gauss2(ax, 0.27, 0.16, y, 0.15, 0.12) * 0.14 : 0;
          const chinShadow = y < -0.78 && z > 0.15 ? 0.08 : 0;
          const cheekBlush = z > 0.35 ? gauss2(ax, 0.36, 0.22, y, -0.06, 0.18) * 0.07 : 0;
          const noseBlush = z > 0.6 ? gauss2(x, 0, 0.11, y, -0.2, 0.12) * 0.065 : 0;
          const r = Math.min(1, 1.0 - socketAo * 0.85 - chinShadow * 0.7 + cheekBlush * 0.02);
          const g = Math.min(1, 0.96 - socketAo - chinShadow * 0.9 - cheekBlush * 0.75 - noseBlush * 0.7);
          const b = Math.min(1, 0.94 - socketAo * 1.05 - chinShadow - cheekBlush * 0.85 - noseBlush * 0.8);
          return [r, g, b];
        },
      ),
    ),
  );

  // Sculpted Anatomical Nose (dorsum flowing from glabella, refined tip, alar wings & nostril recesses)
  addSkinMesh(
    headGroup,
    track(
      createTaperedMuscleGeo(
        [
          [0, 0.26, 0.99],
          [0, 0.02, 1.07],
          [0, -0.2, 1.15],
          [0, -0.3, 1.03],
        ],
        0.044,
        0.056,
        0.054,
        14,
        10,
      ),
    ),
    mats.skin,
    (_x, y) => {
      const tipRosy = y < -0.14 ? 0.06 : 0;
      return [1.0, 0.96 - tipRosy, 0.94 - tipRosy];
    },
  );
  const nostrilMat = new THREE.MeshBasicMaterial({ color: 0x2b1815 });
  for (const side of [-1, 1] as const) {
    const ala = makeMesh(
      applyVertexColors(track(new THREE.SphereGeometry(0.056, 10, 8)), () => [1.0, 0.91, 0.89]),
      mats.skin,
    );
    ala.scale.set(0.84, 0.72, 1.02);
    ala.position.set(side * 0.068, -0.24, 1.05);
    headGroup.add(ala);
    skinMeshes.push(ala);

    const nostril = makeMesh(track(new THREE.SphereGeometry(0.022, 8, 6)), nostrilMat, false, false);
    nostril.scale.set(0.85, 0.55, 1.25);
    nostril.position.set(side * 0.038, -0.285, 1.04);
    headGroup.add(nostril);
    skinDetailMeshes.push(nostril);
  }

  // Sculpted Cupid's-Bow Human Lips + Delicate Oral Seam
  const upperLip = makeMesh(
    track(
      createTaperedMuscleGeo(
        [
          [-0.22, -0.54, 0.96],
          [-0.075, -0.495, 1.11],
          [0, -0.515, 1.135],
          [0.075, -0.495, 1.11],
          [0.22, -0.54, 0.96],
        ],
        0.016,
        0.038,
        0.016,
        16,
        8,
      ),
    ),
    mats.skinLip,
  );
  headGroup.add(upperLip);
  lipMeshes.push(upperLip);

  const lowerLip = makeMesh(
    track(
      createTaperedMuscleGeo(
        [
          [-0.19, -0.565, 0.96],
          [0, -0.595, 1.125],
          [0.19, -0.565, 0.96],
        ],
        0.016,
        0.044,
        0.016,
        14,
        8,
      ),
    ),
    mats.skinLip,
  );
  headGroup.add(lowerLip);
  lipMeshes.push(lowerLip);

  const mouthSeamMat = new THREE.MeshBasicMaterial({ color: 0x562825 });
  const mouthSeam = makeMesh(
    track(
      createTaperedMuscleGeo(
        [
          [-0.2, -0.548, 0.97],
          [-0.07, -0.538, 1.12],
          [0, -0.544, 1.138],
          [0.07, -0.538, 1.12],
          [0.2, -0.548, 0.97],
        ],
        0.004,
        0.008,
        0.004,
        12,
        6,
      ),
    ),
    mouthSeamMat,
    false,
    false,
  );
  headGroup.add(mouthSeam);
  skinDetailMeshes.push(mouthSeam);

  // Realistic Anatomical Eyes Seated Inside Orbital Sockets (Sclera + Domed Radial Iris + Pupil + Eyelids + Lashes + Feathered Brows + Ears)
  for (const side of [-1, 1] as const) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.265, 0.15, 0.85);
    eyeGroup.rotation.y = side * 0.17;
    headGroup.add(eyeGroup);

    const sclera = makeMesh(track(new THREE.SphereGeometry(0.118, 16, 14)), mats.eyeSclera);
    sclera.scale.set(1.06, 0.84, 0.86);
    eyeGroup.add(sclera);
    eyeMeshes.push(sclera);

    // Front-facing iris dome with planar centered UVs so irisTex aligns dead-center on pupil
    const irisGeo = track(new THREE.CircleGeometry(0.056, 22));
    const irisPos = irisGeo.getAttribute('position');
    const irisUv = irisGeo.getAttribute('uv');
    for (let i = 0; i < irisPos.count; i++) {
      const ix = irisPos.getX(i);
      const iy = irisPos.getY(i);
      const rNorm = Math.min(1, Math.hypot(ix, iy) / 0.056);
      irisPos.setZ(i, (1 - rNorm * rNorm) * 0.016);
      irisUv.setXY(i, 0.5 + ix / (2 * 0.056), 0.5 + iy / (2 * 0.056));
    }
    irisGeo.computeVertexNormals();
    const iris = makeMesh(irisGeo, mats.eyeIris);
    iris.position.z = 0.094;
    eyeGroup.add(iris);
    eyeMeshes.push(iris);

    const pupil = makeMesh(track(new THREE.SphereGeometry(0.025, 12, 10)), mats.eyePupil);
    pupil.scale.set(1.0, 1.0, 0.42);
    pupil.position.z = 0.106;
    eyeGroup.add(pupil);
    eyeMeshes.push(pupil);

    // Sculpted upper & lower tarsal eyelids + dark lash rim
    addSkinMesh(
      eyeGroup,
      track(
        createTaperedMuscleGeo(
          [
            [-0.125, 0.005, 0.045],
            [0, 0.062, 0.12],
            [0.125, -0.002, 0.038],
          ],
          0.018,
          0.036,
          0.018,
          12,
          8,
        ),
      ),
      mats.skin,
      () => [0.97, 0.89, 0.87],
    );
    const upperLash = makeMesh(
      track(
        createTaperedMuscleGeo(
          [
            [-0.118, 0.008, 0.055],
            [0, 0.044, 0.115],
            [0.118, 0.002, 0.048],
          ],
          0.006,
          0.011,
          0.006,
          10,
          6,
        ),
      ),
      mats.skinHair,
      false,
      false,
    );
    eyeGroup.add(upperLash);
    eyeMeshes.push(upperLash);

    addSkinMesh(
      eyeGroup,
      track(
        createTaperedMuscleGeo(
          [
            [-0.118, -0.018, 0.045],
            [0, -0.056, 0.11],
            [0.118, -0.018, 0.038],
          ],
          0.014,
          0.026,
          0.014,
          12,
          8,
        ),
      ),
      mats.skin,
      () => [0.98, 0.9, 0.88],
    );

    // Feathered anatomical eyebrows (2 layered tapered arcs hugging brow ridge)
    for (const [bOffY, bRad] of [
      [0, 0.022],
      [0.012, 0.015],
    ] as const) {
      const brow = makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [side * 0.12, 0.34 + bOffY, 0.97],
              [side * 0.29, 0.39 + bOffY, 0.94],
              [side * 0.47, 0.33 + bOffY * 0.5, 0.8],
            ],
            bRad * 0.9,
            bRad,
            bRad * 0.45,
            12,
            7,
          ),
        ),
        mats.skinHair,
      );
      headGroup.add(brow);
      hairMeshes.push(brow);
    }

    // Detailed Anatomical Outer Ear (Helix + Antihelix + Lobule)
    const ear = makeMesh(
      applyVertexColors(
        track(
          createTaperedMuscleGeo(
            [
              [side * 0.76, -0.22, -0.01],
              [side * 0.85, 0.1, -0.11],
              [side * 0.81, 0.28, 0.03],
              [side * 0.76, 0.05, 0.07],
            ],
            0.058,
            0.072,
            0.044,
            14,
            8,
          ),
        ),
        () => [1.0, 0.9, 0.88],
      ),
      mats.skin,
    );
    headGroup.add(ear);
    skinMeshes.push(ear);

    const earInner = makeMesh(
      applyVertexColors(
        track(
          createTaperedMuscleGeo(
            [
              [side * 0.75, -0.1, 0.0],
              [side * 0.8, 0.11, -0.05],
              [side * 0.76, 0.18, 0.04],
            ],
            0.032,
            0.04,
            0.028,
            10,
            6,
          ),
        ),
        () => [0.94, 0.84, 0.82],
      ),
      mats.skin,
    );
    headGroup.add(earInner);
    skinMeshes.push(earInner);
  }

  // Deep facial muscle substrate under Écorché facial straps
  const headDeepCore = craniumStations.map((s) => ({
    ...s,
    rx: s.rx * 0.91,
    rz: s.rz * 0.91,
  }));
  headMuscleGroup.add(
    makeMesh(track(createAnatomicalLoftGeo(headDeepCore, 24, 14)), mats.muscleDeep),
  );

  // Muscle Layer (Facial Écorché: Masseter, Temporalis, Orbicularis Oculi/Oris, Frontalis)
  const frontalis = makeMesh(
    track(
      createContouredArmorShellGeo(
        craniumStations.slice(3, 6),
        -0.78,
        0.78,
        0.02,
        14,
        8,
      ),
    ),
    mats.musclePrimary,
  );
  headMuscleGroup.add(frontalis);

  const galeaCap = makeMesh(
    track(
      createContouredArmorShellGeo(
        craniumStations.slice(4),
        0.55,
        Math.PI * 2 - 0.55,
        0.02,
        16,
        8,
      ),
    ),
    mats.tendonFascia,
  );
  headMuscleGroup.add(galeaCap);

  const orbOris = makeMesh(track(new THREE.TorusGeometry(0.18, 0.065, 8, 16)), mats.musclePrimary);
  orbOris.scale.set(1.25, 0.72, 0.8);
  orbOris.position.set(0, -0.56, 0.84);
  headMuscleGroup.add(orbOris);

  for (const side of [-1, 1] as const) {
    const orbOculi = makeMesh(track(new THREE.TorusGeometry(0.15, 0.048, 8, 14)), mats.musclePrimary);
    orbOculi.scale.set(1.25, 0.85, 0.7);
    orbOculi.position.set(side * 0.28, 0.14, 0.84);
    orbOculi.rotation.y = side * 0.2;
    headMuscleGroup.add(orbOculi);

    headMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [side * 0.62, 0.08, 0.28],
              [side * 0.66, -0.34, 0.26],
              [side * 0.54, -0.72, 0.22],
            ],
            0.14,
            0.2,
            0.14,
            10,
            8,
          ),
        ),
        mats.muscleDeep,
      ),
    );
    headMuscleGroup.add(
      makeMesh(
        track(
          createTaperedMuscleGeo(
            [
              [side * 0.68, 0.75, -0.08],
              [side * 0.76, 0.42, 0.02],
              [side * 0.66, 0.1, 0.16],
            ],
            0.22,
            0.22,
            0.1,
            10,
            8,
          ),
        ),
        mats.muscleDeep,
      ),
    );
  }

  // Bone Layer: Cranium Vault, Zygomatic Arches, Orbital Cavities, Mandible & Teeth
  const skullVaultStations: ProfileStation[] = [
    { y: -0.15, rx: 0.62, rz: 0.78, oz: -0.02 },
    { y: 0.3, rx: 0.71, rz: 0.89, oz: -0.02 },
    { y: 0.75, rx: 0.7, rz: 0.91, oz: -0.06 },
    { y: 1.12, rx: 0.52, rz: 0.72, oz: -0.12 },
    { y: 1.31, rx: 0.2, rz: 0.3, oz: -0.15 },
  ];
  headBoneGroup.add(makeMesh(track(createAnatomicalLoftGeo(skullVaultStations, 28, 16)), mats.corticalBone));

  // Maxilla / Midface block + Mandible Jaw
  const maxilla = makeMesh(track(new THREE.CylinderGeometry(0.46, 0.36, 0.64, 14)), mats.corticalBone);
  maxilla.scale.set(1.05, 1.0, 0.95);
  maxilla.position.set(0, -0.18, 0.36);
  headBoneGroup.add(maxilla);

  const mandible = makeBoneShaft(
    [
      [-0.54, -0.12, 0.12],
      [-0.5, -0.66, 0.24],
      [-0.22, -0.96, 0.62],
      [0, -1.02, 0.74],
      [0.22, -0.96, 0.62],
      [0.5, -0.66, 0.24],
      [0.54, -0.12, 0.12],
    ],
    0.1,
    0.13,
    0.1,
    18,
    8,
  );
  headBoneGroup.add(mandible);

  const teethArc = makeMesh(track(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 12, 1, false, -1.1, 2.2)), mats.tendonFascia);
  teethArc.position.set(0, -0.56, 0.52);
  headBoneGroup.add(teethArc);

  const orbitHollowMat = new THREE.MeshBasicMaterial({ color: 0x1e242d });
  for (const side of [-1, 1] as const) {
    const orbitRing = makeMesh(track(new THREE.TorusGeometry(0.16, 0.045, 8, 14)), mats.corticalBone);
    orbitRing.position.set(side * 0.28, 0.14, 0.78);
    orbitRing.rotation.y = side * 0.22;
    headBoneGroup.add(orbitRing);

    const orbitCavity = makeMesh(track(new THREE.CircleGeometry(0.14, 12)), orbitHollowMat, false, false);
    orbitCavity.position.set(side * 0.28, 0.14, 0.74);
    orbitCavity.rotation.y = side * 0.22;
    headBoneGroup.add(orbitCavity);

    headBoneGroup.add(
      makeBoneShaft(
        [
          [side * 0.44, 0.04, 0.68],
          [side * 0.68, 0.06, 0.32],
          [side * 0.66, 0.08, -0.02],
        ],
        0.06,
        0.048,
        0.055,
        10,
        7,
      ),
    );
  }

  // =========================================================================
  // 5. LAYER VISIBILITY SWITCHING & PHYSIOLOGICAL ARTICULATION
  // =========================================================================
  const setLayer = (layerId: AnatomyLayerId) => {
    const cfg = getAnatomyLayerConfig(layerId);
    const skinMat = cfg.skinGhost ? mats.skinGhost : mats.skin;
    const lipMat = cfg.skinGhost ? mats.skinGhost : mats.skinLip;

    for (const m of skinMeshes) {
      m.visible = cfg.skinVisible;
      m.material = skinMat;
      m.castShadow = !cfg.skinGhost;
      m.receiveShadow = !cfg.skinGhost;
    }
    for (const m of skinDetailMeshes) {
      m.visible = cfg.skinVisible && !cfg.skinGhost;
    }
    for (const m of lipMeshes) {
      m.visible = cfg.skinVisible;
      m.material = lipMat;
      m.castShadow = !cfg.skinGhost;
    }
    for (const m of hairMeshes) {
      m.visible = cfg.hairVisible;
    }
    for (const m of eyeMeshes) {
      m.visible = cfg.eyesVisible;
    }
    for (const g of muscleGroups) {
      g.visible = cfg.musclesVisible;
    }
    for (const g of skeletonGroups) {
      g.visible = cfg.skeletonVisible;
    }
  };

  setLayer('skin');

  const baseTorsoY = torsoGroup.position.y;
  const baseHeadY = headGroup.position.y;

  const update = (elapsedSec: number) => {
    const resp = computeRespiratoryState(0, true, elapsedSec);
    torsoGroup.position.y = baseTorsoY + resp.diaphragmOffsetY;
    ribBreathGroup.scale.set(resp.thoracicExpandX, 1, resp.thoracicExpandZ);
    headGroup.position.y = baseHeadY + resp.ribLiftY * 0.5;
    headGroup.rotation.x = Math.sin(elapsedSec * 0.55) * 0.015;
    headGroup.rotation.y = Math.sin(elapsedSec * 0.36) * 0.025;
  };

  const applyPose = (sim: HumanSimulationState, elapsedSec: number, groundY: number) => {
    root.position.set(sim.x, sim.y, sim.z);
    root.rotation.y = sim.yaw;

    const resp = computeRespiratoryState(Math.abs(sim.moveSpeed), sim.grounded, elapsedSec);
    const strideBob =
      sim.grounded && Math.abs(sim.moveSpeed) > 0.3
        ? Math.abs(Math.sin(sim.walkPhase)) * 0.14
        : 0;
    const squashOffset = sim.landingImpact * 0.36;

    torsoGroup.position.y = baseTorsoY + resp.diaphragmOffsetY + strideBob - squashOffset;
    torsoGroup.rotation.x = sim.torsoPitch;
    torsoGroup.rotation.y = sim.torsoYaw;
    ribBreathGroup.scale.set(resp.thoracicExpandX, 1, resp.thoracicExpandZ);

    headGroup.position.y = baseHeadY + resp.ribLiftY * 0.5;
    headGroup.rotation.x = Math.sin(elapsedSec * 0.55) * 0.015;
    headGroup.rotation.y = sim.headYaw + Math.sin(elapsedSec * 0.36) * 0.02;

    leftArmRig.shoulderPivot.rotation.x = -0.04 + sim.leftShoulderPitch;
    leftArmRig.shoulderPivot.rotation.z = 0.08 + sim.leftShoulderRoll;
    leftArmRig.elbowPivot.rotation.x = -0.18 + sim.leftElbowPitch;

    rightArmRig.shoulderPivot.rotation.x = -0.04 + sim.rightShoulderPitch;
    rightArmRig.shoulderPivot.rotation.z = -0.08 + sim.rightShoulderRoll;
    rightArmRig.elbowPivot.rotation.x = -0.18 + sim.rightElbowPitch;

    leftLegRig.hipPivot.rotation.x = sim.leftHipPitch;
    leftLegRig.kneePivot.rotation.x = sim.leftKneePitch;

    rightLegRig.hipPivot.rotation.x = sim.rightHipPitch;
    rightLegRig.kneePivot.rotation.x = sim.rightKneePitch;

    const altitude = Math.max(0, sim.y - groundY);
    const shadowY = groundY - sim.y + 0.02;
    const shadowScale = Math.max(0.45, 1.0 - altitude * 0.08);
    leftLegRig.footShadow.position.y = shadowY;
    leftLegRig.footShadow.scale.setScalar(shadowScale);
    rightLegRig.footShadow.position.y = shadowY;
    rightLegRig.footShadow.scale.setScalar(shadowScale);
  };

  return {
    group: root,
    setLayer,
    applyPose,
    update,
    dispose: () => {
      orbitHollowMat.dispose();
      nostrilMat.dispose();
      mouthSeamMat.dispose();
      geometries.forEach((g) => g.dispose());
    },
  };
}

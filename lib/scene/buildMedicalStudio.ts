import * as THREE from 'three';
import { LightingPreset } from './cameraRig';
import { MedicalMaterialLibrary } from './proceduralMaterials';

export interface MedicalStudioHandle {
  group: THREE.Group;
  setLighting: (
    preset: LightingPreset,
    scene: THREE.Scene,
    keyLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    rimLight: THREE.DirectionalLight,
  ) => void;
  dispose: () => void;
}

export function studioFloorHeightAt(): number {
  return 0;
}

/**
 * Clean, distraction-free clinical examination studio with calibrated anthropometric platform
 * and three neutral lighting presets (no desert, fog haze, glowing sci-fi rings, or props).
 */
export function buildMedicalStudio(mats: MedicalMaterialLibrary): MedicalStudioHandle {
  const group = new THREE.Group();
  group.name = 'MedicalExaminationStudio';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Smooth matte outer floor plane extending seamlessly to horizon
  const floorGeo = new THREE.CircleGeometry(140, 64);
  geometries.push(floorGeo);
  const outerFloorMat = new THREE.MeshStandardMaterial({
    color: 0x161c24,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.08,
  });
  materials.push(outerFloorMat);
  const outerFloor = new THREE.Mesh(floorGeo, outerFloorMat);
  outerFloor.rotation.x = -Math.PI / 2;
  outerFloor.position.y = -0.04;
  outerFloor.receiveShadow = true;
  group.add(outerFloor);

  // Calibrated anthropometric circular examination disc (radius 25u = 2.5m, top flush at y = 0.0)
  const platformGeo = new THREE.CylinderGeometry(25, 25.4, 0.08, 72);
  geometries.push(platformGeo);
  const platform = new THREE.Mesh(platformGeo, mats.studioPlatformMat);
  platform.position.y = -0.04;
  platform.receiveShadow = true;
  group.add(platform);

  // Subtle matte clinical rim around turntable disc
  const trimGeo = new THREE.TorusGeometry(25.15, 0.06, 10, 72);
  geometries.push(trimGeo);
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.72,
    metalness: 0.15,
  });
  materials.push(trimMat);
  const trimRing = new THREE.Mesh(trimGeo, trimMat);
  trimRing.rotation.x = Math.PI / 2;
  trimRing.position.y = 0.0;
  group.add(trimRing);

  // Smooth cyclorama studio dome (prevents harsh horizon cutoff)
  const domeGeo = new THREE.SphereGeometry(135, 32, 24);
  geometries.push(domeGeo);
  const dome = new THREE.Mesh(domeGeo, mats.studioBackdropMat);
  group.add(dome);

  const setLighting = (
    preset: LightingPreset,
    scene: THREE.Scene,
    keyLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    rimLight: THREE.DirectionalLight,
  ) => {
    if (preset === 'surgical') {
      // Bright shadowless clinical examination lighting against cool soft lab slate
      const bg = new THREE.Color(0xc5d0dc);
      scene.background = bg;
      scene.fog = new THREE.Fog(0xc5d0dc, 55, 130);
      mats.studioBackdropMat.color.setHex(0xd3dde8);
      outerFloorMat.color.setHex(0xb8c4d1);

      keyLight.color.setHex(0xfffcf7);
      keyLight.intensity = 2.4;
      keyLight.position.set(16, 28, 22);

      hemiLight.color.setHex(0xffffff);
      hemiLight.groundColor.setHex(0x9aa8b8);
      hemiLight.intensity = 1.65;

      rimLight.color.setHex(0xe2eef8);
      rimLight.intensity = 1.15;
      rimLight.position.set(-20, 18, -18);
      return;
    }

    if (preset === 'contrast') {
      // Deep obsidian anatomy theater lighting for high-relief muscle & bone definition
      const bg = new THREE.Color(0x0d1218);
      scene.background = bg;
      scene.fog = new THREE.Fog(0x0d1218, 52, 128);
      mats.studioBackdropMat.color.setHex(0x10161e);
      outerFloorMat.color.setHex(0x0b1016);

      keyLight.color.setHex(0xfff3e6);
      keyLight.intensity = 3.1;
      keyLight.position.set(22, 24, 18);

      hemiLight.color.setHex(0x7c97b8);
      hemiLight.groundColor.setHex(0x1c232d);
      hemiLight.intensity = 0.72;

      rimLight.color.setHex(0x9bd3f5);
      rimLight.intensity = 1.85;
      rimLight.position.set(-22, 17, -20);
      return;
    }

    // Default 'clinical': Balanced 5200K daylight neutral medical gallery with crisp facial & anatomical relief
    const bg = new THREE.Color(0x1b232e);
    scene.background = bg;
    scene.fog = new THREE.Fog(0x1b232e, 55, 130);
    mats.studioBackdropMat.color.setHex(0x202a37);
    outerFloorMat.color.setHex(0x151c25);

    keyLight.color.setHex(0xfff5ea);
    keyLight.intensity = 2.62;
    keyLight.position.set(20, 25, 22);

    hemiLight.color.setHex(0xdce8f5);
    hemiLight.groundColor.setHex(0x283444);
    hemiLight.intensity = 0.72;

    rimLight.color.setHex(0xbbe0f7);
    rimLight.intensity = 1.28;
    rimLight.position.set(-22, 16, -20);
  };

  return {
    group,
    setLighting,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

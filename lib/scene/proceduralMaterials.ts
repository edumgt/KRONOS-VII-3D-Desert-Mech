import * as THREE from 'three';

export interface MedicalMaterialLibrary {
  skin: THREE.MeshPhysicalMaterial;
  skinGhost: THREE.MeshPhysicalMaterial;
  skinLip: THREE.MeshStandardMaterial;
  skinHair: THREE.MeshStandardMaterial;
  eyeSclera: THREE.MeshPhysicalMaterial;
  eyeIris: THREE.MeshPhysicalMaterial;
  eyePupil: THREE.MeshPhysicalMaterial;
  musclePrimary: THREE.MeshPhysicalMaterial;
  muscleDeep: THREE.MeshPhysicalMaterial;
  tendonFascia: THREE.MeshPhysicalMaterial;
  corticalBone: THREE.MeshStandardMaterial;
  cartilage: THREE.MeshPhysicalMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  studioPlatformMat: THREE.MeshStandardMaterial;
  studioBackdropMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function createSkinMaps(maxAnisotropy: number) {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const ny = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * Math.PI * 2;
      const idx = (y * size + x) * 4;

      // Subtle epidermal micro-pore & dermal tonal warmth variation (high-value so material.color tints cleanly)
      const dermalPatch =
        Math.sin(nx * 3 + Math.cos(ny * 2)) * 0.5 +
        Math.cos(ny * 4 - nx * 2) * 0.35 +
        0.5;
      const microPore =
        Math.sin(x * 1.47 + y * 1.93) * Math.cos(x * 2.11 - y * 1.67);
      const tone = 0.94 + (dermalPatch - 0.5) * 0.04 + microPore * 0.025;

      aImg.data[idx] = Math.min(255, Math.max(210, Math.round(248 * tone)));
      aImg.data[idx + 1] = Math.min(255, Math.max(202, Math.round(240 * tone)));
      aImg.data[idx + 2] = Math.min(255, Math.max(198, Math.round(236 * tone)));
      aImg.data[idx + 3] = 255;

      const bv = Math.min(255, Math.max(0, Math.round(128 + microPore * 36)));
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(3, 3);
  albedo.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(4, 4);
  bump.anisotropy = maxAnisotropy;

  return { albedo, bump };
}

function createStriatedMuscleMaps(maxAnisotropy: number, deeper = false) {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const ny = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * Math.PI * 2;
      const idx = (y * size + x) * 4;

      // Longitudinal striated skeletal muscle fascicles + delicate perimysium septa
      const bundle = Math.sin(nx * 8 + Math.sin(ny * 2) * 0.5) * 0.5 + 0.5;
      const fiber = Math.sin(nx * 26 + Math.sin(ny * 3) * 0.9) * 0.5 + 0.5;
      const crossSarcomere = Math.sin(ny * 38 + Math.cos(nx * 6) * 0.4) * 0.14;
      const shade = Math.max(
        0,
        Math.min(1, bundle * 0.42 + fiber * 0.44 + crossSarcomere + 0.08),
      );

      // Authentic crimson skeletal muscle fiber palette with pale collagen perimysium threads
      const rBase = deeper ? 114 : 138;
      const gBase = deeper ? 28 : 36;
      const bBase = deeper ? 30 : 38;

      const highlight = Math.pow(shade, 2.4);
      aImg.data[idx] = Math.min(255, Math.round(rBase + shade * 68 + highlight * 28));
      aImg.data[idx + 1] = Math.min(255, Math.round(gBase + shade * 24 + highlight * 42));
      aImg.data[idx + 2] = Math.min(255, Math.round(bBase + shade * 22 + highlight * 38));
      aImg.data[idx + 3] = 255;

      const bv = Math.min(255, Math.max(0, Math.round(68 + bundle * 85 + fiber * 80)));
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(2, 2);
  albedo.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 2);
  bump.anisotropy = maxAnisotropy;

  return { albedo, bump };
}

function createBoneMaps(maxAnisotropy: number) {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const ny = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * Math.PI * 2;
      const idx = (y * size + x) * 4;

      const grain = Math.sin(nx * 14 + Math.sin(ny * 3) * 0.4) * 0.04;
      const marrowWarmth = Math.cos(ny * 2 + Math.sin(nx * 3)) * 0.04;
      const pores = Math.sin(x * 1.83 + y * 2.17) * Math.cos(x * 1.41 - y * 1.79) * 0.03;
      const tone = 0.94 + grain + marrowWarmth + pores;

      aImg.data[idx] = Math.min(255, Math.max(195, Math.round(238 * tone)));
      aImg.data[idx + 1] = Math.min(255, Math.max(185, Math.round(229 * tone)));
      aImg.data[idx + 2] = Math.min(255, Math.max(168, Math.round(210 * tone)));
      aImg.data[idx + 3] = 255;

      const bv = Math.min(255, Math.max(0, Math.round(128 + grain * 420 + pores * 340)));
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(2, 2);
  albedo.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 2);
  bump.anisotropy = maxAnisotropy;

  return { albedo, bump };
}

function createStudioPlatformTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  // Neutral matte clinical turntable disc
  const bgGrad = ctx.createRadialGradient(c, c, 20, c, c, c);
  bgGrad.addColorStop(0, '#2a3340');
  bgGrad.addColorStop(0.68, '#232b36');
  bgGrad.addColorStop(1, '#1a2029');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle anthropometric cartesian grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.10)';
  ctx.lineWidth = 1;
  const step = size / 16;
  for (let i = 1; i < 16; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Concentric radial calibration rings (0.5m, 1.0m, 1.5m, 2.0m)
  for (const rFrac of [0.22, 0.44, 0.66, 0.88]) {
    ctx.strokeStyle =
      rFrac === 0.88 ? 'rgba(148, 163, 184, 0.34)' : 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = rFrac === 0.88 ? 2 : 1.25;
    ctx.beginPath();
    ctx.arc(c, c, c * rFrac, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Sagittal (+Z Anterior / -Z Posterior) & Coronal (±X Lateral) axes
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(c, c * 0.12);
  ctx.lineTo(c, size - c * 0.12);
  ctx.moveTo(c * 0.12, c);
  ctx.lineTo(size - c * 0.12, c);
  ctx.stroke();

  // Outer degree ticks around platform circumference
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const rOut = c * 0.88;
    const rIn = rOut - (isMajor ? 14 : 6);
    ctx.strokeStyle = isMajor ? 'rgba(203, 213, 225, 0.48)' : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = isMajor ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(c + Math.sin(rad) * rIn, c + Math.cos(rad) * rIn);
    ctx.lineTo(c + Math.sin(rad) * rOut, c + Math.cos(rad) * rOut);
    ctx.stroke();
  }

  // Anatomical direction labels
  ctx.fillStyle = 'rgba(203, 213, 225, 0.58)';
  ctx.font = '600 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ANTERIOR', c, size - 40);
  ctx.fillText('POSTERIOR', c, 40);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createRadialSoftTexture(
  innerRgba: string,
  outerRgba: string,
  plateauStop = 0.35,
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(plateauStop, innerRgba);
  grad.addColorStop(1, outerRgba);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMedicalMaterialLibrary(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): MedicalMaterialLibrary {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const skinMaps = createSkinMaps(maxAniso);
  const musclePrimaryMaps = createStriatedMuscleMaps(maxAniso, false);
  const muscleDeepMaps = createStriatedMuscleMaps(maxAniso, true);
  const boneMaps = createBoneMaps(maxAniso);
  const platformTex = createStudioPlatformTexture(maxAniso);
  const shadowTex = createRadialSoftTexture('rgba(8, 11, 16, 0.65)', 'rgba(8, 11, 16, 0)', 0.3);

  // Natural matte-satin human epidermis (calibrated mid-warm anatomical tone so contours read clearly)
  const skin = new THREE.MeshPhysicalMaterial({
    color: 0xc9967a,
    map: skinMaps.albedo,
    bumpMap: skinMaps.bump,
    bumpScale: 0.015,
    roughness: 0.68,
    metalness: 0.0,
    sheen: 0.16,
    sheenColor: new THREE.Color(0xedd0c2),
    sheenRoughness: 0.78,
    envMapIntensity: 0.36,
  });

  // Translucent clinical silhouette shell for skeletal inspection
  const skinGhost = new THREE.MeshPhysicalMaterial({
    color: 0x9fc2de,
    roughness: 0.42,
    metalness: 0.0,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    envMapIntensity: 0.35,
  });

  // Natural anatomical lip tone
  const skinLip = new THREE.MeshStandardMaterial({
    color: 0xb77468,
    roughness: 0.46,
    metalness: 0.0,
    envMapIntensity: 0.4,
  });

  // Natural dark brown hair & eyebrows (matte)
  const skinHair = new THREE.MeshStandardMaterial({
    color: 0x26201c,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.22,
  });

  // Natural anatomical eye components (zero emissive glow)
  const eyeSclera = new THREE.MeshPhysicalMaterial({
    color: 0xf2eee7,
    roughness: 0.24,
    metalness: 0.0,
    clearcoat: isSoftwareGl ? 0.35 : 0.8,
    clearcoatRoughness: 0.12,
  });

  const eyeIris = new THREE.MeshPhysicalMaterial({
    color: 0x4b3322,
    roughness: 0.22,
    metalness: 0.0,
    clearcoat: isSoftwareGl ? 0.4 : 0.9,
    clearcoatRoughness: 0.08,
  });

  const eyePupil = new THREE.MeshPhysicalMaterial({
    color: 0x0d0d10,
    roughness: 0.12,
    metalness: 0.0,
    clearcoat: 0.9,
  });

  // Anatomical Écorché striated skeletal muscles
  const musclePrimary = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: musclePrimaryMaps.albedo,
    bumpMap: musclePrimaryMaps.bump,
    bumpScale: 0.045,
    roughness: 0.54,
    metalness: 0.0,
    clearcoat: isSoftwareGl ? 0.08 : 0.18,
    clearcoatRoughness: 0.48,
    envMapIntensity: 0.48,
  });

  const muscleDeep = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: muscleDeepMaps.albedo,
    bumpMap: muscleDeepMaps.bump,
    bumpScale: 0.042,
    roughness: 0.58,
    metalness: 0.0,
    clearcoat: isSoftwareGl ? 0.06 : 0.14,
    clearcoatRoughness: 0.52,
    envMapIntensity: 0.42,
  });

  // Pearlescent ivory tendons, fascia & aponeuroses
  const tendonFascia = new THREE.MeshPhysicalMaterial({
    color: 0xe6decb,
    roughness: 0.42,
    metalness: 0.0,
    sheen: 0.22,
    sheenColor: new THREE.Color(0xffffff),
    sheenRoughness: 0.5,
    envMapIntensity: 0.45,
  });

  // Warm ivory cortical bone (zero metalness)
  const corticalBone = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: boneMaps.albedo,
    bumpMap: boneMaps.bump,
    bumpScale: 0.024,
    roughness: 0.58,
    metalness: 0.0,
    envMapIntensity: 0.4,
  });

  // Hyaline costal & articular cartilage
  const cartilage = new THREE.MeshPhysicalMaterial({
    color: 0xc9d7e2,
    roughness: 0.34,
    metalness: 0.0,
    clearcoat: 0.2,
    envMapIntensity: 0.42,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });

  const studioPlatformMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: platformTex,
    roughness: 0.88,
    metalness: 0.02,
    envMapIntensity: 0.16,
  });

  const studioBackdropMat = new THREE.MeshStandardMaterial({
    color: 0x1d2530,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.08,
    side: THREE.BackSide,
  });

  const allMaterials = [
    skin,
    skinGhost,
    skinLip,
    skinHair,
    eyeSclera,
    eyeIris,
    eyePupil,
    musclePrimary,
    muscleDeep,
    tendonFascia,
    corticalBone,
    cartilage,
    contactShadow,
    studioPlatformMat,
    studioBackdropMat,
  ];
  const allTextures = [
    skinMaps.albedo,
    skinMaps.bump,
    musclePrimaryMaps.albedo,
    musclePrimaryMaps.bump,
    muscleDeepMaps.albedo,
    muscleDeepMaps.bump,
    boneMaps.albedo,
    boneMaps.bump,
    platformTex,
    shadowTex,
  ];

  return {
    skin,
    skinGhost,
    skinLip,
    skinHair,
    eyeSclera,
    eyeIris,
    eyePupil,
    musclePrimary,
    muscleDeep,
    tendonFascia,
    corticalBone,
    cartilage,
    contactShadow,
    studioPlatformMat,
    studioBackdropMat,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
      allTextures.forEach((t) => t.dispose());
    },
  };
}

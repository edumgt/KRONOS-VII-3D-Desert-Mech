import * as THREE from 'three';

export interface MedicalMaterialLibrary {
  skin: THREE.MeshPhysicalMaterial;
  skinGhost: THREE.MeshPhysicalMaterial;
  skinLip: THREE.MeshPhysicalMaterial;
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
  const size = 512;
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

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const ny = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * Math.PI * 2;
      const idx = (y * size + x) * 4;

      // Multi-octave organic dermal tone & capillary micro-mottle (near-white so color & vertexColors blend cleanly)
      const macroTone =
        Math.sin(nx * 2 + Math.cos(ny * 3)) * 0.45 +
        Math.cos(ny * 5 - nx * 3) * 0.3 +
        Math.sin(nx * 7 + ny * 6) * 0.15;
      const capillary =
        Math.sin(nx * 13 + Math.sin(ny * 11) * 1.4) * Math.cos(ny * 15 - Math.cos(nx * 9));
      const microPore =
        Math.sin(x * 1.37 + y * 1.81) * Math.cos(x * 1.97 - y * 1.53) * 0.65 +
        Math.sin(x * 2.91 - y * 2.47) * 0.35;
      const tone = 0.94 + macroTone * 0.025 + capillary * 0.014 + microPore * 0.018;

      aImg.data[idx] = Math.min(255, Math.max(216, Math.round(249 * tone + capillary * 3)));
      aImg.data[idx + 1] = Math.min(255, Math.max(204, Math.round(238 * tone)));
      aImg.data[idx + 2] = Math.min(255, Math.max(198, Math.round(232 * tone - capillary * 2)));
      aImg.data[idx + 3] = 255;

      const bv = Math.min(255, Math.max(0, Math.round(128 + microPore * 32 + capillary * 12)));
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;

      // Natural lipid-vs-matte skin roughness micro-variation (~0.60..0.78)
      const rv = Math.min(240, Math.max(142, Math.round(176 - macroTone * 16 + microPore * 18)));
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(3, 3);
  albedo.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(5, 5);
  bump.anisotropy = maxAnisotropy;

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(3, 3);
  roughness.anisotropy = maxAnisotropy;

  return { albedo, bump, roughness };
}

function createIrisTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const c = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - c) / c;
      const dy = (y - c) / c;
      const dist = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const idx = (y * size + x) * 4;

      // Radial iris stromal crypts & fibers + dark limbal ring + warm hazel collarette
      const fiber =
        Math.sin(angle * 36 + Math.sin(dist * 14) * 1.4) * 0.5 +
        Math.cos(angle * 74 - dist * 18) * 0.35 +
        0.5;
      const limbal = Math.max(0, Math.min(1, (dist - 0.72) * 3.6));
      const innerAmber = Math.max(0, 1 - Math.abs(dist - 0.42) * 3.8);

      const r = Math.round((84 + fiber * 44 + innerAmber * 46) * (1 - limbal * 0.65));
      const g = Math.round((54 + fiber * 30 + innerAmber * 32) * (1 - limbal * 0.65));
      const b = Math.round((34 + fiber * 18) * (1 - limbal * 0.6));

      img.data[idx] = Math.min(255, Math.max(12, r));
      img.data[idx + 1] = Math.min(255, Math.max(10, g));
      img.data[idx + 2] = Math.min(255, Math.max(8, b));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createLipMaps(maxAnisotropy: number) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const nx = (x / size) * Math.PI * 2;
      const ny = (y / size) * Math.PI * 2;
      const crease = Math.sin(nx * 22 + Math.sin(ny * 4) * 0.8) * 0.5 + 0.5;
      const v = Math.round(108 + crease * 42);
      img.data[idx] = v;
      img.data[idx + 1] = v;
      img.data[idx + 2] = v;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const bump = new THREE.CanvasTexture(canvas);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = maxAnisotropy;
  return { bump };
}

function createStriatedMuscleMaps(maxAnisotropy: number, deeper = false) {
  const size = 512;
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

      // Fine longitudinal striated skeletal muscle fascicles + delicate perimysium septa
      const bundle = Math.sin(nx * 10 + Math.sin(ny * 2) * 0.5) * 0.5 + 0.5;
      const fiber = Math.sin(nx * 34 + Math.sin(ny * 3) * 0.9) * 0.5 + 0.5;
      const crossSarcomere = Math.sin(ny * 48 + Math.cos(nx * 8) * 0.4) * 0.14;
      const shade = Math.max(
        0,
        Math.min(1, bundle * 0.42 + fiber * 0.44 + crossSarcomere + 0.08),
      );

      // Rich museum Écorché crimson skeletal muscle palette with fine collagen perimysium threads
      const rBase = deeper ? 90 : 114;
      const gBase = deeper ? 18 : 24;
      const bBase = deeper ? 20 : 26;

      const highlight = Math.pow(shade, 2.5);
      aImg.data[idx] = Math.min(255, Math.round(rBase + shade * 68 + highlight * 30));
      aImg.data[idx + 1] = Math.min(255, Math.round(gBase + shade * 20 + highlight * 38));
      aImg.data[idx + 2] = Math.min(255, Math.round(bBase + shade * 20 + highlight * 34));
      aImg.data[idx + 3] = 255;

      const bv = Math.min(255, Math.max(0, Math.round(58 + bundle * 92 + fiber * 88)));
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
  albedo.repeat.set(3, 2);
  albedo.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(3, 2);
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

      const grain = Math.sin(nx * 16 + Math.sin(ny * 3) * 0.4) * 0.04;
      const marrowWarmth = Math.cos(ny * 2 + Math.sin(nx * 3)) * 0.045;
      const pores = Math.sin(x * 1.83 + y * 2.17) * Math.cos(x * 1.41 - y * 1.79) * 0.03;
      const tone = 0.93 + grain + marrowWarmth + pores;

      aImg.data[idx] = Math.min(255, Math.max(190, Math.round(234 * tone)));
      aImg.data[idx + 1] = Math.min(255, Math.max(180, Math.round(223 * tone)));
      aImg.data[idx + 2] = Math.min(255, Math.max(162, Math.round(201 * tone)));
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
  const irisTex = createIrisTexture(maxAniso);
  const lipMaps = createLipMaps(maxAniso);
  const musclePrimaryMaps = createStriatedMuscleMaps(maxAniso, false);
  const muscleDeepMaps = createStriatedMuscleMaps(maxAniso, true);
  const boneMaps = createBoneMaps(maxAniso);
  const platformTex = createStudioPlatformTexture(maxAniso);
  const shadowTex = createRadialSoftTexture('rgba(8, 11, 16, 0.65)', 'rgba(8, 11, 16, 0)', 0.3);

  // Lifelike human epidermis with subsurface sheen, lipid roughness variation, and anatomical vertex perfusion
  const skin = new THREE.MeshPhysicalMaterial({
    color: 0xcf9b7e,
    map: skinMaps.albedo,
    bumpMap: skinMaps.bump,
    bumpScale: 0.012,
    roughnessMap: skinMaps.roughness,
    roughness: 0.88,
    metalness: 0.0,
    sheen: 0.36,
    sheenColor: new THREE.Color(0xffbfa4),
    sheenRoughness: 0.62,
    clearcoat: isSoftwareGl ? 0.04 : 0.08,
    clearcoatRoughness: 0.56,
    vertexColors: true,
    envMapIntensity: 0.32,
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

  // Natural hydrated vermilion-rose anatomical lips
  const skinLip = new THREE.MeshPhysicalMaterial({
    color: 0xb56d63,
    bumpMap: lipMaps.bump,
    bumpScale: 0.008,
    roughness: 0.38,
    metalness: 0.0,
    clearcoat: isSoftwareGl ? 0.1 : 0.18,
    clearcoatRoughness: 0.34,
    sheen: 0.25,
    sheenColor: new THREE.Color(0xf4a89e),
    envMapIntensity: 0.38,
  });

  // Natural dark espresso eyebrows & lashes
  const skinHair = new THREE.MeshStandardMaterial({
    color: 0x221a15,
    roughness: 0.84,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });

  // Natural anatomical eye components (zero emissive glow)
  const eyeSclera = new THREE.MeshPhysicalMaterial({
    color: 0xf1ece5,
    roughness: 0.22,
    metalness: 0.0,
    clearcoat: isSoftwareGl ? 0.45 : 0.9,
    clearcoatRoughness: 0.1,
  });

  const eyeIris = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: irisTex,
    roughness: 0.2,
    metalness: 0.0,
    clearcoat: isSoftwareGl ? 0.5 : 0.95,
    clearcoatRoughness: 0.08,
  });

  const eyePupil = new THREE.MeshPhysicalMaterial({
    color: 0x0a0a0d,
    roughness: 0.1,
    metalness: 0.0,
    clearcoat: 0.95,
  });

  // Anatomical Écorché striated skeletal muscles
  const musclePrimary = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: musclePrimaryMaps.albedo,
    bumpMap: musclePrimaryMaps.bump,
    bumpScale: 0.052,
    roughness: 0.52,
    metalness: 0.0,
    clearcoat: isSoftwareGl ? 0.1 : 0.2,
    clearcoatRoughness: 0.46,
    envMapIntensity: 0.45,
  });

  const muscleDeep = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: muscleDeepMaps.albedo,
    bumpMap: muscleDeepMaps.bump,
    bumpScale: 0.048,
    roughness: 0.56,
    metalness: 0.0,
    clearcoat: isSoftwareGl ? 0.08 : 0.15,
    clearcoatRoughness: 0.5,
    envMapIntensity: 0.4,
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
    roughness: 0.56,
    metalness: 0.0,
    envMapIntensity: 0.38,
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
    skinMaps.roughness,
    irisTex,
    lipMaps.bump,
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

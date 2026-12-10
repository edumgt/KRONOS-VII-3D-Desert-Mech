export type AnatomyLayerId = 'skin' | 'muscular' | 'skeletal';

export interface AnatomyLayerConfig {
  id: AnatomyLayerId;
  label: string;
  subtitle: string;
  skinVisible: boolean;
  skinOpacity: number;
  skinGhost: boolean;
  musclesVisible: boolean;
  tendonsVisible: boolean;
  skeletonVisible: boolean;
  eyesVisible: boolean;
  hairVisible: boolean;
  hudAccentHex: string;
}

export const ANATOMY_LAYERS: Record<AnatomyLayerId, AnatomyLayerConfig> = {
  skin: {
    id: 'skin',
    label: '표층 피부',
    subtitle: '표면 해부학 · Epidermis & Surface Landmarks',
    skinVisible: true,
    skinOpacity: 1.0,
    skinGhost: false,
    musclesVisible: false,
    tendonsVisible: false,
    skeletonVisible: false,
    eyesVisible: true,
    hairVisible: true,
    hudAccentHex: '#38bdf8',
  },
  muscular: {
    id: 'muscular',
    label: '근육 해부',
    subtitle: '근육·건 해부 · Écorché Striated Myology',
    skinVisible: false,
    skinOpacity: 0.0,
    skinGhost: false,
    musclesVisible: true,
    tendonsVisible: true,
    skeletonVisible: true, // Underlying skull, clavicle/acromion, rib margins & ankle bones support écorché
    eyesVisible: true,
    hairVisible: false,
    hudAccentHex: '#f87171',
  },
  skeletal: {
    id: 'skeletal',
    label: '골격·투시',
    subtitle: '골격계 투시 · Osteology & Translucent Contour',
    skinVisible: true,
    skinOpacity: 0.16,
    skinGhost: true,
    musclesVisible: false,
    tendonsVisible: false,
    skeletonVisible: true,
    eyesVisible: false,
    hairVisible: false,
    hudAccentHex: '#e2e8f0',
  },
};

export const ANATOMY_LAYER_LIST: AnatomyLayerConfig[] = [
  ANATOMY_LAYERS.skin,
  ANATOMY_LAYERS.muscular,
  ANATOMY_LAYERS.skeletal,
];

export function getAnatomyLayerConfig(id: AnatomyLayerId): AnatomyLayerConfig {
  return ANATOMY_LAYERS[id] ?? ANATOMY_LAYERS.skin;
}

export interface PhysiologicalBreathingState {
  thoracicExpandX: number;
  thoracicExpandZ: number;
  ribLiftY: number;
  diaphragmOffsetY: number;
}

/**
 * Pure physiological respiratory chest/ribcage micromotion for clinical lifelike posture.
 */
export function computeRespiratoryState(
  moveSpeedAbs: number,
  grounded: boolean,
  elapsedSec: number,
): PhysiologicalBreathingState {
  const exertion = Math.min(1, Math.max(0, moveSpeedAbs / 20)) + (grounded ? 0 : 0.3);
  const breathRate = 1.45 + exertion * 1.1;
  const cycle = Math.sin(elapsedSec * breathRate) * 0.5 + 0.5;
  const amp = 1 + exertion * 0.45;

  return {
    thoracicExpandX: 1 + cycle * 0.012 * amp,
    thoracicExpandZ: 1 + cycle * 0.022 * amp,
    ribLiftY: cycle * 0.035 * amp,
    diaphragmOffsetY: Math.sin(elapsedSec * breathRate) * 0.028 * amp,
  };
}

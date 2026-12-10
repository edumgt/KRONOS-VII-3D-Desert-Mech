/**
 * Clinical adult human anatomical proportion specification.
 * Scene scale: 1 world unit = 10 cm (17.8 units = 178.0 cm stature).
 *
 * Calibrated to standard medical anatomy (~7.74 heads tall):
 * - Cranium & face height: 2.30u (23.0 cm)
 * - Greater trochanter / hip pivot: y = 9.20u (51.7% of total stature)
 * - Knee joint center: y = 4.75u; Ankle malleolus: y = 0.70u; Plantar sole: y = 0.00u
 * - Acromion / shoulder pivot: y = 14.15u, biacromial half-span = 2.18u (~43.6 cm shoulder width)
 * - Natural arm reach: elbow near waist (y = 10.6u), fingertips resting at upper-mid thigh (y = 6.2u)
 */
export interface HumanProportionSpec {
  totalHeightU: number;
  headHeightU: number;
  headCenterY: number;
  neckBaseY: number;
  torsoBaseY: number;
  shoulderLocalY: number;
  shoulderHalfSpanX: number;
  upperArmLengthU: number;
  forearmLengthU: number;
  handLengthU: number;
  pelvisCenterY: number;
  hipHalfSpanX: number;
  hipY: number;
  thighLengthU: number;
  shinLengthU: number;
  footHeightU: number;
}

export const HUMAN_ANATOMY_PROPORTIONS: HumanProportionSpec = {
  totalHeightU: 17.8,
  headHeightU: 2.3,
  headCenterY: 16.45,
  neckBaseY: 14.9,
  torsoBaseY: 10.2,
  shoulderLocalY: 3.92, // world y = 14.12 (acromion)
  shoulderHalfSpanX: 1.98,
  upperArmLengthU: 3.15, // elbow at world y = 10.65 (natural waist alignment)
  forearmLengthU: 2.55, // wrist at world y = 8.10
  handLengthU: 1.85, // fingertips at world y = 6.25 (upper-mid thigh)
  pelvisCenterY: 9.6,
  hipHalfSpanX: 1.06,
  hipY: 9.2, // 51.69% of 17.8u total stature
  thighLengthU: 4.45, // knee at world y = 4.75
  shinLengthU: 4.05, // ankle at world y = 0.70
  footHeightU: 0.7, // plantar sole flush at y = 0.00
};

export interface DerivedAnatomyMetrics {
  headToBodyRatio: number; // ~7.3 - 8.1 for realistic clinical adult
  legToBodyRatio: number; // ~0.49 - 0.54 for natural human proportions
  shoulderWorldY: number;
  elbowWorldY: number;
  fingertipWorldY: number;
  kneeWorldY: number;
  soleWorldY: number;
  shoulderToHipWidthRatio: number; // natural human anatomical ratio (~1.7 - 2.2)
}

export function computeAnatomyMetrics(
  spec: HumanProportionSpec = HUMAN_ANATOMY_PROPORTIONS,
): DerivedAnatomyMetrics {
  const shoulderWorldY = spec.torsoBaseY + spec.shoulderLocalY;
  const armAnchorY = shoulderWorldY - 0.35;
  const elbowWorldY = armAnchorY - spec.upperArmLengthU;
  const fingertipWorldY = elbowWorldY - spec.forearmLengthU - spec.handLengthU;
  const kneeWorldY = spec.hipY - spec.thighLengthU;
  const soleWorldY = kneeWorldY - spec.shinLengthU - spec.footHeightU;

  return {
    headToBodyRatio: spec.totalHeightU / spec.headHeightU,
    legToBodyRatio: spec.hipY / spec.totalHeightU,
    shoulderWorldY,
    elbowWorldY,
    fingertipWorldY,
    kneeWorldY,
    soleWorldY,
    shoulderToHipWidthRatio: spec.shoulderHalfSpanX / spec.hipHalfSpanX,
  };
}

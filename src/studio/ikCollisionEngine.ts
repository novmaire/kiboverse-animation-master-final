import {blendCm,cinematicEase,sampleCinematicClock,sampleCinematicEffects,scheduleCinematic} from './cinematicTimeline';
import {measureCreaturePose,resolveCreatureSize} from './creatureScale';
import * as THREE from 'three';
import {CREATURE_BY_ID} from './creatureCatalog';
import {evaluateFantasyCues, type CreatureStageActor} from './fantasyCatalog';
import type {
  EpisodeCastMember,
  KiboverseEpisodeRecord,
  ShotCastPlacement3D,
  Vec3Cm,
} from '../types/productionLayout';
import { BODY_PROFILE_SPECS, sanitizeBodyProfile } from './bodyProfile';
import type { PoseParams } from './engine';
import { DEFAULT_HEAD_CONFIG, getHeadMetrics } from './headEngine';
import {
  type EvaluatedActorFrame,
  type EvaluatedProductionFrame,
  type FlattenedProductionShot,
  type NormalizedMotionCue,
  clampPoseJointLimits,
  cmToRig,
  collectAllNormalizedMotionCues,
  computeLocalLookAngles,
  cueEnvelopeWeight,
  evaluateProductionFrame,
  flattenEpisodeShots,
  rigToCm,
} from './motionEngine';
import {
  type ActivePropCueInteraction,
  type EvaluatedWorldState,
  type WorldColliderBox,
  applyWorldEasing,
  clamp01Num,
  clampNum,
  evaluateWorldState,
  lerpNum,
  resolveCircleVsObb2D,
  sampleEvaluatedGroundCm,
  supportsWorldFootprint,
} from './worldEngine';

// Exact R15 bone lengths from src/studio/lumi.ts (in rig units)
export const R15_UPPER_ARM_LEN = 0.51;
export const R15_FOREARM_LEN = 0.435;
export const R15_PALM_OFFSET_Y = -0.115;
export const R15_PALM_OFFSET_Z = 0.03;
export const R15_TIP_OFFSET_Y = -0.235;
export const R15_TIP_OFFSET_Z = 0.04;
export const R15_SHOULDER_Y = 1.03;
export const R15_THIGH_LEN = 0.57;
export const R15_SHIN_LEN = 0.43;

export interface ActorRigMetricsCm {
  heightCm: number;
  eyeHeightCm: number;
  hipsHeightCm: number;
  shoulderHeightCm: number;
  shoulderPivotHalfSpanCm: number;
  outerShoulderSpanCm: number;
  torsoWidthCm: number;
  torsoDepthCm: number;
  upperArmCm: number;
  forearmCm: number;
  reachWristCm: number;
  reachPalmCm: number;
  reachTipCm: number;
  thighCm: number;
  shinCm: number;
  capsuleRadiusCm: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
}

export function measureActorRigMetrics(member: EpisodeCastMember): ActorRigMetricsCm {
  const cfg = member.snapshotConfig;
  const spec = BODY_PROFILE_SPECS[sanitizeBodyProfile(cfg.bodyProfile)];
  const head = cfg.head ?? DEFAULT_HEAD_CONFIG;
  const hm = getHeadMetrics(head);
  const sx = Number.isFinite(cfg.bodyScale?.x) && cfg.bodyScale.x > 0 ? cfg.bodyScale.x : 1;
  const sy = Number.isFinite(cfg.bodyScale?.y) && cfg.bodyScale.y > 0 ? cfg.bodyScale.y : 1;
  const sz = Number.isFinite(cfg.bodyScale?.z) && cfg.bodyScale.z > 0 ? cfg.bodyScale.z : 1;

  const heightUnits = (spec.hipsY + spec.headY + hm.crownTopY) * sy;
  const eyeUnits = (spec.hipsY + spec.headY + hm.centerY + 0.03) * sy;
  const upperArmCm = rigToCm(R15_UPPER_ARM_LEN * sy);
  const forearmCm = rigToCm(R15_FOREARM_LEN * sy);
  const torsoWidthCm = rigToCm(spec.torso.w * sx);
  const torsoDepthCm = rigToCm(spec.torso.d * sz);
  const shoulderPivotHalfSpanCm = rigToCm(spec.armPivotX * sx);
  const outerShoulderSpanCm = rigToCm((spec.armPivotX + spec.upperArm.w * 0.5) * 2 * sx);

  // Navigation capsule fits through a standard 90 cm doorway without scaling down the blocky R15 rig
  const capsuleRadiusCm = clampNum(
    rigToCm(Math.max(spec.torso.d * 0.55, spec.torso.w * 0.42)) * Math.max(sx, sz),
    19,
    27
  );

  return {
    heightCm: Number(rigToCm(heightUnits).toFixed(2)),
    eyeHeightCm: Number(rigToCm(eyeUnits).toFixed(2)),
    hipsHeightCm: Number(rigToCm(spec.hipsY * sy).toFixed(2)),
    shoulderHeightCm: Number(rigToCm((spec.hipsY + R15_SHOULDER_Y) * sy).toFixed(2)),
    shoulderPivotHalfSpanCm: Number(shoulderPivotHalfSpanCm.toFixed(2)),
    outerShoulderSpanCm: Number(outerShoulderSpanCm.toFixed(2)),
    torsoWidthCm: Number(torsoWidthCm.toFixed(2)),
    torsoDepthCm: Number(torsoDepthCm.toFixed(2)),
    upperArmCm: Number(upperArmCm.toFixed(2)),
    forearmCm: Number(forearmCm.toFixed(2)),
    reachWristCm: Number((upperArmCm + forearmCm).toFixed(2)),
    reachPalmCm: Number((upperArmCm + forearmCm + rigToCm(Math.hypot(R15_PALM_OFFSET_Y, R15_PALM_OFFSET_Z) * sy)).toFixed(2)),
    reachTipCm: Number((upperArmCm + forearmCm + rigToCm(Math.hypot(R15_TIP_OFFSET_Y, R15_TIP_OFFSET_Z) * sy)).toFixed(2)),
    thighCm: Number(rigToCm(R15_THIGH_LEN * sy).toFixed(2)),
    shinCm: Number(rigToCm(R15_SHIN_LEN * sy).toFixed(2)),
    capsuleRadiusCm: Number(capsuleRadiusCm.toFixed(2)),
    scaleX: sx,
    scaleY: sy,
    scaleZ: sz,
  };
}

// ---------- Exact R15 Forward Kinematics (matches src/studio/lumi.ts pose()) ----------

export interface ActorRigFK {
  rootCm: Vec3Cm;
  hipsCm: Vec3Cm;
  headCm: Vec3Cm;
  eyeCm: Vec3Cm;
  crownCm: Vec3Cm;
  shoulderLCm: Vec3Cm;
  elbowLCm: Vec3Cm;
  handLCm: Vec3Cm;
  palmLCm: Vec3Cm;
  tipLCm: Vec3Cm;
  shoulderRCm: Vec3Cm;
  elbowRCm: Vec3Cm;
  handRCm: Vec3Cm;
  palmRCm: Vec3Cm;
  tipRCm: Vec3Cm;
  footLCm: Vec3Cm;
  soleLCm: Vec3Cm;
  footRCm: Vec3Cm;
  soleRCm: Vec3Cm;
  handLQuat: [number, number, number, number];
  handRQuat: [number, number, number, number];
  torsoWorldMatrix: THREE.Matrix4;
  minCm: Vec3Cm;
  maxCm: Vec3Cm;
}

const _mTmp = new THREE.Matrix4();
const _vTmp = new THREE.Vector3();
const _qTmp = new THREE.Quaternion();
const _eTmp = new THREE.Euler(0, 0, 0, 'XYZ');

function composeLocal(tx: number, ty: number, tz: number, rx: number, ry: number, rz: number, sx = 1, sy = 1, sz = 1): THREE.Matrix4 {
  _eTmp.set(rx, ry, rz, 'XYZ');
  _qTmp.setFromEuler(_eTmp);
  return new THREE.Matrix4().compose(new THREE.Vector3(tx, ty, tz), _qTmp, new THREE.Vector3(sx, sy, sz));
}

function matPointToCm(m: THREE.Matrix4, lx = 0, ly = 0, lz = 0): Vec3Cm {
  _vTmp.set(lx, ly, lz).applyMatrix4(m);
  return {
    x: rigToCm(_vTmp.x),
    y: rigToCm(_vTmp.y),
    z: rigToCm(_vTmp.z),
  };
}

export function computeActorRigFK(
  member: EpisodeCastMember,
  positionCm: Vec3Cm,
  yawDeg: number,
  p: PoseParams
): ActorRigFK {
  const cfg = member.snapshotConfig;
  const spec = BODY_PROFILE_SPECS[sanitizeBodyProfile(cfg.bodyProfile)];
  const hm = getHeadMetrics(cfg.head ?? DEFAULT_HEAD_CONFIG);
  const sx = Number.isFinite(cfg.bodyScale?.x) && cfg.bodyScale.x > 0 ? cfg.bodyScale.x : 1;
  const sy = Number.isFinite(cfg.bodyScale?.y) && cfg.bodyScale.y > 0 ? cfg.bodyScale.y : 1;
  const sz = Number.isFinite(cfg.bodyScale?.z) && cfg.bodyScale.z > 0 ? cfg.bodyScale.z : 1;

  const mRoot = composeLocal(
    cmToRig(positionCm.x),
    cmToRig(positionCm.y),
    cmToRig(positionCm.z),
    0,
    THREE.MathUtils.degToRad(yawDeg),
    0,
    sx,
    sy,
    sz
  );
  const mHips = new THREE.Matrix4().multiplyMatrices(
    mRoot,
    composeLocal(p.x ?? 0, (p.hipsY ?? spec.hipsY) + (p.y ?? 0), p.z ?? 0, p.hipsRx ?? 0, p.hipsRy ?? 0, p.hipsRz ?? 0)
  );
  const mTorso = new THREE.Matrix4().multiplyMatrices(
    mHips,
    composeLocal(0, 0, 0, p.tx ?? 0, p.ty ?? 0, p.tz ?? 0)
  );
  const mHead = new THREE.Matrix4().multiplyMatrices(
    mTorso,
    composeLocal(0, spec.headY, 0, p.hx ?? 0, p.hy ?? 0, p.hz ?? 0)
  );

  // Left arm (s = +1)
  const mArmL = new THREE.Matrix4().multiplyMatrices(
    mTorso,
    composeLocal(spec.armPivotX, R15_SHOULDER_Y, 0, p.aLx ?? 0, p.aLy ?? 0, p.aLz ?? spec.restArmZ)
  );
  const mElbowL = new THREE.Matrix4().multiplyMatrices(
    mArmL,
    composeLocal(0, -R15_UPPER_ARM_LEN, 0, p.eLx ?? 0, p.eLy ?? 0, p.eLz ?? 0)
  );
  const mHandL = new THREE.Matrix4().multiplyMatrices(
    mElbowL,
    composeLocal(0, -R15_FOREARM_LEN, 0, p.hLx ?? 0, p.hLy ?? 0, p.hLz ?? 0)
  );

  // Right arm (s = -1, Z rotations negated exactly like lumi.ts)
  const mArmR = new THREE.Matrix4().multiplyMatrices(
    mTorso,
    composeLocal(-spec.armPivotX, R15_SHOULDER_Y, 0, p.aRx ?? 0, p.aRy ?? 0, -(p.aRz ?? spec.restArmZ))
  );
  const mElbowR = new THREE.Matrix4().multiplyMatrices(
    mArmR,
    composeLocal(0, -R15_UPPER_ARM_LEN, 0, p.eRx ?? 0, p.eRy ?? 0, -(p.eRz ?? 0))
  );
  const mHandR = new THREE.Matrix4().multiplyMatrices(
    mElbowR,
    composeLocal(0, -R15_FOREARM_LEN, 0, p.hRx ?? 0, p.hRy ?? 0, -(p.hRz ?? 0))
  );

  // Left leg
  const mLegL = new THREE.Matrix4().multiplyMatrices(
    mHips,
    composeLocal(spec.legPivotX, 0, 0, p.lL ?? 0, p.lLy ?? 0, p.lLz ?? 0)
  );
  const mKneeL = new THREE.Matrix4().multiplyMatrices(
    mLegL,
    composeLocal(0, -R15_THIGH_LEN, 0, p.kL ?? 0, 0, 0)
  );
  const mFootL = new THREE.Matrix4().multiplyMatrices(
    mKneeL,
    composeLocal(0, -R15_SHIN_LEN, 0, p.fLx ?? 0, 0, 0)
  );

  // Right leg (Y & Z negated like lumi.ts)
  const mLegR = new THREE.Matrix4().multiplyMatrices(
    mHips,
    composeLocal(-spec.legPivotX, 0, 0, p.lR ?? 0, -(p.lRy ?? 0), -(p.lRz ?? 0))
  );
  const mKneeR = new THREE.Matrix4().multiplyMatrices(
    mLegR,
    composeLocal(0, -R15_THIGH_LEN, 0, p.kR ?? 0, 0, 0)
  );
  const mFootR = new THREE.Matrix4().multiplyMatrices(
    mKneeR,
    composeLocal(0, -R15_SHIN_LEN, 0, p.fRx ?? 0, 0, 0)
  );

  const qL = new THREE.Quaternion();
  const qR = new THREE.Quaternion();
  const pDiscard = new THREE.Vector3();
  const sDiscard = new THREE.Vector3();
  mHandL.decompose(pDiscard, qL, sDiscard);
  mHandR.decompose(pDiscard, qR, sDiscard);

  const rootCm = matPointToCm(mRoot);
  const hipsCm = matPointToCm(mHips);
  const headCm = matPointToCm(mHead, 0, hm.centerY, 0);
  const eyeCm = matPointToCm(mHead, 0, hm.centerY + 0.03, 0.25);
  const crownCm = matPointToCm(mHead, 0, hm.crownTopY, 0);
  const shoulderLCm = matPointToCm(mArmL);
  const elbowLCm = matPointToCm(mElbowL);
  const handLCm = matPointToCm(mHandL);
  const palmLCm = matPointToCm(mHandL, 0, R15_PALM_OFFSET_Y, R15_PALM_OFFSET_Z);
  const tipLCm = matPointToCm(mHandL, 0, R15_TIP_OFFSET_Y, R15_TIP_OFFSET_Z);
  const shoulderRCm = matPointToCm(mArmR);
  const elbowRCm = matPointToCm(mElbowR);
  const handRCm = matPointToCm(mHandR);
  const palmRCm = matPointToCm(mHandR, 0, R15_PALM_OFFSET_Y, R15_PALM_OFFSET_Z);
  const tipRCm = matPointToCm(mHandR, 0, R15_TIP_OFFSET_Y, R15_TIP_OFFSET_Z);
  const footLCm = matPointToCm(mFootL);
  const soleLCm = matPointToCm(mFootL, 0, spec.footSoleBottomY, 0);
  const footRCm = matPointToCm(mFootR);
  const soleRCm = matPointToCm(mFootR, 0, spec.footSoleBottomY, 0);

  const pts = [hipsCm, headCm, crownCm, shoulderLCm, shoulderRCm, tipLCm, tipRCm, soleLCm, soleRCm];
  const minCm = { x: Infinity, y: Infinity, z: Infinity };
  const maxCm = { x: -Infinity, y: -Infinity, z: -Infinity };
  for (const pt of pts) {
    if (pt.x < minCm.x) minCm.x = pt.x;
    if (pt.y < minCm.y) minCm.y = pt.y;
    if (pt.z < minCm.z) minCm.z = pt.z;
    if (pt.x > maxCm.x) maxCm.x = pt.x;
    if (pt.y > maxCm.y) maxCm.y = pt.y;
    if (pt.z > maxCm.z) maxCm.z = pt.z;
  }
  const padXZ = rigToCm(0.24 * Math.max(sx, sz));
  minCm.x -= padXZ;
  minCm.z -= padXZ;
  maxCm.x += padXZ;
  maxCm.z += padXZ;

  return {
    rootCm,
    hipsCm,
    headCm,
    eyeCm,
    crownCm,
    shoulderLCm,
    elbowLCm,
    handLCm,
    palmLCm,
    tipLCm,
    shoulderRCm,
    elbowRCm,
    handRCm,
    palmRCm,
    tipRCm,
    footLCm,
    soleLCm,
    footRCm,
    soleRCm,
    handLQuat: [qL.x, qL.y, qL.z, qL.w],
    handRQuat: [qR.x, qR.y, qR.z, qR.w],
    torsoWorldMatrix: mTorso,
    minCm,
    maxCm,
  };
}

// ---------- Analytic Two-Bone Arm IK (with Bounded Torso Assist & Zero Bone Stretching) ----------

export interface ArmIkSolveResult {
  solved: boolean;
  reachFailed: boolean;
  residualCm: number;
  hand: 'left' | 'right';
  targetCm: Vec3Cm;
  effectorCm: Vec3Cm;
}

function solveAnalyticArmInTorsoSpace(
  shoulderLocal: THREE.Vector3,
  targetLocal: THREE.Vector3,
  hand: 'left' | 'right',
  l1: number,
  l2: number,
  restArmZ: number
): { ax: number; ay: number; az: number; ex: number } {
  const s = hand === 'left' ? 1 : -1;
  const d = new THREE.Vector3().subVectors(targetLocal, shoulderLocal);
  const rawDist = d.length();
  const minDist = Math.abs(l1 - l2) + 0.025;
  const maxDist = l1 + l2 - 0.002;
  const dist = clampNum(rawDist, minDist, maxDist);

  const dir = rawDist > 1e-5 ? d.clone().divideScalar(rawDist) : new THREE.Vector3(0, -1, 0);

  // Natural R15 elbow pole: slightly outward, down, and behind the torso
  const pole = new THREE.Vector3(s * 0.62, -0.35, -0.78).normalize();
  const poleOrtho = pole.clone().addScaledVector(dir, -pole.dot(dir));
  if (poleOrtho.lengthSq() < 1e-5) {
    poleOrtho.set(s, 0, -0.2).normalize();
  } else {
    poleOrtho.normalize();
  }

  const cosAlpha = clampNum((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
  const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));
  const u1 = dir.clone().multiplyScalar(cosAlpha).addScaledVector(poleOrtho, sinAlpha).normalize();

  const cosBeta = clampNum((l1 * l1 + l2 * l2 - dist * dist) / (2 * l1 * l2), -1, 1);
  const phi = Math.PI - Math.acos(cosBeta); // 0 = straight, + = elbow bends forward
  const ex = clampNum(-phi, -2.22, -0.02);

  const elbowPos = u1.clone().multiplyScalar(l1);
  const wristPos = dir.clone().multiplyScalar(dist);
  const u2 = wristPos.sub(elbowPos).normalize();

  // In lumi.ts, local -Y is down the upper arm, and eX < 0 bends the forearm toward local +Z
  const yAxis = u1.clone().negate();
  const zProj = u2.clone().addScaledVector(u1, -u2.dot(u1));
  const zAxis = zProj.lengthSq() > 1e-5 ? zProj.normalize() : poleOrtho.clone().negate().normalize();
  const xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis);
  if (xAxis.lengthSq() < 1e-5) {
    xAxis.set(1, 0, 0);
  } else {
    xAxis.normalize();
  }
  zAxis.crossVectors(xAxis, yAxis).normalize();

  const basis = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
  const euler = new THREE.Euler(0, 0, 0, 'XYZ').setFromRotationMatrix(basis, 'XYZ');

  // lumi.ts negates aRz on the right arm (s = -1)
  const ax = Number.isFinite(euler.x) ? clampNum(euler.x, -2.92, 1.32) : 0;
  const ay = Number.isFinite(euler.y) ? clampNum(euler.y, -1.08, 1.08) : 0;
  const az = Number.isFinite(euler.z) ? clampNum(s * euler.z, -0.7, 2.15) : restArmZ;
  return { ax, ay, az, ex };
}

function evalArmEffectorLocal(
  shoulderLocal: THREE.Vector3,
  hand: 'left' | 'right',
  ax: number,
  ay: number,
  az: number,
  ex: number,
  hx: number,
  effY: number,
  effZ: number
): THREE.Vector3 {
  const s = hand === 'left' ? 1 : -1;
  const mA = composeLocal(shoulderLocal.x, shoulderLocal.y, shoulderLocal.z, ax, ay, s * az);
  const mE = mA.multiply(composeLocal(0, -R15_UPPER_ARM_LEN, 0, ex, 0, 0));
  const mH = mE.multiply(composeLocal(0, -R15_FOREARM_LEN, 0, hx, 0, 0));
  return new THREE.Vector3(0, effY, effZ).applyMatrix4(mH);
}

export function solveTwoBoneArmIkOnPose(
  member: EpisodeCastMember,
  positionCm: Vec3Cm,
  yawDeg: number,
  pose: PoseParams,
  hand: 'left' | 'right',
  targetCm: Vec3Cm,
  ikWeight: number,
  mode: 'tip' | 'palm' = 'tip',
  allowTorsoAssist = true
): { pose: PoseParams; result: ArmIkSolveResult } {
  const w = clamp01Num(ikWeight);
  const next: PoseParams = { ...pose };
  const spec = BODY_PROFILE_SPECS[sanitizeBodyProfile(member.snapshotConfig.bodyProfile)];
  const s = hand === 'left' ? 1 : -1;
  const effY = mode === 'tip' ? R15_TIP_OFFSET_Y : R15_PALM_OFFSET_Y;
  const effZ = mode === 'tip' ? R15_TIP_OFFSET_Z : R15_PALM_OFFSET_Z;
  const effLen = Math.hypot(effY, effZ);
  const l1 = R15_UPPER_ARM_LEN;
  const l2 = R15_FOREARM_LEN + effLen;
  const hxDesired = mode === 'tip' ? 0.22 : 0.05;

  if (w <= 0.01) {
    const fk0 = computeActorRigFK(member, positionCm, yawDeg, next);
    const eff0 = hand === 'left' ? (mode === 'tip' ? fk0.tipLCm : fk0.palmLCm) : mode === 'tip' ? fk0.tipRCm : fk0.palmRCm;
    return {
      pose: next,
      result: {
        solved: false,
        reachFailed: false,
        residualCm: Math.hypot(targetCm.x - eff0.x, targetCm.y - eff0.y, targetCm.z - eff0.z),
        hand,
        targetCm,
        effectorCm: eff0,
      },
    };
  }

  // Optional bounded torso lean + slight balanced knee dip when target is beyond comfortable standing reach
  if (allowTorsoAssist) {
    const fkPre = computeActorRigFK(member, positionCm, yawDeg, next);
    const shPre = hand === 'left' ? fkPre.shoulderLCm : fkPre.shoulderRCm;
    const rawDistCm = Math.hypot(targetCm.x - shPre.x, targetCm.y - shPre.y, targetCm.z - shPre.z);
    const maxArmCm = rigToCm(l1 + l2);
    if (rawDistCm > maxArmCm * 0.84) {
      const dx = targetCm.x - positionCm.x;
      const dz = targetCm.z - positionCm.z;
      const horiz = Math.hypot(dx, dz);
      const actorYawRad = THREE.MathUtils.degToRad(yawDeg);
      const fwdX = Math.sin(actorYawRad);
      const fwdZ = Math.cos(actorYawRad);
      const rightX = -Math.cos(actorYawRad); // +X is actor left, -X is actor right
      const rightZ = Math.sin(actorYawRad);
      const relFwd = dx * fwdX + dz * fwdZ;
      const relLeft = -(dx * rightX + dz * rightZ);

      let relYaw = Math.atan2(relLeft, Math.max(10, Math.abs(relFwd)));
      if (relFwd < -15) relYaw = Math.sign(relLeft || s) * 0.72;
      const deficitRatio = clamp01Num((rawDistCm - maxArmCm * 0.78) / 48);

      const targetTy = clampNum(relYaw * 0.65, -0.68, 0.68);
      const isLow = targetCm.y < fkPre.shoulderLCm.y - 25;
      const targetTx = isLow ? clampNum(0.32 + deficitRatio * 0.68, 0.25, 1.02) : clampNum(deficitRatio * 0.42, 0, 0.48);
      const targetTz = clampNum(-Math.sign(relLeft) * Math.min(0.24, (Math.abs(relLeft) / Math.max(40, horiz)) * 0.28), -0.26, 0.26);

      next.tx = lerpNum(next.tx ?? 0, targetTx, w * 0.92);
      next.ty = lerpNum(next.ty ?? 0, targetTy, w * 0.88);
      next.tz = lerpNum(next.tz ?? 0, targetTz, w * 0.75);

      // Balanced knee dip for low targets (e.g., Y=64 cm alarm on nightstand)
      if (targetCm.y < 82 && rawDistCm > maxArmCm * 0.9) {
        const dipAmt = clamp01Num((82 - targetCm.y) / 42) * deficitRatio;
        const dipY = -dipAmt * 0.24;
        next.y = Math.min(next.y ?? 0, lerpNum(next.y ?? 0, dipY, w * 0.9));
        const kneeBend = dipAmt * 0.58 * w;
        next.kL = Math.max(next.kL ?? 0, kneeBend);
        next.kR = Math.max(next.kR ?? 0, kneeBend);
        next.lL = Math.min(next.lL ?? 0, -kneeBend * 0.55);
        next.lR = Math.min(next.lR ?? 0, -kneeBend * 0.55);
        next.fLx = lerpNum(next.fLx ?? 0, -kneeBend * 0.35, w * 0.8);
        next.fRx = lerpNum(next.fRx ?? 0, -kneeBend * 0.35, w * 0.8);
      }

      // Counter-pitch head slightly so character looks at the target naturally while leaning
      const ang = computeLocalLookAngles(positionCm, yawDeg, 128, targetCm);
      next.hx = lerpNum(next.hx ?? 0, clampNum(ang.pitchRad - (next.tx ?? 0) * 0.52, -0.45, 0.42), w * 0.82);
      next.hy = lerpNum(next.hy ?? 0, clampNum(ang.yawRad - (next.ty ?? 0) * 0.6, -0.82, 0.82), w * 0.82);
    }
  }

  const fkTorso = computeActorRigFK(member, positionCm, yawDeg, next);
  const invTorso = _mTmp.copy(fkTorso.torsoWorldMatrix).invert();
  const targetRig = new THREE.Vector3(cmToRig(targetCm.x), cmToRig(targetCm.y), cmToRig(targetCm.z));
  const targetLocal = targetRig.applyMatrix4(invTorso);
  const shoulderLocal = new THREE.Vector3(s * spec.armPivotX, R15_SHOULDER_Y, 0);

  let { ax, ay, az, ex } = solveAnalyticArmInTorsoSpace(shoulderLocal, targetLocal, hand, l1, l2, spec.restArmZ);

  // Bounded coordinate-descent polish in torso space (eliminates any XYZ Euler gimbal error while strictly honoring joint limits)
  const stepSizes = [0.22, 0.1, 0.045, 0.02];
  let bestErrSq = evalArmEffectorLocal(shoulderLocal, hand, ax, ay, az, ex, hxDesired, effY, effZ).distanceToSquared(targetLocal);
  if (bestErrSq > 0.002) {
    for (const step of stepSizes) {
      for (let iter = 0; iter < 3; iter++) {
        let improved = false;
        const candidates: Array<[number, number, number, number]> = [
          [ax + step, ay, az, ex],
          [ax - step, ay, az, ex],
          [ax, ay + step, az, ex],
          [ax, ay - step, az, ex],
          [ax, ay, az + step, ex],
          [ax, ay, az - step, ex],
          [ax, ay, az, ex + step],
          [ax, ay, az, ex - step],
        ];
        for (const [cx, cy, cz, cex] of candidates) {
          const cax = clampNum(cx, -2.92, 1.32);
          const cay = clampNum(cy, -1.08, 1.08);
          const caz = clampNum(cz, -0.7, 2.15);
          const cEx = clampNum(cex, -2.22, -0.02);
          const errSq = evalArmEffectorLocal(shoulderLocal, hand, cax, cay, caz, cEx, hxDesired, effY, effZ).distanceToSquared(targetLocal);
          if (errSq + 1e-6 < bestErrSq) {
            bestErrSq = errSq;
            ax = cax;
            ay = cay;
            az = caz;
            ex = cEx;
            improved = true;
          }
        }
        if (!improved) break;
      }
    }
  }

  // Blend solved joint angles with underlying pose via quaternion slerp
  const curAx = hand === 'left' ? next.aLx ?? 0 : next.aRx ?? 0;
  const curAy = hand === 'left' ? next.aLy ?? 0 : next.aRy ?? 0;
  const curAz = hand === 'left' ? next.aLz ?? spec.restArmZ : next.aRz ?? spec.restArmZ;
  const qCur = new THREE.Quaternion().setFromEuler(new THREE.Euler(curAx, curAy, s * curAz, 'XYZ'));
  const qTgt = new THREE.Quaternion().setFromEuler(new THREE.Euler(ax, ay, s * az, 'XYZ'));
  qCur.slerp(qTgt, w);
  const eBlend = new THREE.Euler(0, 0, 0, 'XYZ').setFromQuaternion(qCur, 'XYZ');

  if (hand === 'left') {
    next.aLx = eBlend.x;
    next.aLy = eBlend.y;
    next.aLz = eBlend.z;
    next.eLx = lerpNum(next.eLx ?? 0, ex, w);
    next.eLy = lerpNum(next.eLy ?? 0, 0, w);
    next.eLz = lerpNum(next.eLz ?? 0, 0, w);
    next.hLx = lerpNum(next.hLx ?? 0, hxDesired, w);
  } else {
    next.aRx = eBlend.x;
    next.aRy = eBlend.y;
    next.aRz = -eBlend.z;
    next.eRx = lerpNum(next.eRx ?? 0, ex, w);
    next.eRy = lerpNum(next.eRy ?? 0, 0, w);
    next.eRz = lerpNum(next.eRz ?? 0, 0, w);
    next.hRx = lerpNum(next.hRx ?? 0, hxDesired, w);
  }

  const clamped = clampPoseJointLimits(next);
  const fkFinal = computeActorRigFK(member, positionCm, yawDeg, clamped);
  const effFinal =
    hand === 'left'
      ? mode === 'tip'
        ? fkFinal.tipLCm
        : fkFinal.palmLCm
      : mode === 'tip'
      ? fkFinal.tipRCm
      : fkFinal.palmRCm;
  const residualCm = Math.hypot(targetCm.x - effFinal.x, targetCm.y - effFinal.y, targetCm.z - effFinal.z);

  return {
    pose: clamped,
    result: {
      solved: w > 0.15,
      reachFailed: w >= 0.85 && residualCm > 12,
      residualCm: Number(residualCm.toFixed(2)),
      hand,
      targetCm,
      effectorCm: effFinal,
    },
  };
}

// ---------- Waypoint Path Evaluation & Swept Collision ----------

function sampleWaypointPath(
  startPos: Vec3Cm,
  startYawDeg: number,
  waypoints: NonNullable<ShotCastPlacement3D['pathWaypointsCm']>,
  shotStartSec: number,
  shotEndSec: number,
  evalTimeSec: number
): { posCm: Vec3Cm; yawDeg: number; passed?: Vec3Cm[] } {
  if (waypoints.length === 0) return { posCm: startPos, yawDeg: startYawDeg };
  const pts: Array<{ x: number; y: number; z: number; yawDeg?: number; timeSec?: number }> = [];
  const first = waypoints[0];
  if (Math.hypot(first.x - startPos.x, (first.y ?? startPos.y) - startPos.y, first.z - startPos.z) > 2) {
    pts.push({ x: startPos.x, y: startPos.y, z: startPos.z, yawDeg: startYawDeg, timeSec: 0 });
  }
  for (const wp of waypoints) {
    pts.push({
      x: wp.x,
      y: wp.y ?? startPos.y,
      z: wp.z,
      yawDeg: wp.yawDeg,
      timeSec: wp.timeSec,
    });
  }
  if (pts.length === 1) {
    return {
      posCm: { x: pts[0].x, y: pts[0].y, z: pts[0].z },
      yawDeg: pts[0].yawDeg ?? startYawDeg,
    };
  }

  const localT = clampNum(evalTimeSec - shotStartSec, 0, Math.max(0.001, shotEndSec - shotStartSec));
  const dur = Math.max(0.001, shotEndSec - shotStartSec);
  const allHaveTimes = pts.every((p) => typeof p.timeSec === 'number' && Number.isFinite(p.timeSec));

  if (allHaveTimes) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const t0 = a.timeSec!;
      const t1 = Math.max(t0 + 0.001, b.timeSec!);
      if (localT <= t1 || i === pts.length - 2) {
        const u = clamp01Num((localT - t0) / (t1 - t0));
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const segYaw = Math.hypot(dx, dz) > 1 ? THREE.MathUtils.radToDeg(Math.atan2(dx, dz)) : startYawDeg;
        const yawA = a.yawDeg ?? segYaw;
        const yawB = b.yawDeg ?? segYaw;
        return {
          posCm: { x: lerpNum(a.x, b.x, u), y: lerpNum(a.y, b.y, u), z: lerpNum(a.z, b.z, u) },
          yawDeg: lerpAngleDeg(yawA, yawB, u),
          passed:pts.slice(1,i+1),
        };
      }
    }
  }

  // Arc-length parameterization across shot duration with gentle ease-in/out
  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
    segLens.push(l);
    totalLen += l;
  }
  if (totalLen < 0.5) {
    const last = pts[pts.length - 1];
    return { posCm: { x: last.x, y: last.y, z: last.z }, yawDeg: last.yawDeg ?? startYawDeg };
  }
  const targetDist = applyWorldEasing(localT / dur, 'ease_in_out') * totalLen;
  let acc = 0;
  for (let i = 0; i < segLens.length; i++) {
    const l = segLens[i];
    if (acc + l >= targetDist || i === segLens.length - 1) {
      const u = l > 0.001 ? clamp01Num((targetDist - acc) / l) : 1;
      const a = pts[i];
      const b = pts[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const segYaw = Math.hypot(dx, dz) > 1 ? THREE.MathUtils.radToDeg(Math.atan2(dx, dz)) : startYawDeg;
      const nextSegYaw =
        i + 1 < segLens.length && segLens[i + 1] > 1
          ? THREE.MathUtils.radToDeg(Math.atan2(pts[i + 2].x - b.x, pts[i + 2].z - b.z))
          : b.yawDeg ?? segYaw;
      const yaw = u > 0.72 ? lerpAngleDeg(segYaw, nextSegYaw, (u - 0.72) / 0.28) : segYaw;
      return {
        posCm: { x: lerpNum(a.x, b.x, u), y: lerpNum(a.y, b.y, u), z: lerpNum(a.z, b.z, u) },
        yawDeg: b.yawDeg !== undefined && i === segLens.length - 1 && u > 0.75 ? lerpAngleDeg(yaw, b.yawDeg, (u - 0.75) / 0.25) : yaw,
        passed:pts.slice(1,i+1),
      };
    }
    acc += l;
  }
  const last = pts[pts.length - 1];
  return { posCm: { x: last.x, y: last.y, z: last.z }, yawDeg: last.yawDeg ?? startYawDeg };
}

function lerpAngleDeg(a: number, b: number, t: number): number {
  let diff = ((b - a + 540) % 360) - 180;
  return a + diff * clamp01Num(t);
}

interface CreatureFootprint {widthCm:number;depthCm:number;yawDeg:number}
function resolveCreatureFootprint(x:number,z:number,footprint:CreatureFootprint,box:WorldColliderBox){
  const angle=THREE.MathUtils.degToRad(footprint.yawDeg);
  const axes=(yaw:number)=>[{x:Math.cos(yaw),z:-Math.sin(yaw)},{x:Math.sin(yaw),z:Math.cos(yaw)}];
  const a=axes(angle), b=axes(box.yawRad);
  const dot=(p:{x:number;z:number},q:{x:number;z:number})=>p.x*q.x+p.z*q.z;
  const delta={x:x-box.centerCm.x,z:z-box.centerCm.z};
  let depth=Infinity;
  let pushX=0,pushZ=0;
  for(const axis of [...a,...b]){
    const offset=dot(delta,axis);
    const extentA=footprint.widthCm*.5*Math.abs(dot(a[0],axis))+footprint.depthCm*.5*Math.abs(dot(a[1],axis));
    const extentB=box.halfExtentsCm.x*Math.abs(dot(b[0],axis))+box.halfExtentsCm.z*Math.abs(dot(b[1],axis));
    const overlap=extentA+extentB-Math.abs(offset);
    if(overlap<=.01)return null;
    if(overlap<depth){
      depth=overlap;
      const sign=offset<0?-1:1;
      pushX=axis.x*sign*(overlap+.025);pushZ=axis.z*sign*(overlap+.025);
    }
  }
  return {pushX,pushZ,penetration:depth};
}

function sweepActorPosition2D(
  fromPos: Vec3Cm,
  toPos: Vec3Cm,
  radiusCm: number,
  actorHeightCm: number,
  colliders: WorldColliderBox[],
  ignoredInstanceIds: Set<string>,
  footprint?:CreatureFootprint
): { posCm: Vec3Cm; blocked: boolean; blockedBy: string[] } {
  const dx = toPos.x - fromPos.x;
  const dz = toPos.z - fromPos.z;
  const totalDist = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.min(3000,Math.ceil(totalDist / Math.min(7,Math.max(1,(footprint?Math.min(footprint.widthCm,footprint.depthCm)*.4:radiusCm)*.45)))));
  let cx = fromPos.x;
  let cz = fromPos.z;
  const blockedSet = new Set<string>();

  for (let s = 1; s <= steps; s++) {
    const u = s / steps;
    const stepX = lerpNum(fromPos.x, toPos.x, u);
    const stepZ = lerpNum(fromPos.z, toPos.z, u);
    const stepY = lerpNum(fromPos.y, toPos.y, u);
    // Move incrementally from previous resolved position so a closed door stops traversal cleanly
    const incX = stepX - lerpNum(fromPos.x, toPos.x, (s - 1) / steps);
    const incZ = stepZ - lerpNum(fromPos.z, toPos.z, (s - 1) / steps);
    cx += incX;
    cz += incZ;

    const minY = stepY + Math.min(8,actorHeightCm*.12);
    const maxY = stepY + actorHeightCm - Math.min(10,actorHeightCm*.15);

    for (let iter = 0; iter < 4; iter++) {
      for (const box of colliders) {
        if (!box.solid) continue;
        if (box.instanceId && ignoredInstanceIds.has(box.instanceId)) continue;
        if (box.maxYCm <= minY || box.minYCm >= maxY) continue;
        if (box.sourceKind==='floor' && toPos.y>fromPos.y && box.maxYCm<=stepY+28) continue;
        const hit = footprint?resolveCreatureFootprint(cx,cz,footprint,box):resolveCircleVsObb2D(cx, cz, radiusCm, box);
        if (hit) {
          cx += hit.pushX;
          cz += hit.pushZ;
          if (hit.penetration > 0.5) {
            blockedSet.add(box.instanceId || box.id);
          }
        }
      }
    }
  }

  const lostDist = Math.hypot(toPos.x - cx, toPos.z - cz);
  const blocked = lostDist > (footprint?.widthCm ? Math.min(8,footprint.widthCm*.1) : 8) && blockedSet.size > 0;
  return {
    posCm: { x: Number(cx.toFixed(2)), y: toPos.y, z: Number(cz.toFixed(2)) },
    blocked,
    blockedBy: Array.from(blockedSet),
  };
}

// ---------- Integrated P2.3 Pipeline Frame Evaluator ----------

export interface EvaluatedWorldActorFrame extends EvaluatedActorFrame {
  metricsCm: ActorRigMetricsCm;
  fk: ActorRigFK;
  blocked: boolean;
  blockedBy: string[];
  reachFailed: boolean;
  ikResults: ArmIkSolveResult[];
  seatedPropInstanceId: string | null;
  cinematicTiltDeg?: Vec3Cm;
  cinematicClockSec?: number;
}

export interface EvaluatedWorldProductionFrame extends Omit<EvaluatedProductionFrame, 'actors'> {
  actors: EvaluatedWorldActorFrame[];
  world: EvaluatedWorldState;
  flatShots: FlattenedProductionShot[];
}

function findPlacementInShot(
  shot: FlattenedProductionShot,
  actorId: string
): ShotCastPlacement3D | undefined {
  return (shot.shot.castPlacements ?? []).find(
    (p) => (p.actorId?.trim() || p.castId) === actorId
  );
}

const CREATURE_ROOT_SPEED={walk:85,run:175,hop:47,fly:142,swim:75,hover:45,prowl:110};
function creatureRootSample(start:Vec3Cm,yawDeg:number,elapsed:number,motion:keyof typeof CREATURE_ROOT_SPEED|string|undefined,scale:Vec3Cm){
  const speed=CREATURE_ROOT_SPEED[motion as keyof typeof CREATURE_ROOT_SPEED]??0;
  const distance=Math.min(30000,Math.max(0,elapsed)*speed*scale.z);
  const angle=THREE.MathUtils.degToRad(yawDeg);
  return {posCm:{x:start.x+Math.sin(angle)*distance,y:start.y,z:start.z+Math.cos(angle)*distance},yawDeg};
}
function sweepWaypointPath(
  start:Vec3Cm,sample:ReturnType<typeof sampleWaypointPath>,radius:number,height:number,
  colliders:EvaluatedWorldState['colliders'],ignored:Set<string>,footprint?:CreatureFootprint
) {
  let current=start;
  const blockedBy=new Set<string>();
  let blocked=false;
  for(const next of [...(sample.passed??[]),sample.posCm]){
    const step=sweepActorPosition2D(current,next,radius,height,colliders,ignored,footprint?{...footprint,yawDeg:sample.yawDeg}:undefined);
    current=step.posCm;
    if(step.blocked){
      blocked=true;
      for(const id of step.blockedBy)blockedBy.add(id);
      if(Math.hypot(current.x-next.x,current.z-next.z)>radius*.5)break;
    }
  }
  return {posCm:current,blocked,blockedBy:[...blockedBy]};
}

/**
 * Runs the exact PDF p. 4 evaluation pipeline deterministically from episode time:
 * 1. episode time -> 2. location/prop state -> 3. base motion + expression ->
 * 4. root/path & swept collision -> 5. IK & contact -> 6. world transforms (FK + attached props).
 */
function alignFootContact(
  member: EpisodeCastMember,pos:Vec3Cm,yaw:number,input:PoseParams,side:'L'|'R',target:Vec3Cm,strength:number,
):PoseParams {
  const hip=side==='L'?'lL':'lR',knee=side==='L'?'kL':'kR',ankle=side==='L'?'fLx':'fRx';
  let pose={...input};
  const rad=THREE.MathUtils.degToRad(yaw);
  const sole=(candidate:PoseParams)=>{
    const fk=computeActorRigFK(member,pos,yaw,candidate);
    const f=side==='L'?fk.soleLCm:fk.soleRCm;
    return {y:f.y,z:f.x*Math.sin(rad)+f.z*Math.cos(rad)};
  };
  const reference=sole(pose);
  const targetZ=target.x*Math.sin(rad)+target.z*Math.cos(rad);
  const maxStep=.24*strength;
  for(let i=0;i<3;i++){
    const current=sole(pose), ey=target.y-current.y, ez=targetZ-current.z;
    if(Math.hypot(ey,ez)<1.1)break;
    const h=sole({...pose,[hip]:(pose[hip]??0)+.02}),k=sole({...pose,[knee]:(pose[knee]??0)+.02});
    const a=(h.y-current.y)/.02,b=(k.y-current.y)/.02,c=(h.z-current.z)/.02,d=(k.z-current.z)/.02;
    const aa=a*a+c*c+120,bb=b*b+d*d+120,ab=a*b+c*d,det=aa*bb-ab*ab;
    const r=a*ey+c*ez,q=b*ey+d*ez;
    const adjustH=clampNum((r*bb-q*ab)/det,-maxStep,maxStep);
    const adjustK=clampNum((q*aa-r*ab)/det,-maxStep,maxStep);
    const candidate=clampPoseJointLimits({...pose,[hip]:(pose[hip]??0)+adjustH,[knee]:(pose[knee]??0)+adjustK,
      [ankle]:(pose[ankle]??0)-adjustH-adjustK});
    const after=sole(candidate);
    if(Math.hypot(target.y-after.y,targetZ-after.z)>=Math.hypot(ey,ez))break;
    pose=candidate;
  }
  const after=sole(pose);
  return Math.hypot(target.y-after.y,targetZ-after.z)<Math.hypot(target.y-reference.y,targetZ-reference.z)?pose:input;
}

function translateCarrierPoint(prop: EvaluatedWorldState['props'][number], point:Vec3Cm):Vec3Cm {
  const base=prop.def?.dimensionsCm??prop.dimensionsCm;
  const rad=THREE.MathUtils.degToRad;
  return new THREE.Vector3(point.x*prop.dimensionsCm.x/base.x,point.y*prop.dimensionsCm.y/base.y,point.z*prop.dimensionsCm.z/base.z)
    .applyEuler(new THREE.Euler(rad(prop.rotationDeg.x),rad(prop.rotationDeg.y),rad(prop.rotationDeg.z)))
    .add(new THREE.Vector3(prop.positionCm.x,prop.positionCm.y,prop.positionCm.z));
}

function orientCinematicPoint(point: Vec3Cm, root: Vec3Cm, yaw: number, tilt?: Vec3Cm): Vec3Cm {
  if (!tilt||(!tilt.x&&!tilt.z))return point;
  const rad=THREE.MathUtils.degToRad;
  const rotation=new THREE.Quaternion().setFromEuler(new THREE.Euler(rad(tilt.x),rad(yaw),rad(tilt.z)))
    .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0,-rad(yaw),0)));
  return new THREE.Vector3(point.x-root.x,point.y-root.y,point.z-root.z).applyQuaternion(rotation)
    .add(new THREE.Vector3(root.x,root.y,root.z));
}

function addCinematicShadow(world:EvaluatedWorldState,id:string,p:Vec3Cm,yawDeg:number,widthCm:number,heightCm:number,offset?:Vec3Cm) {
  if (!offset) return;
  const x=p.x+offset.x,z=p.z+offset.z;
  const y=sampleEvaluatedGroundCm(world.location,world.colliders,x,z,p.y);
  (world.cinematicShadows??=[]).push({id,yawDeg,widthCm,heightCm,positionCm:{x,y,z}});
}

export function evaluateWorldProductionFrame(
  episode: KiboverseEpisodeRecord | null,
  rawTimeSec: number,
  options?: {
    missingAssetKeys?: Set<string>;
  }
): EvaluatedWorldProductionFrame {
  const baseFrame = evaluateProductionFrame(episode, rawTimeSec);
  const flatShots = episode ? flattenEpisodeShots(episode.scenes) : [];
  const shotSpans = flatShots.map((fs) => ({
    shotId: fs.shot.id,
    startSec: fs.startSec,
    endSec: fs.endSec,
  }));

  const locationRef = baseFrame.activeShot?.locationId || baseFrame.activeShot?.world3DRef || null;
  const world = evaluateWorldState(episode?.world, locationRef, baseFrame.timeSec, shotSpans, {
    missingAssetKeys: options?.missingAssetKeys,
    sceneId:baseFrame.activeShot?.sceneId,
  });
  const floorSupports=world.colliders.filter(collider=>collider.walkableSupport);

  if (!episode || !baseFrame.activeShot) {
    return {
      ...baseFrame,
      actors: [],
      world,
      flatShots,
    };
  }

  const activeShot = baseFrame.activeShot;
  const activeShotIdx = flatShots.findIndex((fs) => fs.shot.id === activeShot.shot.id);
  const allMotionCues = collectAllNormalizedMotionCues(episode, flatShots);
  const hasWorld = Boolean(world.location);
  const cinematic=scheduleCinematic(episode.world?.cinematicCues,shotSpans,world.location?.locationId);
  const clockFor=(actorId:string)=>Math.min(activeShot.endSec,
    sampleCinematicClock(cinematic('actor',actorId),baseFrame.timeSec,activeShot.startSec));

  // Track resolved end-of-shot positions across contiguous preceding shots (so waypoint travel carries across cuts!)
  const prevEndTransform = new Map<string, { posCm: Vec3Cm; yawDeg: number }>();
  if (hasWorld && activeShotIdx > 0) {
    let prevEndSec = 0;
    let prevLocationId:string|null = null;
    for (let i = 0; i < activeShotIdx; i++) {
      const fs = flatShots[i];
      const fsLocRef = fs.locationId || fs.world3DRef || null;
      const fsWorld = evaluateWorldState(episode.world, fsLocRef, fs.endSec, shotSpans,{sceneId:fs.sceneId});
      const fsLocationId=fsWorld.location?.locationId??null;
      const isContiguous=i>0 && Math.abs(fs.startSec-prevEndSec)<=.05 && fsLocationId===prevLocationId;
      const nextMap = new Map<string, { posCm: Vec3Cm; yawDeg: number }>();
      for (const pl of fs.shot.castPlacements ?? []) {
        const actorId = (pl.actorId?.trim() || pl.castId).trim();
        const prev = isContiguous ? prevEndTransform.get(actorId) : undefined;
        const startPos = pl.positionCm
          ? { x: pl.positionCm.x, y: pl.positionCm.y ?? 0, z: pl.positionCm.z }
          : prev
          ? { ...prev.posCm }
          : { x: 0, y: 0, z: 0 };
        const startYaw = pl.yawDeg ?? pl.facingDeg ?? prev?.yawDeg ?? 0;
        const member = episode.cast.find(c=>c.castId===pl.castId);
        const creature=member?.creature;
        const spec=creature&&CREATURE_BY_ID.get(creature.assetId);
        const creatureSize=creature&&spec?resolveCreatureSize(creature,actorId):undefined;
        const motion=pl.creatureMotion??spec?.naturalMotion;
        const path=pl.pathWaypointsCm;
        if (path?.length || (creatureSize && pl.rootMode==='root_motion')) {
          const sampled = path?.length ? sampleWaypointPath(startPos,startYaw,path,fs.startSec,fs.endSec,fs.endSec)
            : creatureRootSample(startPos,startYaw,fs.endSec-fs.startSec,motion,creatureSize!.scaleXYZ);
          const dimensions=creatureSize?.dimensions;
          const metrics = dimensions ? {capsuleRadiusCm:Math.max(dimensions.x,dimensions.z)*.5,heightCm:dimensions.y}
            : member ? measureActorRigMetrics(member) : { capsuleRadiusCm: 25, heightCm: 168 };
          const footprint=dimensions?{widthCm:dimensions.x,depthCm:dimensions.z,yawDeg:sampled.yawDeg}:undefined;
          const end=sweepWaypointPath(startPos,sampled,metrics.capsuleRadiusCm,metrics.heightCm,fsWorld.colliders,new Set(),footprint);
          nextMap.set(actorId, {posCm:end.posCm,yawDeg:sampled.yawDeg});
        } else {
          nextMap.set(actorId, { posCm: startPos, yawDeg: startYaw });
        }
      }
      prevEndTransform.clear();
      nextMap.forEach((v, k) => prevEndTransform.set(k, v));
      prevEndSec = fs.endSec;
      prevLocationId=fsLocationId;
    }
  }

  const isContiguousActive =
    activeShotIdx > 0 && Math.abs(activeShot.startSec - flatShots[activeShotIdx - 1].endSec) <= 0.05 &&
    (activeShot.locationId||activeShot.world3DRef||null)===(flatShots[activeShotIdx-1].locationId||flatShots[activeShotIdx-1].world3DRef||null);

  // Step 4: Waypoint pathing & swept collision for each actor
  const workingActors: Array<{
    base: EvaluatedActorFrame;
    placement: ShotCastPlacement3D | undefined;
    metrics: ActorRigMetricsCm;
    posCm: Vec3Cm;
    yawDeg: number;
    pose: PoseParams;
    blocked: boolean;
    blockedBy: string[];
    seatedPropInstanceId: string | null;
    ignoredColliders: Set<string>;
    actorCues: NormalizedMotionCue[];
    effects?: ReturnType<typeof sampleCinematicEffects>;
    clockSec: number;
  }> = [];

  const creatures:CreatureStageActor[]=[];
  const castPlacementById=new Map(baseFrame.actors.map(actor=>[actor.actorId,actor]));
  for (let af of baseFrame.actors) {
    const cues=cinematic('actor',af.actorId);
    const clockSec=clockFor(af.actorId);
    const effects=cues.length?sampleCinematicEffects(cues,baseFrame.timeSec):undefined;
    if (af.member.creature) {
      const look=af.member.creature;
      const spec=CREATURE_BY_ID.get(look.assetId);
      if (!spec || !af.visible) continue;
      const pl=findPlacementInShot(activeShot,af.actorId);
      const prev=isContiguousActive ? prevEndTransform.get(af.actorId) : undefined;
      const start=pl?.positionCm ? {...pl.positionCm,y:pl.positionCm.y??0} : prev?.posCm ?? af.positionCm;
      let yawDeg=pl?.yawDeg??pl?.facingDeg??prev?.yawDeg??af.yawDeg;
      const motion=pl?.creatureMotion??spec.naturalMotion;
      const airborne=['fly','swim','hover','climb','vanish','emerge'].includes(motion);
      let positionCm={...start};
      let blocked=false;
      const size=resolveCreatureSize(look,af.actorId);
      if (effects) {
        const factor=effects.scaleXYZ;
        size.scaleXYZ={x:size.scaleXYZ.x*factor.x,y:size.scaleXYZ.y*factor.y,z:size.scaleXYZ.z*factor.z};
        size.dimensions={x:size.dimensions.x*factor.x,y:size.dimensions.y*factor.y,z:size.dimensions.z*factor.z};
      }
      const path=pl?.pathWaypointsCm;
      const leader=pl?.followActorId && castPlacementById.get(pl.followActorId);
      const leaderPlacement=leader?findPlacementInShot(activeShot,leader.actorId):undefined;
      const leaderPos=leader&&leaderPlacement?.pathWaypointsCm?.length
        ?sampleWaypointPath(leaderPlacement.positionCm?{...leaderPlacement.positionCm,y:leaderPlacement.positionCm.y??0}:leader.positionCm,
          leader.yawDeg,leaderPlacement.pathWaypointsCm,activeShot.startSec,activeShot.endSec,clockSec).posCm
        :leader?leader.positionCm:undefined;
      const gap=pl?.followDistanceCm??90;
      const followDistance=leaderPos?Math.hypot(leaderPos.x-start.x,leaderPos.z-start.z):0;
      const followPos=leaderPos&&followDistance>gap
        ?blendCm(start,leaderPos,Math.min((followDistance-gap)/followDistance,(clockSec-activeShot.startSec)*110/followDistance))
        :undefined;
      const sampled=path?.length ? sampleWaypointPath(start,yawDeg,path,activeShot.startSec,activeShot.endSec,clockSec)
        : pl?.rootMode==='root_motion' ? creatureRootSample(start,yawDeg,clockSec-activeShot.startSec,motion,size.scaleXYZ) : followPos?{posCm:followPos,yawDeg:Math.atan2(followPos.x-start.x,followPos.z-start.z)*180/Math.PI}:undefined;
      if (sampled||world.colliders.some(box=>box.solid&&!box.walkableSupport)) {
        const desired=sampled??{posCm:start,yawDeg};
        const {x:widthCm,y:heightCm,z:depthCm}=size.dimensions;
        const swept=sweepWaypointPath(start,desired,Math.max(widthCm,depthCm)*.5,
          heightCm,world.colliders,new Set(),{widthCm,depthCm,yawDeg:desired.yawDeg});
        positionCm=swept.posCm;
        blocked=swept.blocked;
        yawDeg=desired.yawDeg;
      }
      const expression=pl?.creatureExpression??(blocked&&spec.category==='monster'?'reactive':look.expression??'neutral');
      const targetActor=pl?.lookAtActorId?baseFrame.actors.find(candidate=>candidate.actorId===pl.lookAtActorId
        ||candidate.member.castId===pl.lookAtActorId):undefined;
      const targetPlacement=targetActor&&findPlacementInShot(activeShot,targetActor.actorId);
      const targetWaypoints=targetPlacement?.pathWaypointsCm;
      const targetOnPath=targetActor&&targetWaypoints?.length?sampleWaypointPath(targetActor.positionCm,targetActor.yawDeg,
        targetWaypoints,activeShot.startSec,activeShot.endSec,clockSec).posCm:undefined;
      const target=pl?.lookAtTargetCm??targetOnPath??targetActor?.positionCm;
      const targetYawRad=target ? THREE.MathUtils.clamp(THREE.MathUtils.euclideanModulo(
        Math.atan2(target.x-positionCm.x,target.z-positionCm.z)-THREE.MathUtils.degToRad(yawDeg)+Math.PI,Math.PI*2)-Math.PI,
        -1.24,1.24) : undefined;
      let pose=measureCreaturePose(look.assetId,size.scaleXYZ,yawDeg,clockSec,motion,expression,targetYawRad);
      let terrainLift=0;
      if (world.location && !airborne) {
        const ground=(x:number,z:number,y:number)=>sampleEvaluatedGroundCm(world.location,floorSupports,x,z,y);
        const contactY=positionCm.y;
        positionCm.y=ground(positionCm.x,positionCm.z,contactY);
        const feetTargets:Record<string,Vec3Cm>={};
        for(const foot of pose.feet){
          const support=ground(positionCm.x+foot.x,positionCm.z+foot.z,contactY)-positionCm.y;
          if(support>foot.y+.1)feetTargets[foot.name]={x:foot.x,y:support-pose.offsetY,z:foot.z};
        }
        if(Object.keys(feetTargets).length){
          pose=measureCreaturePose(look.assetId,size.scaleXYZ,yawDeg,clockSec,motion,
            expression,targetYawRad,feetTargets,pose.offsetY);
          for(const foot of pose.feet){
            const lowerSurface=ground(positionCm.x+foot.x,positionCm.z+foot.z,contactY);
            terrainLift=Math.max(terrainLift,lowerSurface-positionCm.y-foot.y);
          }
        }
      }
      if (effects) {
        positionCm={x:positionCm.x+effects.offset.x,y:positionCm.y+effects.offset.y,z:positionCm.z+effects.offset.z};
      }
      const toWorld=(p:Vec3Cm)=>orientCinematicPoint(
        {x:positionCm.x+p.x,y:positionCm.y+p.y+terrainLift,z:positionCm.z+p.z},positionCm,yawDeg,effects?.tilt);
      const corners=[pose.minCm.x,pose.maxCm.x].flatMap(x=>[pose.minCm.y,pose.maxCm.y].flatMap(y=>
        [pose.minCm.z,pose.maxCm.z].map(z=>toWorld({x,y,z}))));
      addCinematicShadow(world,af.actorId,positionCm,yawDeg,size.dimensions.x,size.dimensions.y,effects?.shadow);
      const min={x:Math.min(...corners.map(p=>p.x)),y:Math.min(...corners.map(p=>p.y)),z:Math.min(...corners.map(p=>p.z))};
      const max={x:Math.max(...corners.map(p=>p.x)),y:Math.max(...corners.map(p=>p.y)),z:Math.max(...corners.map(p=>p.z))};
      creatures.push({actorId:af.actorId,castId:af.member.castId,name:af.name,look,motion,expression,
        positionCm,yawDeg,timeSec:clockSec,targetYawRad,scaleXYZ:size.scaleXYZ,
        boundsCm:{min,max},blocked,cinematicTiltDeg:effects?.tilt,
        anchorsCm:Object.fromEntries(Object.entries(pose.anchors).map(([key,p])=>[key,toWorld(p)])),
        verticalOffsetCm:pose.offsetY+terrainLift,feetCm:pose.feet.map(toWorld),jointPose:pose.joints});
      continue;
    }
    if (effects && Object.values(effects.scaleXYZ).some(value=>value!==1)) {
      const config=af.member.snapshotConfig, base=config.bodyScale, factor=effects.scaleXYZ;
      af={...af,member:{...af.member,snapshotConfig:{...config,
        bodyScale:{x:base.x*factor.x,y:base.y*factor.y,z:base.z*factor.z}}}};
    }
    const metrics = measureActorRigMetrics(af.member);
    if (effects) metrics.capsuleRadiusCm*=Math.max(effects.scaleXYZ.x,effects.scaleXYZ.z);

    const pl = findPlacementInShot(activeShot, af.actorId);
    const actorCues = allMotionCues.filter((c) => c.actorId === af.actorId);
    const prev = isContiguousActive ? prevEndTransform.get(af.actorId) : undefined;

    const ignoredColliders = new Set<string>();
    // Ignore props carried by this actor
    for (const pr of world.props) {
      if (pr.state.ownerActorId === af.actorId) ignoredColliders.add(pr.instanceId);
    }

    // Detect active seat interaction (sit / stand_up)
    let seatedPropInstanceId: string | null = null;
    const activeSitCue = actorCues.find(
      (c) =>
        (c.motionId === 'sit' || c.motionId === 'stand_up') &&
        clockSec >= c.startSec &&
        clockSec <= c.endSec
    );
    const heldSitCue = [...actorCues]
      .filter((c) => c.motionId === 'sit' && c.endSec <= clockSec)
      .sort((a, b) => b.endSec - a.endSec)[0];
    const laterStandCue = [...actorCues]
      .filter((c) => c.motionId === 'stand_up' && c.endSec <= clockSec)
      .sort((a, b) => b.endSec - a.endSec)[0];
    const isSeated =
      Boolean(activeSitCue) ||
      (Boolean(heldSitCue) && (!laterStandCue || laterStandCue.endSec < heldSitCue.endSec));

    if (isSeated) {
      const targetPid =
        activeSitCue?.targetRef?.propInstanceId ??
        heldSitCue?.targetRef?.propInstanceId ??
        pl?.targetPropInstanceId ??
        null;
      if (targetPid && world.propsById[targetPid]) {
        seatedPropInstanceId = targetPid;
        ignoredColliders.add(targetPid);
      } else {
        // Also ignore nearest chair if sitting right on it
        for (const pr of world.props) {
          if (pr.category === 'chair' || pr.category === 'bed') {
            if (Math.hypot(pr.positionCm.x - af.positionCm.x, pr.positionCm.z - af.positionCm.z) < 55) {
              seatedPropInstanceId = pr.instanceId;
              ignoredColliders.add(pr.instanceId);
              break;
            }
          }
        }
      }
    }

    const rideProp=effects?.ride?.propInstanceId;
    if (rideProp) ignoredColliders.add(rideProp);
    const layoutTarget=pl?.targetPropInstanceId&&world.propsById[pl.targetPropInstanceId];
    if (layoutTarget&&layoutTarget.category==='bed'&&(af.groundingMode==='reclined'||af.activeMotionIds.some(id=>id==='lie_down'||id==='wake_up'))) {
      ignoredColliders.add(layoutTarget.instanceId);
    }

    let posCm: Vec3Cm = { ...af.positionCm };
    let yawDeg = af.yawDeg;
    let blocked = false;
    let blockedBy: string[] = [];

    if (hasWorld) {
      const startPos = pl?.positionCm
        ? { x: pl.positionCm.x, y: pl.positionCm.y ?? 0, z: pl.positionCm.z }
        : prev
        ? { ...prev.posCm }
        : { ...af.positionCm };
      const startYaw = pl?.yawDeg ?? pl?.facingDeg ?? prev?.yawDeg ?? af.yawDeg;

      if (pl?.pathWaypointsCm && pl.pathWaypointsCm.length > 0) {
        const sampled = sampleWaypointPath(
          startPos,
          startYaw,
          pl.pathWaypointsCm,
          activeShot.startSec,
          activeShot.endSec,
          clockSec
        );
        const swept = sweepWaypointPath(
          startPos,
          sampled,
          metrics.capsuleRadiusCm,
          metrics.heightCm,
          world.colliders,
          ignoredColliders
        );
        posCm = swept.posCm;
        yawDeg = sampled.yawDeg;
        blocked = swept.blocked;
        blockedBy = swept.blockedBy;
      } else {
        // Sweep from shot start position to root-motion displaced position
        const desiredPos = pl?.positionCm ? af.positionCm : prev ? { x: prev.posCm.x + (af.positionCm.x - (baseFrame.continuity[af.actorId]?.positionCm.x ?? prev.posCm.x)), y: prev.posCm.y, z: prev.posCm.z + (af.positionCm.z - (baseFrame.continuity[af.actorId]?.positionCm.z ?? prev.posCm.z)) } : af.positionCm;
        const swept = sweepActorPosition2D(
          startPos,
          desiredPos,
          metrics.capsuleRadiusCm,
          metrics.heightCm,
          world.colliders,
          ignoredColliders
        );
        posCm = swept.posCm;
        if (!pl?.yawDeg && pl?.facingDeg === undefined && prev) {
          yawDeg = prev.yawDeg;
        }
        blocked = swept.blocked;
        blockedBy = swept.blockedBy;
      }

      // Snap walkable height unless airborne
      if (af.groundingMode !== 'airborne') {
        const location=world.location;
        if(location?.environment?.hideBaseFloor && location.walkableAreas?.length&&
          !floorSupports.some(support=>supportsWorldFootprint(support,posCm.x,posCm.z,metrics.capsuleRadiusCm))){
          const margin=metrics.capsuleRadiusCm;
          let nearest=posCm,best=Infinity;
          for(const area of location.walkableAreas){
            const x=clampNum(posCm.x,area.minX+margin,Math.max(area.minX+margin,area.maxX-margin));
            const z=clampNum(posCm.z,area.minZ+margin,Math.max(area.minZ+margin,area.maxZ-margin));
            const d=Math.hypot(x-posCm.x,z-posCm.z);
            if(d<best){nearest={x,y:posCm.y,z};best=d;}
          }
          if(best>.1){posCm=nearest;blocked=true;blockedBy=[...blockedBy,location.locationId+'_edge'];}
        }
        const floorY = sampleEvaluatedGroundCm(world.location,floorSupports,posCm.x,posCm.z,posCm.y);
        posCm = { ...posCm, y: floorY + (world.location?.environment?.hoverCm ?? 0) };
      }
    }

    workingActors.push({
      base: af,
      placement: pl,
      metrics,
      posCm,
      yawDeg,
      pose: { ...af.pose },
      blocked,
      blockedBy,
      seatedPropInstanceId,
      ignoredColliders,
      actorCues,effects,clockSec,
    });
  }

  // Actor-vs-actor separation (3 light iterations, never pushing inside walls)
  if (hasWorld && workingActors.length >= 2) {
    for (let iter = 0; iter < 3; iter++) {
      for (let i = 0; i < workingActors.length; i++) {
        for (let j = i + 1; j < workingActors.length; j++) {
          const a = workingActors[i];
          const b = workingActors[j];
          if (!a.base.visible || !b.base.visible) continue;
          if (Math.abs(a.posCm.y - b.posCm.y) > 130) continue;
          const dx = b.posCm.x - a.posCm.x;
          const dz = b.posCm.z - a.posCm.z;
          const dist = Math.hypot(dx, dz);
          const minDist = a.metrics.capsuleRadiusCm + b.metrics.capsuleRadiusCm + 4;
          if (dist < minDist) {
            const nx = dist > 1e-4 ? dx / dist : 1;
            const nz = dist > 1e-4 ? dz / dist : 0;
            const push = (minDist - dist) * 0.5;
            a.posCm = { ...a.posCm, x: a.posCm.x - nx * push, z: a.posCm.z - nz * push };
            b.posCm = { ...b.posCm, x: b.posCm.x + nx * push, z: b.posCm.z + nz * push };
          }
        }
      }
    }
    // Re-clamp against static world colliders
    for (const a of workingActors) {
      const clamped = sweepActorPosition2D(a.posCm, a.posCm, a.metrics.capsuleRadiusCm, a.metrics.heightCm, world.colliders, a.ignoredColliders);
      a.posCm = clamped.posCm;
      if (clamped.blocked) {
        a.blocked = true;
        a.blockedBy = Array.from(new Set([...a.blockedBy, ...clamped.blockedBy]));
      }
    }
  }

  // Step 5: Seat alignment, arm IK & foot grounding
  const finalActors: EvaluatedWorldActorFrame[] = [];
  const fkByActorId = new Map<string, ActorRigFK>();

  for (const wa of workingActors) {
    let pose = { ...wa.pose };
    const ikResults: ArmIkSolveResult[] = [];
    let reachFailed = false;
    const spec = BODY_PROFILE_SPECS[sanitizeBodyProfile(wa.base.member.snapshotConfig.bodyProfile)];

    const ride=wa.effects?.ride;
    const carrier=ride?.propInstanceId?world.propsById[ride.propInstanceId]:undefined;
    let ridingWeight=0;
    let rideSeat:NonNullable<typeof carrier>['anchorsWorld'][string]|undefined;
    if (ride&&carrier) {
      const activeTime=baseFrame.timeSec;
      const anchor=ride.anchorId?carrier.anchorsWorld[ride.anchorId]:Object.values(carrier.anchorsWorld)
        .find(a=>a.anchor.type==='seat'||a.anchor.type==='foot'||a.anchor.type==='entry');
      const exit=ride.exitAnchorId?carrier.anchorsWorld[ride.exitAnchorId]:
        Object.values(carrier.anchorsWorld).find(a=>a.anchor.type==='exit');
      if (anchor) {
        const inWeight=cinematicEase((activeTime-ride.start)/Math.max(.005,ride.enterSec??.35));
        const outWeight=exit?cinematicEase((activeTime-(ride.end-(ride.exitSec??.35)))/Math.max(.005,ride.exitSec??.35)):0;
        const dimensions=carrier.def?.dimensionsCm??carrier.dimensionsCm;
        let support={...anchor.positionCm};
        if (carrier.propId==='p25bx_elevator') {
          support.y+=160*carrier.dimensionsCm.y/dimensions.y*Number(carrier.state.custom?.liftRatio??0);
        } else if (carrier.propId==='p25bx_escalator'&&exit) {
          const tread=carrier.def?.parts?.find(part=>part.motion?.channel==='stepRatio'&&part.motion.cyclePhase===0);
          const travel=tread?.motion?.translationCm;
          const u=clampNum(Number(carrier.state.custom?.stepRatio??0),0,.998);
          support=tread&&travel?translateCarrierPoint(carrier,{x:tread.positionCm.x+travel.x*u,
            y:tread.positionCm.y+tread.sizeCm.y*.5+travel.y*u,z:tread.positionCm.z+travel.z*u})
            :blendCm(anchor.positionCm,exit.positionCm,u);
        }
        rideSeat=anchor.anchor.type==='seat'?anchor:undefined;
        const elevation=rideSeat?(carrier.def?.interactionAnchors?.find(a=>a.type==='entry')?.localPositionCm.y??0):0;
        let mount=rideSeat?{...support,y:carrier.positionCm.y+elevation*carrier.dimensionsCm.y/dimensions.y}:support;
        if(!rideSeat&&inWeight>.98){
          const base=computeActorRigFK(wa.base.member,mount,carrier.rotationDeg.y,pose);
          mount={...mount,y:mount.y+clampNum(mount.y-Math.min(base.soleLCm.y,base.soleRCm.y),-8,8)};
        }
        let dismount=exit?.positionCm;
        if(dismount&&carrier.propId==='p25bx_elevator') dismount={...dismount,y:support.y};
        wa.posCm=blendCm(wa.posCm,mount,inWeight);
        if(dismount)wa.posCm=blendCm(wa.posCm,dismount,outWeight);
        const yaw=carrier.rotationDeg.y+(anchor.anchor.localRotationDeg?.y??0);
        wa.yawDeg+=(((yaw-wa.yawDeg+540)%360)-180)*inWeight;
        ridingWeight=inWeight*(1-outWeight);
        if (rideSeat&&ridingWeight>.01) {
          const pelvisY=cmToRig(support.y-wa.posCm.y+4)/wa.metrics.scaleY-spec.hipsY;
          pose.y=lerpNum(pose.y??0,pelvisY,ridingWeight);
          pose.lL=lerpNum(pose.lL??0,-1.34,ridingWeight);
          pose.lR=lerpNum(pose.lR??0,-1.34,ridingWeight);
          pose.kL=lerpNum(pose.kL??0,1.42,ridingWeight);
          pose.kR=lerpNum(pose.kR??0,1.42,ridingWeight);
          if(rideSeat.anchor.anchorId==='driver_seat') for(const [side,token] of [['L','left'],['R','right']] as const){
            const pedal=Object.values(carrier.anchorsWorld).find(a=>a.anchor.anchorId.includes('pedal')&&a.anchor.anchorId.includes(token));
            if(pedal)pose=alignFootContact(wa.base.member,wa.posCm,wa.yawDeg,pose,side,pedal.positionCm,ridingWeight);
          }
        }
      }
    }

    // 5a. Seat height alignment (pelvis matches chair/bed seat surface, feet stay on floor)
    if (!ride && wa.seatedPropInstanceId && world.propsById[wa.seatedPropInstanceId]) {
      const prop = world.propsById[wa.seatedPropInstanceId];
      const sitCue = wa.actorCues.find(
        (c) => c.motionId === 'sit' && wa.clockSec >= c.startSec && wa.clockSec <= c.endSec
      );
      const extensionVehicle=prop.category==='vehicle';
      const heldCue=extensionVehicle ? [...wa.actorCues].reverse().find(c=>c.motionId==='sit'&&c.endSec<=wa.clockSec) : undefined;
      const requested=extensionVehicle?(sitCue?.targetRef?.anchorId??heldCue?.targetRef?.anchorId??wa.placement?.targetAnchorId):undefined;
      const requestedAnchor=requested?prop.anchorsWorld[requested]:undefined;
      const seatAnchor=requestedAnchor?.anchor.type==='seat'?requestedAnchor:
        Object.values(prop.anchorsWorld).find((a) => a.anchor.type === 'seat') ?? null;
      const seatY = seatAnchor ? seatAnchor.positionCm.y : prop.worldMaxCm.y * 0.5;
      const standCue = wa.actorCues.find(
        (c) => c.motionId === 'stand_up' && wa.clockSec >= c.startSec && wa.clockSec <= c.endSec
      );
      let sitWeight = 1;
      if (sitCue) {
        sitWeight = applyWorldEasing((wa.clockSec - sitCue.startSec) / Math.max(0.1, sitCue.endSec - sitCue.startSec), 'ease_in_out');
      } else if (standCue) {
        sitWeight = 1 - applyWorldEasing((wa.clockSec - standCue.startSec) / Math.max(0.1, standCue.endSec - standCue.startSec), 'ease_in_out');
      }
      if (sitWeight > 0.05) {
        if(extensionVehicle&&seatAnchor){
          wa.posCm={...wa.posCm,x:lerpNum(wa.posCm.x,seatAnchor.positionCm.x,sitWeight),
            z:lerpNum(wa.posCm.z,seatAnchor.positionCm.z,sitWeight)};
          const yaw=prop.rotationDeg.y+(seatAnchor.anchor.localRotationDeg?.y??0);
          const delta=((yaw-wa.yawDeg+540)%360)-180;
          wa.yawDeg+=delta*sitWeight;
        }
        const targetHipsRigY = cmToRig(seatY - wa.posCm.y + 4) / wa.metrics.scaleY; // slight thigh cushion thickness
        const desiredOffsetY = targetHipsRigY - spec.hipsY;
        pose.y = lerpNum(pose.y ?? 0, desiredOffsetY, sitWeight);
        // Ensure clean seated thigh/knee bend so feet rest near floor
        pose.lL = lerpNum(pose.lL ?? 0, -1.42, sitWeight * 0.75);
        pose.lR = lerpNum(pose.lR ?? 0, -1.42, sitWeight * 0.75);
        pose.kL = lerpNum(pose.kL ?? 0, 1.48, sitWeight * 0.75);
        pose.kR = lerpNum(pose.kR ?? 0, 1.48, sitWeight * 0.75);
        pose.fLx = lerpNum(pose.fLx ?? 0, -0.06, sitWeight * 0.75);
        pose.fRx = lerpNum(pose.fRx ?? 0, -0.06, sitWeight * 0.75);
      }
    }

    const bedRef=wa.placement?.targetPropInstanceId;
    const bed=bedRef?world.propsById[bedRef]:undefined;
    if (bed?.category==='bed'&&wa.base.groundingMode==='reclined'&&Math.abs(pose.hipsRx??0)>.12) {
      const recline=clampNum(Math.abs(pose.hipsRx??0)/1.46,0,1);
      const support=Object.values(bed.anchorsWorld).find(anchor=>anchor.anchor.type==='seat');
      const sample=computeActorRigFK(wa.base.member,wa.posCm,wa.yawDeg,pose);
      const surfaceY=(support?.positionCm.y??bed.worldMaxCm.y);
      const backY=Math.min(sample.hipsCm.y,sample.shoulderLCm.y,sample.shoulderRCm.y)-wa.metrics.torsoDepthCm*.48;
      const adjust=clampNum(surfaceY-backY,-wa.metrics.heightCm*.55,wa.metrics.heightCm*.55);
      pose.y=(pose.y??0)+cmToRig(adjust*recline)/wa.metrics.scaleY;
    }

    // 5b. Two-bone arm IK from active world prop cues
    const actorInteractions: ActivePropCueInteraction[] = world.activeInteractions.filter(
      (ix) => ix.actorId === wa.base.actorId && ix.ikEnabled
    );
    const solvedHands = new Set<'left' | 'right'>();

    for (const ix of actorInteractions) {
      const prop = world.propsById[ix.targetInstanceId];
      if (!prop || !prop.visible) continue;
      const anchorEntry =
        (ix.anchorId && prop.anchorsWorld[ix.anchorId]) ||
        Object.values(prop.anchorsWorld)[0] ||
        null;
      const targetCm: Vec3Cm = ix.contactPositionCm ? {...ix.contactPositionCm} : anchorEntry
        ? { ...anchorEntry.positionCm }
        : {
            x: prop.positionCm.x,
            y: prop.positionCm.y + prop.dimensionsCm.y * (ix.operation === 'press' ? 0.98 : 0.6),
            z: prop.positionCm.z,
          };
      // If pressing an alarm button, track slight depression at contact
      if (!ix.contactPositionCm && ix.operation === 'press' && prop.category === 'alarm_clock') {
        targetCm.y -= (prop.state.pressedRatio ?? 0) * 1.8;
      }
      const hand = ix.hand;
      if (solvedHands.has(hand)) continue;
      const mode: 'tip' | 'palm' = ix.operation === 'attach' || ix.operation === 'detach' ? 'palm' : 'tip';
      const solved = solveTwoBoneArmIkOnPose(
        wa.base.member,
        wa.posCm,
        wa.yawDeg,
        pose,
        hand,
        targetCm,
        ix.ikWeight,
        mode,
        true
      );
      pose = solved.pose;
      ikResults.push(solved.result);
      solvedHands.add(hand);
      if (solved.result.reachFailed) reachFailed = true;
    }

    const wheelPart=carrier?.def?.parts?.find(part=>part.partRole==='steering'||part.motion?.channel==='steeringDeg');
    const wheelAnchor=carrier&&(Object.values(carrier.anchorsWorld).find(anchor=>/steer/.test(anchor.anchor.anchorId))??
      (wheelPart?{positionCm:translateCarrierPoint(carrier,wheelPart.motion?.pivotCm??wheelPart.positionCm)}:undefined));
    if (rideSeat?.anchor.anchorId==='driver_seat'&&carrier&&ridingWeight>.1) {
      if(wheelAnchor)pose.tx=lerpNum(pose.tx??0,.16,ridingWeight);
      const yaw=THREE.MathUtils.degToRad(wa.yawDeg);
      for(const [hand,side] of [['left',1],['right',-1]] as const){
        if(solvedHands.has(hand))continue;
        const explicit=carrier.anchorsWorld['handlebar_'+hand]?.positionCm;
        const wheel=wheelAnchor?.positionCm;
        const target=explicit??(wheel?{x:wheel.x+Math.cos(yaw)*13*side,y:wheel.y,z:wheel.z-Math.sin(yaw)*13*side}:undefined);
        if(!target)continue;
        const result=solveTwoBoneArmIkOnPose(wa.base.member,wa.posCm,wa.yawDeg,pose,hand,target,ridingWeight,'palm',false);
        pose=result.pose;ikResults.push(result.result);solvedHands.add(hand);
      }
    }

    // 5c. Two-bone arm IK from motion cues carrying targetRef (propInstanceId or targetCm)
    for (const cue of wa.actorCues) {
      if (
        !cue.targetRef ||
        cue.targetRef.ikEnabled === false ||
        wa.clockSec < cue.startSec ||
        wa.clockSec > cue.endSec
      ) {
        continue;
      }
      if (cue.motionId !== 'reach' && cue.motionId !== 'point' && cue.motionId !== 'knock' && cue.motionId !== 'carry') {
        continue;
      }
      const hand: 'left' | 'right' = cue.targetRef.hand === 'left' ? 'left' : 'right';
      if (solvedHands.has(hand)) continue;

      let targetCm: Vec3Cm | null = null;
      if (cue.targetRef.propInstanceId && world.propsById[cue.targetRef.propInstanceId]) {
        const pr = world.propsById[cue.targetRef.propInstanceId];
        const aId = cue.targetRef.anchorId || cue.targetRef.anchor;
        const anc = (aId && pr.anchorsWorld[aId]) || Object.values(pr.anchorsWorld)[0];
        targetCm = anc ? { ...anc.positionCm } : { x: pr.positionCm.x, y: pr.positionCm.y + pr.dimensionsCm.y * 0.9, z: pr.positionCm.z };
      } else if (cue.targetRef.targetCm) {
        targetCm = { ...cue.targetRef.targetCm };
      }
      if (!targetCm) continue;
      if (cue.motionId === 'point') {
        // Pointing doesn't need to touch — aim smoothly without triggering reach_failed
        const w = cueEnvelopeWeight(wa.clockSec, cue.startSec, cue.endSec, cue.blendInSec, cue.blendOutSec);
        const solved = solveTwoBoneArmIkOnPose(wa.base.member, wa.posCm, wa.yawDeg, pose, hand, targetCm, w * 0.78, 'tip', false);
        pose = solved.pose;
        solvedHands.add(hand);
        continue;
      }
      const w = cueEnvelopeWeight(wa.clockSec, cue.startSec, cue.endSec, cue.blendInSec, cue.blendOutSec);
      const solved = solveTwoBoneArmIkOnPose(wa.base.member, wa.posCm, wa.yawDeg, pose, hand, targetCm, w, cue.targetRef.contactMode??'tip', true);
      pose = solved.pose;
      ikResults.push(solved.result);
      solvedHands.add(hand);
      if (solved.result.reachFailed) reachFailed = true;
    }

    // 5d. Grounding / foot-sole contact guard (skip when airborne or lying down)
    const isLying = wa.base.groundingMode==='reclined'||wa.base.activeMotionIds.includes('lie_down') || wa.base.activeMotionIds.includes('wake_up');
    if (ridingWeight<.01 && !ride && wa.base.groundingMode !== 'airborne' && !isLying && !world.location?.environment?.hoverCm) {
      const fkCheck = computeActorRigFK(wa.base.member, wa.posCm, wa.yawDeg, pose);
      if(floorSupports.length || world.location?.stairs?.length){
        for(const [side,foot] of [['L',fkCheck.soleLCm],['R',fkCheck.soleRCm]] as const){
          const targetY=sampleEvaluatedGroundCm(world.location,floorSupports,foot.x,foot.z,foot.y);
          const gap=targetY-foot.y;
          if(gap>1&&gap<wa.metrics.heightCm*.16){
            pose=alignFootContact(wa.base.member,wa.posCm,wa.yawDeg,pose,side,{...foot,y:targetY},.82);
          }
        }
      }
      const corrected=pose!==wa.pose&&(floorSupports.length||world.location?.stairs?.length)
        ?computeActorRigFK(wa.base.member,wa.posCm,wa.yawDeg,pose):fkCheck;
      const minSoleY = Math.min(corrected.soleLCm.y, corrected.soleRCm.y);
      const floorY = hasWorld ? sampleEvaluatedGroundCm(world.location,floorSupports,wa.posCm.x,wa.posCm.z,wa.posCm.y) : wa.posCm.y;
      const supportLift=hasWorld?Math.max(...[corrected.soleLCm,corrected.soleRCm].map(foot=>
        sampleEvaluatedGroundCm(world.location,floorSupports,foot.x,foot.z,wa.posCm.y)-foot.y)):0;
      const boundedLift=Math.min(supportLift,wa.metrics.heightCm*.13);
      if (minSoleY < floorY - 0.35 || boundedLift>.35) {
        pose.y = (pose.y ?? 0) + cmToRig(Math.max(floorY-minSoleY,boundedLift)) / wa.metrics.scaleY;
      } else if (!wa.seatedPropInstanceId && wa.base.groundingMode !== 'seated' && minSoleY > floorY + 0.8) {
        // Keep standing/walking feet planted without floating
        const isWalking =
          wa.base.activeMotionIds.includes('walk') ||
          wa.base.activeMotionIds.includes('walk_slow') ||
          wa.base.activeMotionIds.includes('run') ||
          wa.base.activeMotionIds.includes('sprint');
        if (!isWalking || minSoleY > floorY + 3.5) {
          pose.y = (pose.y ?? 0) - cmToRig(minSoleY - floorY) / wa.metrics.scaleY;
        }
      }
      pose = clampPoseJointLimits(pose);
    }

    if (wa.effects) {
      const {offset,shadow}=wa.effects;
      addCinematicShadow(world,wa.base.actorId,wa.posCm,wa.yawDeg,wa.metrics.torsoWidthCm,wa.metrics.heightCm,shadow);
      wa.posCm={x:wa.posCm.x+offset.x,y:wa.posCm.y+offset.y,z:wa.posCm.z+offset.z};
    }
    const fk = computeActorRigFK(wa.base.member, wa.posCm, wa.yawDeg, pose);
    const tilt=wa.effects?.tilt;
    if (tilt&&(tilt.x||tilt.z)) {
      const {minCm,maxCm}=fk;
      const corners=[minCm.x,maxCm.x].flatMap(x=>[minCm.y,maxCm.y].flatMap(y=>
        [minCm.z,maxCm.z].map(z=>orientCinematicPoint({x,y,z},wa.posCm,wa.yawDeg,tilt))));
      for(const point of Object.values(fk)) if('x' in point&&point!==minCm&&point!==maxCm)
        Object.assign(point,orientCinematicPoint(point,wa.posCm,wa.yawDeg,tilt));
      for(const axis of ['x','y','z'] as const){
        minCm[axis]=Math.min(...corners.map(p=>p[axis]));
        maxCm[axis]=Math.max(...corners.map(p=>p[axis]));
      }
    }
    fkByActorId.set(wa.base.actorId, fk);

    finalActors.push({
      ...wa.base,
      positionCm: {
        x: Number(wa.posCm.x.toFixed(2)),
        y: Number(wa.posCm.y.toFixed(2)),
        z: Number(wa.posCm.z.toFixed(2)),
      },
      rigPosition: [cmToRig(wa.posCm.x), cmToRig(wa.posCm.y), cmToRig(wa.posCm.z)],
      yawDeg: Number(wa.yawDeg.toFixed(2)),
      yawRad: THREE.MathUtils.degToRad(wa.yawDeg),
      pose,
      metricsCm: wa.metrics,
      fk,
      blocked: wa.blocked,
      blockedBy: wa.blockedBy,
      reachFailed,
      ikResults,
      seatedPropInstanceId: wa.seatedPropInstanceId ?? (rideSeat&&ridingWeight>.5?carrier?.instanceId??null:null),
      cinematicTiltDeg: tilt,
      cinematicClockSec:wa.effects?wa.clockSec:undefined,
    });
  }

  // Step 6: Sync attached (carried) props to their owning actor's hand socket
  for (const prop of world.props) {
    if (!prop.state.ownerActorId) continue;
    const ownerFk = fkByActorId.get(prop.state.ownerActorId);
    const ownerActor = finalActors.find((a) => a.actorId === prop.state.ownerActorId);
    if (!ownerFk || !ownerActor) continue;
    const isLeft = prop.state.ownerHand === 'left';
    const palm = isLeft ? ownerFk.palmLCm : ownerFk.palmRCm;
    const gripAnchors=Object.values(prop.anchorsWorld);
    const customAnchor=prop.state.custom?.carryAnchorId;
    const selected=typeof customAnchor==='string'?prop.anchorsWorld[customAnchor]:undefined;
    const extension=prop.propId.startsWith('p25bx_');
    const gripAnchor=selected??gripAnchors.find(a=>a.anchor.type==='handGrip'&&a.anchor.hand===(isLeft?'left':'right'))
      ??gripAnchors.find(a=>a.anchor.type==='handGrip');
    const offsetY=gripAnchor?gripAnchor.anchor.localPositionCm.y:prop.dimensionsCm.y*.5;
    if(extension&&gripAnchor){
      const angle=ownerActor.yawDeg*Math.PI/180;
      const sin=Math.sin(angle),cos=Math.cos(angle);
      const offset=gripAnchor.anchor.localPositionCm;
      const dimensions=prop.def?.dimensionsCm??prop.dimensionsCm;
      const local={x:offset.x*prop.dimensionsCm.x/dimensions.x,y:offset.y*prop.dimensionsCm.y/dimensions.y,
        z:offset.z*prop.dimensionsCm.z/dimensions.z};
      const anchorType=gripAnchor.anchor.type;
      const shoulders={x:(ownerFk.shoulderLCm.x+ownerFk.shoulderRCm.x)*.5,
        y:(ownerFk.shoulderLCm.y+ownerFk.shoulderRCm.y)*.5,z:(ownerFk.shoulderLCm.z+ownerFk.shoulderRCm.z)*.5};
      const socket=anchorType==='back'?{x:shoulders.x-sin*18,y:shoulders.y-22,z:shoulders.z-cos*18}:
        anchorType==='shoulder'?(isLeft?ownerFk.shoulderLCm:ownerFk.shoulderRCm):palm;
      prop.positionCm={x:socket.x-local.x*cos-local.z*sin,y:socket.y-local.y,z:socket.z+local.x*sin-local.z*cos};
    }else{
      prop.positionCm={x:Number(palm.x.toFixed(2)),y:Number((palm.y-offsetY*.5).toFixed(2)),z:Number(palm.z.toFixed(2))};
    }
    prop.rotationDeg = { x: ownerActor.cinematicTiltDeg?.x??0, y: ownerActor.yawDeg, z: ownerActor.cinematicTiltDeg?.z??0 };
    for(const anchor of gripAnchors)anchor.positionCm=translateCarrierPoint(prop,anchor.anchor.localPositionCm);
    const hx = prop.dimensionsCm.x * 0.5;
    const hz = prop.dimensionsCm.z * 0.5;
    prop.worldMinCm = { x: prop.positionCm.x - hx, y: prop.positionCm.y, z: prop.positionCm.z - hz };
    prop.worldMaxCm = {
      x: prop.positionCm.x + hx,
      y: prop.positionCm.y + prop.dimensionsCm.y,
      z: prop.positionCm.z + hz,
    };
  }

  world.creatureActors=creatures;
  world.fantasyFrames=evaluateFantasyCues(episode.world?.fantasyCues,world.location?.locationId,
    activeShot.shot.id,activeShot.startSec,baseFrame.timeSec,(kind,id,anchor)=>{
      if(kind==='prop') {
        const prop=world.propsById[id];
        return prop?.visible ? {positionCm:anchor?prop.anchorsWorld[anchor]?.positionCm??prop.positionCm:prop.positionCm,yawDeg:prop.rotationDeg.y,scaleXYZ:prop.cinematicScale} : undefined;
      }
      const creature=creatures.find(a=>a.actorId===id||a.castId===id);
      if(creature) return {...creature,positionCm:anchor?creature.anchorsCm[anchor]??creature.positionCm:creature.positionCm};
      return finalActors.find(a=>a.visible&&(a.actorId===id||a.castMemberId===id));
    });

  return {
    ...baseFrame,
    actors: finalActors,
    world,
    flatShots,
  };
}

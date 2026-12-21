import { Euler, Quaternion, Vector3 } from 'three';
import { cueFraction, sampleCinematicClock, sampleCinematicEffects, sampleCinematicPath, sanitizeCinematicCue, scheduleCinematic } from './cinematicTimeline';
import {sanitizeLocationAssembly} from './smartAssemblyTypes';
import {sanitizeFantasyCue, type FantasyFrame, type CreatureStageActor} from './fantasyCatalog';
import { EXTENSION_VEHICLES } from './worldExtensionVehicles';
import { EXTENSION_INTERIORS, EXTENSION_STORY, EXTENSION_ENVIRONMENT } from './worldExtensionObjects';
import { WORLD_LIBRARY_PROPS } from './worldLibraryProps';
import {
  type CameraEasing,
  type EpisodeCastMember,
  type EpisodeWorldState,
  type StoryboardSceneSkeleton,
  type Vec3Cm,
  type WorldAssetRef,
  type WorldInteractionAnchor,
  type WorldLocationDef,
  type WorldOpeningDef,
  type WorldPropCategory,
  type WorldPropCue,
  type WorldPropDef,
  type WorldPropInstance,
  type WorldPropState,
  type WorldSecondaryMotionCue,
  type WorldWallSide,
} from '../types/productionLayout';

export const WORLD_FPS = 30;
export const DEFAULT_WALL_THICKNESS_CM = 12;
export const DEFAULT_CEILING_HEIGHT_CM = 280;

// ---------- Reusable Math & Easing Helpers ----------

export function clampNum(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function clamp01Num(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

export function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function applyWorldEasing(rawT: number, easing: CameraEasing = 'ease_in_out'): number {
  const t = clamp01Num(rawT);
  switch (easing) {
    case 'linear':
      return t;
    case 'step':
      return t >= 1 ? 1 : 0;
    case 'ease_in':
      return t * t * t;
    case 'ease_out': {
      const u = 1 - t;
      return 1 - u * u * u;
    }
    case 'ease_in_out':
    default:
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
}

export function isFinitePositive(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v > 0;
}

export function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed) || /^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return fallback;
}

export function isSafeWorldAssetUrl(url: string | null | undefined): boolean {
  if (url === null || url === undefined || url === '') return true;
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('blob:') ||
    lower.startsWith('file:') ||
    lower.includes('\0')
  ) {
    return false;
  }
  if (trimmed.includes('\\') || trimmed.includes('..')) {
    return false;
  }
  // Allow root-relative app asset paths, relative assets/ paths, or https URLs
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('assets/')) {
    return true;
  }
  if (lower.startsWith('https://')) {
    return true;
  }
  return false;
}

function sanitizeVec3(raw: unknown, fallback: Vec3Cm): Vec3Cm {
  if (Array.isArray(raw) && raw.length >= 3) {
    return {
      x: isFiniteNum(raw[0]) ? raw[0] : fallback.x,
      y: isFiniteNum(raw[1]) ? raw[1] : fallback.y,
      z: isFiniteNum(raw[2]) ? raw[2] : fallback.z,
    };
  }
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    return {
      x: isFiniteNum(o.x) ? o.x : fallback.x,
      y: isFiniteNum(o.y) ? o.y : fallback.y,
      z: isFiniteNum(o.z) ? o.z : fallback.z,
    };
  }
  return { ...fallback };
}

function sanitizePositiveVec3(raw: unknown, fallback: Vec3Cm): Vec3Cm {
  const v = sanitizeVec3(raw, fallback);
  return {
    x: v.x > 0 && Number.isFinite(v.x) ? v.x : fallback.x,
    y: v.y > 0 && Number.isFinite(v.y) ? v.y : fallback.y,
    z: v.z > 0 && Number.isFinite(v.z) ? v.z : fallback.z,
  };
}

// ---------- Reusable Parametric Prop Registry (NOT a bundled episode template) ----------

export const WORLD_PROP_REGISTRY: readonly WorldPropDef[] = [
  {
    propId: 'prop_bed_single',
    name: 'Kasur Single',
    category: 'bed',
    source: 'parametric',
    shape: 'composite',
    dimensionsCm: { x: 100, y: 55, z: 200 },
    pivot: 'bottom_center',
    colorHex: '#B7C8D6',
    secondaryColorHex: '#D5C1A1',
    material: { roughness: 0.85, metalness: 0.0, textureKind: 'fabric' },
    collider: { enabled: true, shape: 'obb', layer: 'furniture' },
    interactionAnchors: [
      {
        anchorId: 'bed_seat',
        type: 'seat',
        localPositionCm: { x: 42, y: 55, z: 0 },
        approachPositionCm: { x: 88, y: 0, z: 0 },
        approachYawDeg: 90,
        clearanceCm: 35,
      },
    ],
  },
  {
    propId: 'prop_nightstand_wood',
    name: 'Nakas Kayu',
    category: 'nightstand',
    source: 'parametric',
    shape: 'composite',
    dimensionsCm: { x: 45, y: 50, z: 45 },
    pivot: 'bottom_center',
    colorHex: '#D5C1A1',
    material: { roughness: 0.72, metalness: 0.02, textureKind: 'wood' },
    collider: { enabled: true, shape: 'obb', layer: 'furniture' },
    interactionAnchors: [
      {
        anchorId: 'drawer_handle',
        type: 'handGrip',
        localPositionCm: { x: 0, y: 34, z: -23 },
        hand: 'right',
        reachCm: 65,
      },
    ],
  },
  {
    propId: 'prop_alarm_clock_round',
    name: 'Jam Alarm Bulat',
    category: 'alarm_clock',
    source: 'parametric',
    shape: 'composite',
    dimensionsCm: { x: 14, y: 14, z: 7 },
    pivot: 'bottom_center',
    colorHex: '#FFFFFF',
    secondaryColorHex: '#20242A',
    material: { roughness: 0.78, metalness: 0.04, textureKind: 'alarm_dial' },
    collider: { enabled: true, shape: 'aabb', layer: 'furniture' },
    interactionAnchors: [
      {
        anchorId: 'button',
        type: 'button',
        localPositionCm: { x: 0, y: 14, z: 0 },
        hand: 'right',
        approachPose: 'reach',
        contactWindow: [0.45, 0.85],
        reachCm: 72,
      },
    ],
  },
  {
    propId: 'prop_desk_wood',
    name: 'Meja Kayu',
    category: 'desk',
    source: 'parametric',
    shape: 'composite',
    dimensionsCm: { x: 110, y: 75, z: 55 },
    pivot: 'bottom_center',
    colorHex: '#D5C1A1',
    material: { roughness: 0.7, metalness: 0.02, textureKind: 'wood' },
    collider: { enabled: true, shape: 'obb', layer: 'furniture' },
  },
  {
    propId: 'prop_chair_wood',
    name: 'Kursi Kayu',
    category: 'chair',
    source: 'parametric',
    shape: 'composite',
    dimensionsCm: { x: 45, y: 90, z: 45 },
    pivot: 'bottom_center',
    colorHex: '#D5C1A1',
    material: { roughness: 0.72, metalness: 0.02, textureKind: 'wood' },
    collider: { enabled: true, shape: 'obb', layer: 'furniture' },
    interactionAnchors: [
      {
        anchorId: 'seat',
        type: 'seat',
        localPositionCm: { x: 0, y: 45, z: 2 },
        approachPositionCm: { x: 0, y: 0, z: -56 },
        approachYawDeg: 180,
        approachPose: 'sit',
        clearanceCm: 36,
      },
    ],
  },
  {
    propId: 'prop_door_interior',
    name: 'Pintu Interior',
    category: 'door',
    source: 'parametric',
    shape: 'composite',
    dimensionsCm: { x: 90, y: 210, z: 4 },
    pivot: 'hinge',
    hingeSide: 'maxX',
    colorHex: '#B99268',
    secondaryColorHex: '#D4B26A',
    material: { roughness: 0.68, metalness: 0.03, textureKind: 'wood' },
    collider: { enabled: true, shape: 'obb', layer: 'door' },
    interactionAnchors: [
      {
        anchorId: 'doorHandle',
        type: 'doorHandle',
        localPositionCm: { x: -78, y: 102, z: 4 },
        hand: 'right',
        approachPositionCm: { x: -55, y: 0, z: 58 },
        approachYawDeg: 180,
        approachPose: 'reach',
        reachCm: 72,
      },
    ],
  },
  {
    propId: 'prop_window_frame',
    name: 'Jendela Kusen',
    category: 'window',
    source: 'parametric',
    shape: 'composite',
    dimensionsCm: { x: 110, y: 100, z: 6 },
    pivot: 'bottom_center',
    colorHex: '#F0ECE4',
    secondaryColorHex: '#B8D8EE',
    material: { roughness: 0.45, metalness: 0.05, textureKind: 'glass', opacity: 0.34 },
    collider: { enabled: false, shape: 'none', layer: 'static' },
  },
  {
    propId: 'prop_road_segment',
    name: 'Jalan Aspal',
    category: 'road',
    source: 'parametric',
    shape: 'box',
    dimensionsCm: { x: 2400, y: 4, z: 600 },
    pivot: 'bottom_center',
    colorHex: '#464A52',
    secondaryColorHex: '#E7D37A',
    material: { roughness: 0.92, metalness: 0.0, textureKind: 'asphalt' },
    collider: { enabled: false, shape: 'none', layer: 'static' },
  },
  {
    propId: 'prop_sidewalk_segment',
    name: 'Trotoar Beton',
    category: 'sidewalk',
    source: 'parametric',
    shape: 'box',
    dimensionsCm: { x: 2400, y: 12, z: 220 },
    pivot: 'bottom_center',
    colorHex: '#B8B5AD',
    material: { roughness: 0.88, metalness: 0.0, textureKind: 'concrete' },
    collider: { enabled: false, shape: 'none', layer: 'static' },
  },
  {
    propId: 'prop_building_block',
    name: 'Bangunan Stylized',
    category: 'building',
    source: 'parametric',
    shape: 'composite',
    dimensionsCm: { x: 520, y: 680, z: 420 },
    pivot: 'bottom_center',
    colorHex: '#D8C7B4',
    secondaryColorHex: '#6F8094',
    material: { roughness: 0.84, metalness: 0.02, textureKind: 'brick' },
    collider: { enabled: true, shape: 'obb', layer: 'static' },
  },
  {
    propId: 'prop_tree_stylized',
    name: 'Pohon Stylized',
    category: 'tree',
    source: 'parametric',
    shape: 'composite',
    dimensionsCm: { x: 190, y: 380, z: 190 },
    pivot: 'bottom_center',
    colorHex: '#5A8A52',
    secondaryColorHex: '#7A5638',
    material: { roughness: 0.86, metalness: 0.0 },
    collider: {
      enabled: true,
      shape: 'obb',
      sizeCm: { x: 46, y: 160, z: 46 },
      offsetCm: { x: 0, y: 0, z: 0 },
      layer: 'static',
    },
  },
  {
    propId: 'prop_street_lamp',
    name: 'Lampu Jalan',
    category: 'lamp',
    source: 'parametric',
    shape: 'composite',
    dimensionsCm: { x: 60, y: 360, z: 60 },
    pivot: 'bottom_center',
    colorHex: '#3A404A',
    secondaryColorHex: '#FFE9B8',
    material: { roughness: 0.45, metalness: 0.45 },
    collider: {
      enabled: true,
      shape: 'aabb',
      sizeCm: { x: 24, y: 320, z: 24 },
      layer: 'static',
    },
  },
  {
    propId: 'prop_fence_segment',
    name: 'Pagar Kayu/Besi',
    category: 'fence',
    source: 'parametric',
    shape: 'composite',
    dimensionsCm: { x: 200, y: 110, z: 12 },
    pivot: 'bottom_center',
    colorHex: '#8E7358',
    material: { roughness: 0.78, metalness: 0.05, textureKind: 'wood' },
    collider: { enabled: true, shape: 'obb', layer: 'static' },
  },
  {
    propId: 'prop_vehicle_compact',
    name: 'Mobil Kompak Stylized',
    category: 'vehicle',
    source: 'parametric',
    shape: 'composite',
    dimensionsCm: { x: 180, y: 145, z: 380 },
    pivot: 'bottom_center',
    colorHex: '#5B82A6',
    secondaryColorHex: '#282E36',
    material: { roughness: 0.36, metalness: 0.28 },
    collider: { enabled: true, shape: 'obb', layer: 'static' },
  },
  {
    propId: 'prop_curtain_panel',
    name: 'Tirai Jendela',
    category: 'curtain',
    source: 'parametric',
    shape: 'composite',
    dimensionsCm: { x: 128, y: 145, z: 8 },
    pivot: 'bottom_center',
    colorHex: '#EFE9DE',
    material: { roughness: 0.9, metalness: 0.0, textureKind: 'fabric' },
    collider: { enabled: false, shape: 'none', layer: 'static' },
  },
  {
    propId: 'prop_cup_ceramic',
    name: 'Cangkir Keramik',
    category: 'cup',
    source: 'parametric',
    shape: 'composite',
    dimensionsCm: { x: 10, y: 11, z: 10 },
    pivot: 'bottom_center',
    colorHex: '#E9DFCF',
    secondaryColorHex: '#D4A84F',
    material: { roughness: 0.32, metalness: 0.04 },
    collider: { enabled: true, shape: 'aabb', layer: 'pickup' },
    interactionAnchors: [
      {
        anchorId: 'handGrip',
        type: 'handGrip',
        localPositionCm: { x: 0, y: 6, z: 0 },
        hand: 'right',
        reachCm: 72,
      },
    ],
  },
  {
    propId: 'prop_book_hardcover',
    name: 'Buku Hardcover',
    category: 'book',
    source: 'parametric',
    shape: 'composite',
    dimensionsCm: { x: 18, y: 4, z: 24 },
    pivot: 'bottom_center',
    colorHex: '#4C6B8A',
    secondaryColorHex: '#F3EEE4',
    material: { roughness: 0.72, metalness: 0.02 },
    collider: { enabled: true, shape: 'aabb', layer: 'pickup' },
    interactionAnchors: [
      {
        anchorId: 'handGrip',
        type: 'handGrip',
        localPositionCm: { x: 0, y: 2, z: 0 },
        hand: 'right',
        reachCm: 72,
      },
    ],
  },
  {
    propId: 'prop_box_storage',
    name: 'Kotak Penyimpanan',
    category: 'box',
    source: 'parametric',
    shape: 'box',
    dimensionsCm: { x: 32, y: 24, z: 28 },
    pivot: 'bottom_center',
    colorHex: '#C29B6C',
    material: { roughness: 0.85, metalness: 0.0 },
    collider: { enabled: true, shape: 'obb', layer: 'pickup' },
    interactionAnchors: [
      {
        anchorId: 'handGrip',
        type: 'handGrip',
        localPositionCm: { x: 0, y: 12, z: 0 },
        hand: 'both',
        reachCm: 72,
      },
    ],
  },
  {
    propId: 'prop_generic_box',
    name: 'Properti Blok Generik',
    category: 'generic',
    source: 'primitive',
    shape: 'box',
    dimensionsCm: { x: 50, y: 50, z: 50 },
    pivot: 'bottom_center',
    colorHex: '#B8B2A6',
    material: { roughness: 0.78, metalness: 0.0 },
    collider: { enabled: true, shape: 'obb', layer: 'furniture' },
  },
];

export const WORLD_PROP_REGISTRY_BY_ID = new Map<string, WorldPropDef>(
  [
    ...WORLD_PROP_REGISTRY.map((p) => [p.propId,p] as const),
    ...[...WORLD_LIBRARY_PROPS,...EXTENSION_VEHICLES,...EXTENSION_INTERIORS,...EXTENSION_STORY,...EXTENSION_ENVIRONMENT]
      .flatMap(p=>p.definition?[[p.propId,p.definition] as const]:[]),
  ]
);

export function createEmptyEpisodeWorldState(): EpisodeWorldState {
  return {
    schemaVersion: 1,
    defaultLocationId: null,
    locations: [],
    propDefinitions: [],
    propInstances: [],
    propCues: [],
    secondaryCues: [],
    assetRefs: [],
  };
}

export function getResolvedPropDef(
  world: EpisodeWorldState | null | undefined,
  propId: string
): WorldPropDef | undefined {
  if (!propId) return undefined;
  const custom = world?.propDefinitions?.find((d) => d.propId === propId);
  if (custom) return custom;
  return WORLD_PROP_REGISTRY_BY_ID.get(propId);
}

// ---------- Validation & Sanitization ----------

export type WorldValidationCode =
  | 'missing_asset'
  | 'invalid_ref'
  | 'invalid_dimension'
  | 'invalid_scale'
  | 'invalid_timing'
  | 'invalid_collider'
  | 'unsafe_asset_path'
  | 'parent_cycle'
  | 'schema_warning';

export interface WorldValidationIssue {
  severity: 'error' | 'warning' | 'info';
  code: WorldValidationCode;
  locationId?: string;
  sceneId?: string;
  shotId?: string;
  instanceId?: string;
  propId?: string;
  cueId?: string;
  message: string;
}

export interface WorldValidationReport {
  ok: boolean;
  locationCount: number;
  propDefinitionCount: number;
  propInstanceCount: number;
  propCueCount: number;
  missingAssetCount: number;
  invalidRefCount: number;
  errorCount: number;
  warningCount: number;
  issues: WorldValidationIssue[];
}

const VALID_WALL_SIDES = new Set<WorldWallSide>(['north', 'south', 'east', 'west']);
const VALID_OPENING_KINDS = new Set(['door', 'window', 'archway']);
const VALID_CUE_OPS = new Set([
  'open',
  'close',
  'press',
  'release',
  'slide',
  'attach',
  'detach',
  'set_state',
  'visibility',
  'mechanical',
  'move',
]);
const MECHANICAL_CONTROLS=new Set(['openRatio','slideRatio','doorRatio','liftRatio','stepRatio','wheelSpinDeg','steeringDeg','rotorDeg']);
function supportsMechanicalControl(def:WorldPropDef|undefined,key:NonNullable<WorldPropCue['mechanicalControl']>):boolean {
  if(key==='openRatio'&&def?.category==='door')return true;
  if(key==='slideRatio'&&def?.category==='nightstand')return true;
  return Boolean(def?.parts?.some(part=>part.motion?.channel===key||
    (key==='doorRatio'&&part.partRole==='cabin_door')||
    (key==='wheelSpinDeg'&&part.partRole==='wheel')||
    (key==='steeringDeg'&&part.partRole==='steering')));
}
const VALID_EASINGS = new Set<CameraEasing>(['linear', 'ease_in', 'ease_out', 'ease_in_out', 'step']);

/** Inspects raw (pre-sanitized) world JSON so invalid dimensions/scales/paths/timings are never silently hidden. */
export function validateRawWorldInput(raw: unknown): WorldValidationIssue[] {
  const issues: WorldValidationIssue[] = [];
  if (!raw || typeof raw !== 'object') return issues;
  const obj = raw as Record<string, unknown>;

  if (obj.cinematicCues !== undefined) {
    if (!Array.isArray(obj.cinematicCues) || obj.cinematicCues.length > 512) {
      issues.push({ severity:'error', code:'invalid_ref', message:'world.cinematicCues harus berupa array dengan paling banyak 512 cue.' });
    } else {
      const seen=new Set<string>();
      for (const rawCue of obj.cinematicCues) {
        const cue=sanitizeCinematicCue(rawCue);
        if (!cue || seen.has(cue.id) || !isFiniteNum(rawCue.startSec) || !isFiniteNum(rawCue.endSec) ||
            rawCue.startSec<0 || rawCue.endSec <= rawCue.startSec || rawCue.endSec>14400 ||
            (rawCue.scaleXYZ!==undefined && !cue.scaleXYZ)) {
          issues.push({severity:'error',code:'invalid_ref',cueId:cue?.id,message:'Cue cinematic tidak valid atau ID duplikat.'});
        }
        if (cue) seen.add(cue.id);
      }
    }
  }

  if (Array.isArray(obj.locations)) {
    obj.locations.forEach((locRaw, idx) => {
      if (!locRaw || typeof locRaw !== 'object') return;
      const loc = locRaw as Record<string, unknown>;
      const locId = typeof loc.locationId === 'string' && loc.locationId.trim() ? loc.locationId.trim() : `loc_${idx}`;
      const size = loc.sizeCm as Record<string, unknown> | number[] | undefined;
      const sx = Array.isArray(size) ? size[0] : size?.x;
      const sy = Array.isArray(size) ? size[1] : size?.y;
      const sz = Array.isArray(size) ? size[2] : size?.z;
      if (!isFinitePositive(sx) || !isFinitePositive(sy) || !isFinitePositive(sz)) {
        issues.push({
          severity: 'error',
          code: 'invalid_dimension',
          locationId: locId,
          message: `Lokasi "${locId}" memiliki ukuran sizeCm tidak valid (harus positif dan finite).`,
        });
      }
      if (Array.isArray(loc.modules)) {
        const ids=new Set<string>();
        if(loc.modules.length>4200)issues.push({severity:'error',code:'invalid_dimension',locationId:locId,
          message:`Lokasi "${locId}" melewati batas 4.200 modul.`});
        for(const [moduleIndex,value] of loc.modules.slice(0,4200).entries()){
          if(!value||typeof value!=='object')continue;
          const module=value as Record<string,unknown>;
          const id=typeof module.id==='string'?module.id.trim():'';
          const bounds=module.sizeCm as Partial<Vec3Cm>|undefined;
          const center=module.centerCm as Partial<Vec3Cm>|undefined;
          if(!bounds||![bounds.x,bounds.y,bounds.z].every(isFinitePositive) ||
            !center||![center.x,center.y,center.z].every(isFiniteNum)){
            issues.push({severity:'error',code:'invalid_dimension',locationId:locId,
              message:`Modul "${id||moduleIndex+1}" harus memiliki posisi finite dan ukuran XYZ positif.`});
          }
          if(!id||ids.has(id))issues.push({severity:'error',code:'invalid_ref',locationId:locId,
            message:`Modul "${id||moduleIndex+1}" memerlukan ID unik dalam ${locId}.`});
          ids.add(id);
        }
      }
      if (loc.wallThicknessCm !== undefined && (!isFiniteNum(loc.wallThicknessCm) || loc.wallThicknessCm < 0)) {
        issues.push({
          severity: 'error',
          code: 'invalid_dimension',
          locationId: locId,
          message: `Lokasi "${locId}" memiliki wallThicknessCm tidak valid.`,
        });
      }
    });
  }

  if (Array.isArray(obj.propDefinitions)) {
    obj.propDefinitions.forEach((defRaw, idx) => {
      if (!defRaw || typeof defRaw !== 'object') return;
      const def = defRaw as Record<string, unknown>;
      const propId = typeof def.propId === 'string' && def.propId.trim() ? def.propId.trim() : `prop_${idx}`;
      const dim = def.dimensionsCm as Record<string, unknown> | number[] | undefined;
      const dx = Array.isArray(dim) ? dim[0] : dim?.x;
      const dy = Array.isArray(dim) ? dim[1] : dim?.y;
      const dz = Array.isArray(dim) ? dim[2] : dim?.z;
      if (!isFinitePositive(dx) || !isFinitePositive(dy) || !isFinitePositive(dz)) {
        issues.push({
          severity: 'error',
          code: 'invalid_dimension',
          propId,
          message: `Definisi properti "${propId}" memiliki dimensionsCm tidak valid (harus positif & finite).`,
        });
      }
      const assetRef = def.assetRef as Record<string, unknown> | undefined;
      if (assetRef && typeof assetRef.url === 'string' && !isSafeWorldAssetUrl(assetRef.url)) {
        issues.push({
          severity: 'error',
          code: 'unsafe_asset_path',
          propId,
          message: `Path aset properti "${propId}" ditolak karena tidak aman ("${assetRef.url}").`,
        });
      }
      const col = def.collider as Record<string, unknown> | undefined;
      if (col && col.sizeCm) {
        const cs = col.sizeCm as Record<string, unknown> | number[];
        const cx = Array.isArray(cs) ? cs[0] : cs.x;
        const cy = Array.isArray(cs) ? cs[1] : cs.y;
        const cz = Array.isArray(cs) ? cs[2] : cs.z;
        if (!isFinitePositive(cx) || !isFinitePositive(cy) || !isFinitePositive(cz)) {
          issues.push({
            severity: 'error',
            code: 'invalid_collider',
            propId,
            message: `Collider properti "${propId}" memiliki ukuran tidak valid (harus positif & finite).`,
          });
        }
      }
    });
  }

  if (Array.isArray(obj.propInstances)) {
    obj.propInstances.forEach((instRaw, idx) => {
      if (!instRaw || typeof instRaw !== 'object') return;
      const inst = instRaw as Record<string, unknown>;
      const instanceId =
        typeof inst.instanceId === 'string' && inst.instanceId.trim() ? inst.instanceId.trim() : `inst_${idx}`;
      if (inst.scale !== undefined) {
        const sc = inst.scale as Record<string, unknown> | number[];
        const sx = Array.isArray(sc) ? sc[0] : sc?.x;
        const sy = Array.isArray(sc) ? sc[1] : sc?.y;
        const sz = Array.isArray(sc) ? sc[2] : sc?.z;
        if (!isFinitePositive(sx) || !isFinitePositive(sy) || !isFinitePositive(sz)) {
          issues.push({
            severity: 'error',
            code: 'invalid_scale',
            instanceId,
            message: `Instance "${instanceId}" memiliki scale tidak valid (harus positif & finite).`,
          });
        }
      }
      if (inst.dimensionsOverrideCm !== undefined) {
        const dm = inst.dimensionsOverrideCm as Record<string, unknown> | number[];
        const dx = Array.isArray(dm) ? dm[0] : dm?.x;
        const dy = Array.isArray(dm) ? dm[1] : dm?.y;
        const dz = Array.isArray(dm) ? dm[2] : dm?.z;
        if (!isFinitePositive(dx) || !isFinitePositive(dy) || !isFinitePositive(dz)) {
          issues.push({
            severity: 'error',
            code: 'invalid_dimension',
            instanceId,
            message: `Instance "${instanceId}" memiliki dimensionsOverrideCm tidak valid.`,
          });
        }
      }
    });
  }

  if (Array.isArray(obj.propCues)) {
    obj.propCues.forEach((cueRaw, idx) => {
      if (!cueRaw || typeof cueRaw !== 'object') return;
      const cue = cueRaw as Record<string, unknown>;
      const cueId = typeof cue.cueId === 'string' && cue.cueId.trim() ? cue.cueId.trim() : `pc_${idx}`;
      if (!isFiniteNum(cue.startSec) || cue.startSec < 0 || !isFiniteNum(cue.endSec) || cue.endSec < cue.startSec) {
        issues.push({
          severity: 'error',
          code: 'invalid_timing',
          cueId,
          message: `Prop cue "${cueId}" memiliki waktu startSec/endSec tidak valid.`,
        });
      }
    });
  }

  if (Array.isArray(obj.assetRefs)) {
    obj.assetRefs.forEach((refRaw, idx) => {
      if (!refRaw || typeof refRaw !== 'object') return;
      const ref = refRaw as Record<string, unknown>;
      if (typeof ref.url === 'string' && !isSafeWorldAssetUrl(ref.url)) {
        issues.push({
          severity: 'error',
          code: 'unsafe_asset_path',
          message: `Asset ref #${idx + 1} memiliki URL tidak aman ("${ref.url}").`,
        });
      }
    });
  }

  return issues;
}

function sanitizePropState(raw: unknown): WorldPropState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const o = raw as Record<string, unknown>;
  const out: WorldPropState = {};
  if (isFiniteNum(o.openRatio)) out.openRatio = clamp01Num(o.openRatio);
  if (isFiniteNum(o.openAngleDeg)) out.openAngleDeg = clampNum(o.openAngleDeg, -180, 180);
  if (isFiniteNum(o.pressedRatio)) out.pressedRatio = clamp01Num(o.pressedRatio);
  if (isFiniteNum(o.slideRatio)) out.slideRatio = clamp01Num(o.slideRatio);
  if (typeof o.active === 'boolean') out.active = o.active;
  if (typeof o.ringing === 'boolean') out.ringing = o.ringing;
  if (typeof o.visible === 'boolean') out.visible = o.visible;
  if (typeof o.ownerActorId === 'string') out.ownerActorId = o.ownerActorId.trim() || null;
  else if (o.ownerActorId === null) out.ownerActorId = null;
  if (o.ownerHand === 'left' || o.ownerHand === 'right' || o.ownerHand === null) out.ownerHand = o.ownerHand;
  if (typeof o.label === 'string') out.label = o.label.slice(0, 120);
  if (o.custom && typeof o.custom === 'object' && !Array.isArray(o.custom)) {
    const custom: Record<string, string | number | boolean | null> = {};
    for (const [k, v] of Object.entries(o.custom as Record<string, unknown>)) {
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' || v === null) {
        custom[k] = v;
      }
    }
    out.custom = custom;
  }
  return out;
}

const moduleKinds = ['box','wedge','rock','cloud','cylinder'] as const;
const moduleRoles = ['foundation','floor','ceiling','wall','door','window','roof','balcony','pillar','facade','terrain','detail'] as const;
const moduleMaterials = ['wood','concrete','glass','metal','plastic','fabric','soil','grass','stone','water','cloud','asphalt','plaster'] as const;
const environmentThemes = ['urban','rural','indoor','mountain','forest','water','sky','underground','underwater','fantasy'] as const;

function allowedValue<T extends string>(value:unknown, options:readonly T[], fallback:T): T {
  return options.find(option=>option===value) ?? fallback;
}

function sanitizeLocationModules(raw: unknown): WorldLocationDef['modules'] {
  if (!Array.isArray(raw)) return undefined;
  const seen=new Set<string>();
  return raw.slice(0,4200).flatMap((entry,index)=>{
    if (!entry || typeof entry!=='object') return [];
    const m=entry as Record<string,unknown>;
    let id=typeof m.id==='string' && m.id.trim() ? m.id.trim() : 'module_'+index;
    while(seen.has(id))id+='_'+index;
    seen.add(id);
    const kind=allowedValue(m.kind,moduleKinds,'box');
    const rotationDeg=m.rotationDeg ? sanitizeVec3(m.rotationDeg,{x:0,y:0,z:0}) : undefined;
    return [{
      id,kind,role:allowedValue(m.role,moduleRoles,'detail'),material:allowedValue(m.material,moduleMaterials,'concrete'),
      centerCm:sanitizeVec3(m.centerCm,{x:0,y:0,z:0}),sizeCm:sanitizePositiveVec3(m.sizeCm,{x:40,y:40,z:40}),
      colorHex:sanitizeHexColor(m.colorHex,'#B4ADA0'),rotationDeg,
      label:typeof m.label==='string'?m.label.trim().slice(0,48)||undefined:undefined,
      solid:m.solid===true && kind==='box' && !rotationDeg?.x && !rotationDeg?.z,
    }];
  });
}

function sanitizeEnvironmentRules(raw: unknown): WorldLocationDef['environment'] {
  if (!raw || typeof raw!=='object') return undefined;
  const r=raw as Record<string,unknown>;
  const fog=Array.isArray(r.fogRangeCm)?r.fogRangeCm:null;
  return {theme:allowedValue(r.theme,environmentThemes,'rural'),
    hoverCm:isFiniteNum(r.hoverCm) ? clampNum(r.hoverCm,0,150) : undefined,
    finiteGround:r.finiteGround===true,hideBaseFloor:r.hideBaseFloor===true,
    fogRangeCm:fog && isFiniteNum(fog[0]) && isFiniteNum(fog[1]) && fog[0]>=0 && fog[1]>fog[0]
      ? [fog[0],fog[1]] : undefined};
}

export function sanitizeEpisodeWorldState(raw: unknown): EpisodeWorldState {
  if (!raw || typeof raw !== 'object') return createEmptyEpisodeWorldState();
  const obj = raw as Record<string, unknown>;

  const locations: WorldLocationDef[] = [];
  if (Array.isArray(obj.locations)) {
    obj.locations.forEach((locRaw, idx) => {
      if (!locRaw || typeof locRaw !== 'object') return;
      const l = locRaw as Record<string, unknown>;
      const locationId =
        typeof l.locationId === 'string' && l.locationId.trim()
          ? l.locationId.trim()
          : `loc_${idx + 1}`;
      const name = typeof l.name === 'string' && l.name.trim() ? l.name.trim() : locationId;
      const kind = l.kind === 'exterior' || l.kind === 'hybrid' ? l.kind : 'interior';
      const originCm = sanitizeVec3(l.originCm, { x: 0, y: 0, z: 0 });
      const sizeCm = sanitizePositiveVec3(l.sizeCm, { x: 420, y: 280, z: 360 });
      const floorLevelCm = isFiniteNum(l.floorLevelCm) ? l.floorLevelCm : originCm.y;
      const wallThicknessCm =
        isFiniteNum(l.wallThicknessCm) && l.wallThicknessCm >= 0
          ? clampNum(l.wallThicknessCm, 0, 100)
          : kind === 'exterior'
          ? 0
          : DEFAULT_WALL_THICKNESS_CM;
      const ceilingHeightCm = isFinitePositive(l.ceilingHeightCm)
        ? l.ceilingHeightCm
        : sizeCm.y || DEFAULT_CEILING_HEIGHT_CM;

      const rawBounds = l.bounds as { minCm?: unknown; maxCm?: unknown } | undefined;
      const bounds = {
        minCm: sanitizeVec3(rawBounds?.minCm, {
          x: originCm.x - wallThicknessCm,
          y: floorLevelCm,
          z: originCm.z - wallThicknessCm,
        }),
        maxCm: sanitizeVec3(rawBounds?.maxCm, {
          x: originCm.x + sizeCm.x + wallThicknessCm,
          y: floorLevelCm + ceilingHeightCm + wallThicknessCm,
          z: originCm.z + sizeCm.z + wallThicknessCm,
        }),
      };

      const openings: WorldOpeningDef[] = Array.isArray(l.openings)
        ? l.openings
            .filter((o): o is Record<string, unknown> => Boolean(o && typeof o === 'object'))
            .map((o, oIdx) => {
              const wall: WorldWallSide = VALID_WALL_SIDES.has(o.wall as WorldWallSide)
                ? (o.wall as WorldWallSide)
                : 'south';
              const r = Array.isArray(o.rangeCm) ? o.rangeCm : [0, 90];
              const a = isFiniteNum(r[0]) ? r[0] : 0;
              const b = isFiniteNum(r[1]) ? r[1] : a + 90;
              return {
                openingId:
                  typeof o.openingId === 'string' && o.openingId.trim()
                    ? o.openingId.trim()
                    : `${locationId}_op_${oIdx + 1}`,
                kind: VALID_OPENING_KINDS.has(o.kind as string)
                  ? (o.kind as WorldOpeningDef['kind'])
                  : 'door',
                wall,
                rangeCm: [Math.min(a, b), Math.max(a, b)],
                sillCm: isFiniteNum(o.sillCm) && o.sillCm >= 0 ? o.sillCm : 0,
                heightCm: isFinitePositive(o.heightCm) ? o.heightCm : 210,
                depthCm: isFinitePositive(o.depthCm) ? o.depthCm : undefined,
                frameColorHex: o.frameColorHex ? sanitizeHexColor(o.frameColorHex, '#EFEAE2') : undefined,
                glassOpacity: isFiniteNum(o.glassOpacity) ? clamp01Num(o.glassOpacity) : undefined,
                linkedPropInstanceId:
                  typeof o.linkedPropInstanceId === 'string' ? o.linkedPropInstanceId.trim() || null : null,
              };
            })
        : [];

      const pal = l.palette && typeof l.palette === 'object' ? (l.palette as Record<string, unknown>) : undefined;
      const assembly=sanitizeLocationAssembly(l.assembly);
      locations.push({
        ...(assembly?{assembly}:{}),
        locationId,
        name,
        kind,
        originCm,
        sizeCm,
        axes: { right: '+X', up: '+Y', forward: '+Z' },
        facingDeg: isFiniteNum(l.facingDeg) ? l.facingDeg : 0,
        bounds,
        floorLevelCm,
        wallThicknessCm,
        hasCeiling: typeof l.hasCeiling === 'boolean' ? l.hasCeiling : kind !== 'exterior',
        ceilingHeightCm,
        palette: pal
          ? {
              floorHex: pal.floorHex ? sanitizeHexColor(pal.floorHex, '#92785F') : undefined,
              wallHex: pal.wallHex ? sanitizeHexColor(pal.wallHex, '#E5DCD0') : undefined,
              ceilingHex: pal.ceilingHex ? sanitizeHexColor(pal.ceilingHex, '#F2EEE8') : undefined,
              trimHex: pal.trimHex ? sanitizeHexColor(pal.trimHex, '#C9BEAE') : undefined,
              skyHex: pal.skyHex ? sanitizeHexColor(pal.skyHex, '#CFE3F6') : undefined,
              groundHex: pal.groundHex ? sanitizeHexColor(pal.groundHex, '#7A8E62') : undefined,
              fogHex: pal.fogHex ? sanitizeHexColor(pal.fogHex, '#D8E6F2') : undefined,
            }
          : undefined,
        openings,
        ...(l.modules ? {modules:sanitizeLocationModules(l.modules)} : {}),
        ...(l.environment ? {environment:sanitizeEnvironmentRules(l.environment)} : {}),
        zones: Array.isArray(l.zones)
          ? l.zones
              .filter((z): z is Record<string, unknown> => Boolean(z && typeof z === 'object'))
              .map((z, zIdx) => ({
                zoneId: typeof z.zoneId === 'string' && z.zoneId.trim() ? z.zoneId.trim() : `zone_${zIdx + 1}`,
                name: typeof z.name === 'string' && z.name.trim() ? z.name.trim() : `Zona ${zIdx + 1}`,
                minCm: sanitizeVec3(z.minCm, originCm),
                maxCm: sanitizeVec3(z.maxCm, {
                  x: originCm.x + sizeCm.x,
                  y: floorLevelCm + ceilingHeightCm,
                  z: originCm.z + sizeCm.z,
                }),
                kind: typeof z.kind === 'string' ? z.kind : undefined,
              }))
          : [],
        walkableAreas: Array.isArray(l.walkableAreas)
          ? l.walkableAreas
              .filter((w): w is Record<string, unknown> => Boolean(w && typeof w === 'object'))
              .map((w, wIdx) => {
                const minX = isFiniteNum(w.minX) ? w.minX : originCm.x;
                const maxX = isFiniteNum(w.maxX) ? w.maxX : originCm.x + sizeCm.x;
                const minZ = isFiniteNum(w.minZ) ? w.minZ : originCm.z;
                const maxZ = isFiniteNum(w.maxZ) ? w.maxZ : originCm.z + sizeCm.z;
                return {
                  id: typeof w.id === 'string' && w.id.trim() ? w.id.trim() : `walk_${wIdx + 1}`,
                  label: typeof w.label === 'string' ? w.label : undefined,
                  minX: Math.min(minX, maxX),
                  maxX: Math.max(minX, maxX),
                  minZ: Math.min(minZ, maxZ),
                  maxZ: Math.max(minZ, maxZ),
                  yCm: isFiniteNum(w.yCm) ? w.yCm : floorLevelCm,
                };
              })
          : [],
        stairs: Array.isArray(l.stairs)
          ? l.stairs
              .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
              .map((s, sIdx) => ({
                stairId: typeof s.stairId === 'string' && s.stairId.trim() ? s.stairId.trim() : `stair_${sIdx + 1}`,
                minX: isFiniteNum(s.minX) ? s.minX : 0,
                maxX: isFiniteNum(s.maxX) ? s.maxX : 100,
                minZ: isFiniteNum(s.minZ) ? s.minZ : 0,
                maxZ: isFiniteNum(s.maxZ) ? s.maxZ : 200,
                startYCm: isFiniteNum(s.startYCm) ? s.startYCm : floorLevelCm,
                endYCm: isFiniteNum(s.endYCm) ? s.endYCm : floorLevelCm + 140,
                direction: VALID_WALL_SIDES.has(s.direction as WorldWallSide)
                  ? (s.direction as WorldWallSide)
                  : 'north',
                stepCount: isFinitePositive(s.stepCount) ? Math.round(clampNum(s.stepCount, 2, 40)) : 8,
                colorHex: s.colorHex ? sanitizeHexColor(s.colorHex, '#C5B8A5') : undefined,
              }))
          : [],
        trafficDensityByScene: l.trafficDensityByScene&&typeof l.trafficDensityByScene==='object'&&!Array.isArray(l.trafficDensityByScene)
          ? Object.fromEntries(Object.entries(l.trafficDensityByScene).slice(0,180)
            .filter((entry):entry is [string,number]=>isFiniteNum(entry[1]))
            .map(([id,count])=>[id,Math.round(clampNum(count,0,100))])) : undefined,
        productionRoutes: Array.isArray(l.productionRoutes) ? l.productionRoutes.slice(0,32)
          .flatMap((r:Record<string,unknown>)=>r && (r.kind==='vehicle'||r.kind==='pedestrian')&&
            typeof r.id==='string'&&typeof r.label==='string'&&Array.isArray(r.pointsCm)&&r.pointsCm.length>=2
            ? [{id:r.id,kind:r.kind,label:r.label,pointsCm:r.pointsCm.slice(0,80).map(p=>sanitizeVec3(p,originCm))}] : []) : undefined,
        cameraAnchors: Array.isArray(l.cameraAnchors)
          ? l.cameraAnchors
              .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === 'object'))
              .map((a, aIdx) => ({
                anchorId: typeof a.anchorId === 'string' && a.anchorId.trim() ? a.anchorId.trim() : `cam_${aIdx + 1}`,
                label: typeof a.label === 'string' ? a.label : undefined,
                positionCm: sanitizeVec3(a.positionCm, { x: originCm.x + sizeCm.x * 0.5, y: 160, z: originCm.z + 40 }),
                targetCm: a.targetCm ? sanitizeVec3(a.targetCm, { x: originCm.x + sizeCm.x * 0.5, y: 100, z: originCm.z + sizeCm.z * 0.5 }) : undefined,
                verticalFovDeg: isFiniteNum(a.verticalFovDeg) ? clampNum(a.verticalFovDeg,18,85) : undefined,
                yawDeg: isFiniteNum(a.yawDeg) ? a.yawDeg : undefined,
              }))
          : [],
        lightAnchors: Array.isArray(l.lightAnchors)
          ? l.lightAnchors
              .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === 'object'))
              .map((a, aIdx) => ({
                anchorId: typeof a.anchorId === 'string' && a.anchorId.trim() ? a.anchorId.trim() : `light_${aIdx + 1}`,
                label: typeof a.label === 'string' ? a.label : undefined,
                positionCm: sanitizeVec3(a.positionCm, { x: originCm.x + sizeCm.x * 0.5, y: floorLevelCm + ceilingHeightCm - 10, z: originCm.z + sizeCm.z * 0.5 }),
                targetCm: a.targetCm ? sanitizeVec3(a.targetCm, { x: originCm.x + sizeCm.x * 0.5, y: floorLevelCm + 80, z: originCm.z + sizeCm.z * 0.5 }) : undefined,
                intensity: isFinitePositive(a.intensity) ? a.intensity : undefined,
                colorHex: a.colorHex ? sanitizeHexColor(a.colorHex, '#FFF7E8') : undefined,
              }))
          : [],
        connectedLocationId: typeof l.connectedLocationId === 'string' ? l.connectedLocationId.trim() || null : null,
        floorTextureKind:
          typeof l.floorTextureKind === 'string' &&
          ['none', 'wood', 'plaster', 'concrete', 'asphalt', 'grass', 'tile'].includes(l.floorTextureKind)
            ? (l.floorTextureKind as WorldLocationDef['floorTextureKind'])
            : kind === 'exterior'
            ? 'grass'
            : 'wood',
        ...(typeof l.defaultLightingProfileId === 'string'
          ? { defaultLightingProfileId: l.defaultLightingProfileId as WorldLocationDef['defaultLightingProfileId'] }
          : {}),
        ...(l.lightingSpec && typeof l.lightingSpec === 'object'
          ? { lightingSpec: { ...(l.lightingSpec as WorldLocationDef['lightingSpec']) } }
          : {}),
      });
    });
  }

  const propDefinitions: WorldPropDef[] = [];
  if (Array.isArray(obj.propDefinitions)) {
    obj.propDefinitions.forEach((defRaw, idx) => {
      if (!defRaw || typeof defRaw !== 'object') return;
      const d = defRaw as Record<string, unknown>;
      const propId = typeof d.propId === 'string' && d.propId.trim() ? d.propId.trim() : `prop_def_${idx + 1}`;
      const source = d.source === 'glb' ? 'glb' : d.source === 'primitive' ? 'primitive' : 'parametric';
      const rawRef = d.assetRef && typeof d.assetRef === 'object' ? (d.assetRef as Record<string, unknown>) : null;
      const rawUrl = typeof rawRef?.url === 'string' ? rawRef.url.trim() : null;
      const safeUrl = rawUrl && isSafeWorldAssetUrl(rawUrl) ? rawUrl : null;
      const matRaw = d.material && typeof d.material === 'object' ? (d.material as Record<string, unknown>) : undefined;
      const colRaw = d.collider && typeof d.collider === 'object' ? (d.collider as Record<string, unknown>) : undefined;
      const pivotRaw = d.pivot;
      const pivot: WorldPropDef['pivot'] =
        pivotRaw === 'center' || pivotRaw === 'hinge' || pivotRaw === 'bottom_center'
          ? pivotRaw
          : pivotRaw && typeof pivotRaw === 'object'
          ? sanitizeVec3(pivotRaw, { x: 0, y: 0, z: 0 })
          : 'bottom_center';

      propDefinitions.push({
        propId,
        name: typeof d.name === 'string' && d.name.trim() ? d.name.trim() : propId,
        category: typeof d.category === 'string' ? (d.category as WorldPropCategory) : 'generic',
        source,
        assetRef: rawRef
          ? {
              assetId: typeof rawRef.assetId === 'string' ? rawRef.assetId.trim() || null : null,
              fileName: typeof rawRef.fileName === 'string' ? rawRef.fileName.trim() || null : null,
              url: safeUrl,
              mediaId: typeof rawRef.mediaId === 'string' ? rawRef.mediaId.trim() || null : null,
              hash: typeof rawRef.hash === 'string' ? rawRef.hash.trim() || null : null,
              version:
                typeof rawRef.version === 'string' || typeof rawRef.version === 'number'
                  ? rawRef.version
                  : null,
            }
          : null,
        storyFunction: typeof d.storyFunction === 'string' ? d.storyFunction : undefined,
        shape:
          d.shape === 'box' ||
          d.shape === 'cylinder' ||
          d.shape === 'sphere' ||
          d.shape === 'cone' ||
          d.shape === 'composite'
            ? d.shape
            : 'composite',
        dimensionsCm: sanitizePositiveVec3(d.dimensionsCm, { x: 50, y: 50, z: 50 }),
        pivot,
        hingeSide:
          d.hingeSide === 'minX' || d.hingeSide === 'maxX' || d.hingeSide === 'minZ' || d.hingeSide === 'maxZ'
            ? d.hingeSide
            : undefined,
        colorHex: d.colorHex ? sanitizeHexColor(d.colorHex, '#C8C2B8') : undefined,
        secondaryColorHex: d.secondaryColorHex ? sanitizeHexColor(d.secondaryColorHex, '#3A4048') : undefined,
        material: matRaw
          ? {
              roughness: isFiniteNum(matRaw.roughness) ? clampNum(matRaw.roughness, 0.2, 1.0) : undefined,
              metalness: isFiniteNum(matRaw.metalness) ? clamp01Num(matRaw.metalness) : undefined,
              opacity: isFiniteNum(matRaw.opacity) ? clamp01Num(matRaw.opacity) : undefined,
              emissiveHex: matRaw.emissiveHex ? sanitizeHexColor(matRaw.emissiveHex, '#000000') : undefined,
              emissiveIntensity: isFiniteNum(matRaw.emissiveIntensity) ? clampNum(matRaw.emissiveIntensity, 0, 5) : undefined,
              textureKind: typeof matRaw.textureKind === 'string' ? (matRaw.textureKind as WorldPropDef['material'] extends { textureKind?: infer T } ? T : never) : undefined,
            }
          : undefined,
        walkableTopCm: isFinitePositive(d.walkableTopCm) ? d.walkableTopCm : undefined,
        variants: Array.isArray(d.variants) ? d.variants.filter((value):value is string=>typeof value==='string').slice(0,12) : undefined,
        parts: Array.isArray(d.parts)
          ? (d.parts as WorldPropDef['parts'])!.filter((p) => p && typeof p === 'object').map((p, pIdx) => ({
              ...p,
              name: typeof p.name === 'string' && p.name.trim() ? p.name.trim() : `part_${pIdx + 1}`,
              positionCm: sanitizeVec3(p.positionCm, { x: 0, y: 0, z: 0 }),
              sizeCm: sanitizePositiveVec3(p.sizeCm, { x: 10, y: 10, z: 10 }),
              rotationDeg: p.rotationDeg ? sanitizeVec3(p.rotationDeg, { x: 0, y: 0, z: 0 }) : undefined,
              colorHex: p.colorHex ? sanitizeHexColor(p.colorHex, '#C8C2B8') : undefined,
            }))
          : undefined,
        collider: colRaw
          ? {
              enabled: colRaw.enabled !== false && colRaw.shape !== 'none',
              shape: colRaw.shape === 'aabb' || colRaw.shape === 'obb' || colRaw.shape === 'none' ? colRaw.shape : 'obb',
              sizeCm: colRaw.sizeCm ? sanitizePositiveVec3(colRaw.sizeCm, { x: 40, y: 40, z: 40 }) : undefined,
              offsetCm: colRaw.offsetCm ? sanitizeVec3(colRaw.offsetCm, { x: 0, y: 0, z: 0 }) : undefined,
              layer:
                colRaw.layer === 'static' ||
                colRaw.layer === 'door' ||
                colRaw.layer === 'furniture' ||
                colRaw.layer === 'pickup' ||
                colRaw.layer === 'trigger'
                  ? colRaw.layer
                  : 'furniture',
              isTrigger: Boolean(colRaw.isTrigger),
            }
          : { enabled: true, shape: 'obb', layer: 'furniture' },
        interactionAnchors: Array.isArray(d.interactionAnchors)
          ? (d.interactionAnchors as WorldInteractionAnchor[])
              .filter((a) => a && typeof a === 'object')
              .map((a, aIdx) => ({
                anchorId: typeof a.anchorId === 'string' && a.anchorId.trim() ? a.anchorId.trim() : `anchor_${aIdx + 1}`,
                type:
                  a.type === 'handGrip' ||
                  a.type === 'seat' ||
                  a.type === 'foot' ||
                  a.type === 'button' ||
                  a.type === 'doorHandle' || a.type === 'entry' || a.type === 'exit' || a.type === 'back' || a.type === 'shoulder' || a.type === 'connection'
                    ? a.type
                    : 'handGrip',
                localPositionCm: sanitizeVec3(a.localPositionCm, { x: 0, y: 10, z: 0 }),
                localRotationDeg: a.localRotationDeg ? sanitizeVec3(a.localRotationDeg, { x: 0, y: 0, z: 0 }) : undefined,
                hand: a.hand === 'left' || a.hand === 'right' || a.hand === 'both' ? a.hand : undefined,
                approachPositionCm: a.approachPositionCm ? sanitizeVec3(a.approachPositionCm, { x: 0, y: 0, z: 0 }) : undefined,
                approachYawDeg: isFiniteNum(a.approachYawDeg) ? a.approachYawDeg : undefined,
                approachPose: typeof a.approachPose === 'string' ? a.approachPose : undefined,
                contactWindow:
                  Array.isArray(a.contactWindow) && isFiniteNum(a.contactWindow[0]) && isFiniteNum(a.contactWindow[1])
                    ? [clamp01Num(a.contactWindow[0]), clamp01Num(a.contactWindow[1])]
                    : undefined,
                clearanceCm: isFinitePositive(a.clearanceCm) ? a.clearanceCm : undefined,
                reachCm: isFinitePositive(a.reachCm) ? a.reachCm : undefined,
              }))
          : undefined,
      });
    });
  }

  const propInstances: WorldPropInstance[] = [];
  if (Array.isArray(obj.propInstances)) {
    obj.propInstances.forEach((instRaw, idx) => {
      if (!instRaw || typeof instRaw !== 'object') return;
      const i = instRaw as Record<string, unknown>;
      const instanceId =
        typeof i.instanceId === 'string' && i.instanceId.trim() ? i.instanceId.trim() : `inst_${idx + 1}`;
      propInstances.push({
        instanceId,
        propId: typeof i.propId === 'string' ? i.propId.trim() : '',
        locationId: typeof i.locationId === 'string' ? i.locationId.trim() : '',
        name: typeof i.name === 'string' && i.name.trim() ? i.name.trim() : undefined,
        positionCm: sanitizeVec3(i.positionCm, { x: 0, y: 0, z: 0 }),
        rotationDeg: i.rotationDeg ? sanitizeVec3(i.rotationDeg, { x: 0, y: 0, z: 0 }) : { x: 0, y: 0, z: 0 },
        scale: i.scale ? sanitizePositiveVec3(i.scale, { x: 1, y: 1, z: 1 }) : { x: 1, y: 1, z: 1 },
        dimensionsOverrideCm: i.dimensionsOverrideCm
          ? sanitizePositiveVec3(i.dimensionsOverrideCm, { x: 50, y: 50, z: 50 })
          : undefined,
        colorOverrideHex: i.colorOverrideHex ? sanitizeHexColor(i.colorOverrideHex, '#C8C2B8') : undefined,
        parentId: typeof i.parentId === 'string' ? i.parentId.trim() || null : null,
        initialState: sanitizePropState(i.initialState),
        visible: typeof i.visible === 'boolean' ? i.visible : true,
        sceneRefs: Array.isArray(i.sceneRefs) ? i.sceneRefs.filter((s): s is string => typeof s === 'string') : undefined,
        shotRefs: Array.isArray(i.shotRefs) ? i.shotRefs.filter((s): s is string => typeof s === 'string') : undefined,
      });
    });
  }

  const propCues: WorldPropCue[] = [];
  if (Array.isArray(obj.propCues)) {
    obj.propCues.forEach((cueRaw, idx) => {
      if (!cueRaw || typeof cueRaw !== 'object') return;
      const c = cueRaw as Record<string, unknown>;
      const startSec = isFiniteNum(c.startSec) ? Math.max(0, c.startSec) : 0;
      const endSec = isFiniteNum(c.endSec) ? Math.max(startSec, c.endSec) : startSec;
      propCues.push({
        cueId: typeof c.cueId === 'string' && c.cueId.trim() ? c.cueId.trim() : `pc_${idx + 1}`,
        targetInstanceId: typeof c.targetInstanceId === 'string' ? c.targetInstanceId.trim() : '',
        shotId: typeof c.shotId === 'string' ? c.shotId.trim() || null : null,
        sceneId: typeof c.sceneId === 'string' ? c.sceneId.trim() || null : null,
        timeBase: c.timeBase === 'shot' ? 'shot' : 'episode',
        startSec,
        endSec,
        contactTimeSec: isFiniteNum(c.contactTimeSec) ? Math.max(0, c.contactTimeSec) : undefined,
        contactFrame: isFiniteNum(c.contactFrame) ? Math.max(0, c.contactFrame) : undefined,
        operation: VALID_CUE_OPS.has(c.operation as string) ? (c.operation as WorldPropCue['operation']) : 'set_state',
        mechanicalControl: MECHANICAL_CONTROLS.has(c.mechanicalControl as string) ? c.mechanicalControl as WorldPropCue['mechanicalControl'] : undefined,
        from: isFiniteNum(c.from) ? c.from : undefined,
        to: isFiniteNum(c.to) ? c.to : undefined,
        easing: VALID_EASINGS.has(c.easing as CameraEasing) ? (c.easing as CameraEasing) : 'ease_in_out',
        actorId: typeof c.actorId === 'string' ? c.actorId.trim() || null : null,
        hand: c.hand === 'left' || c.hand === 'right' ? c.hand : undefined,
        anchorId: typeof c.anchorId === 'string' ? c.anchorId.trim() || null : null,
        contactPositionCm:c.contactPositionCm?sanitizeVec3(c.contactPositionCm,{x:0,y:0,z:0}):undefined,
        targetPositionCm: c.targetPositionCm ? sanitizeVec3(c.targetPositionCm, { x: 0, y: 0, z: 0 }) : undefined,
        targetRotationDeg: c.targetRotationDeg ? sanitizeVec3(c.targetRotationDeg, { x: 0, y: 0, z: 0 }) : undefined,
        openAngleDeg: isFiniteNum(c.openAngleDeg) ? clampNum(c.openAngleDeg, -180, 180) : undefined,
        visibility: typeof c.visibility === 'boolean' ? c.visibility : undefined,
        initialState: sanitizePropState(c.initialState),
        finalState: sanitizePropState(c.finalState),
        ikEnabled: typeof c.ikEnabled === 'boolean' ? c.ikEnabled : undefined,
      });
    });
  }

  const secondaryCues: WorldSecondaryMotionCue[] = [];
  if (Array.isArray(obj.secondaryCues)) {
    obj.secondaryCues.forEach((scRaw, idx) => {
      if (!scRaw || typeof scRaw !== 'object') return;
      const s = scRaw as Record<string, unknown>;
      secondaryCues.push({
        cueId: typeof s.cueId === 'string' && s.cueId.trim() ? s.cueId.trim() : `sec_${idx + 1}`,
        targetInstanceId: typeof s.targetInstanceId === 'string' ? s.targetInstanceId.trim() || null : null,
        locationId: typeof s.locationId === 'string' ? s.locationId.trim() || null : null,
        kind:
          s.kind === 'curtain' ||
          s.kind === 'foliage' ||
          s.kind === 'cloud' ||
          s.kind === 'traffic' ||
          s.kind === 'lamp' ||
          s.kind === 'sway'
            ? s.kind
            : 'sway',
        directionCm: s.directionCm ? sanitizeVec3(s.directionCm, { x: 1, y: 0, z: 0 }) : { x: 1, y: 0, z: 0 },
        speed: isFiniteNum(s.speed) ? clampNum(s.speed, 0, 20) : 1.0,
        phase: isFiniteNum(s.phase) ? s.phase : 0,
        amplitudeCm: isFiniteNum(s.amplitudeCm) ? clampNum(Math.abs(s.amplitudeCm), 0, 5000) : 6,
        loop: s.loop !== false,
        enabled: s.enabled !== false,
      });
    });
  }

  const assetRefs: WorldAssetRef[] = [];
  if (Array.isArray(obj.assetRefs)) {
    obj.assetRefs.forEach((arRaw, idx) => {
      if (!arRaw || typeof arRaw !== 'object') return;
      const a = arRaw as Record<string, unknown>;
      const rawUrl = typeof a.url === 'string' ? a.url.trim() : null;
      const urlIsSafe = isSafeWorldAssetUrl(rawUrl);
      assetRefs.push({
        assetId: typeof a.assetId === 'string' && a.assetId.trim() ? a.assetId.trim() : `wa_${idx + 1}`,
        fileName: typeof a.fileName === 'string' && a.fileName.trim() ? a.fileName.trim() : `world_asset_${idx + 1}.glb`,
        url: urlIsSafe ? rawUrl : null,
        mediaId: typeof a.mediaId === 'string' ? a.mediaId.trim() || null : null,
        hash: typeof a.hash === 'string' ? a.hash.trim() || null : null,
        version: typeof a.version === 'string' || typeof a.version === 'number' ? a.version : null,
        status: !urlIsSafe
          ? 'missing'
          : a.status === 'ready' || a.status === 'missing' || a.status === 'conflict'
          ? a.status
          : 'missing',
        reason: !urlIsSafe
          ? `unsafe_asset_path: ${rawUrl}`
          : typeof a.reason === 'string'
          ? a.reason
          : null,
        sceneRefs: Array.isArray(a.sceneRefs) ? a.sceneRefs.filter((s): s is string => typeof s === 'string') : undefined,
        shotRefs: Array.isArray(a.shotRefs) ? a.shotRefs.filter((s): s is string => typeof s === 'string') : undefined,
      });
    });
  }

  return {
    schemaVersion: 1,
    defaultLocationId:
      typeof obj.defaultLocationId === 'string' ? obj.defaultLocationId.trim() || null : locations[0]?.locationId ?? null,
    locations,
    propDefinitions,
    propInstances,
    propCues,
    secondaryCues,
    assetRefs,
    ...(Array.isArray(obj.cinematicCues) ? {cinematicCues:[...new Map(obj.cinematicCues.slice(0,512)
      .flatMap(rawCue=>{const cue=sanitizeCinematicCue(rawCue);return cue?[[cue.id,cue] as const]:[];})).values()]} : {}),
    ...(Array.isArray(obj.fantasyCues) ? {fantasyCues:[...new Map(obj.fantasyCues.slice(0,128)
      .flatMap(rawCue=>{ const cue=sanitizeFantasyCue(rawCue); return cue?[[cue.id,cue] as const]:[]; })).values()]} : {}),
  };
}

export function buildWorldAssetManifestEntries(world: EpisodeWorldState | null | undefined): WorldAssetRef[] {
  if (!world) return [];
  const byKey = new Map<string, WorldAssetRef>();
  for (const ref of world.assetRefs ?? []) {
    byKey.set(ref.assetId, { ...ref });
  }
  for (const def of world.propDefinitions ?? []) {
    if (def.source !== 'glb') continue;
    const ar = def.assetRef;
    const assetId = ar?.assetId || `prop_glb_${def.propId}`;
    const existing = byKey.get(assetId);
    const hasBinarySource = Boolean(ar?.mediaId || (ar?.url && isSafeWorldAssetUrl(ar.url)));
    if (!existing) {
      byKey.set(assetId, {
        assetId,
        fileName: ar?.fileName || `${def.propId}.glb`,
        url: ar?.url && isSafeWorldAssetUrl(ar.url) ? ar.url : null,
        mediaId: ar?.mediaId ?? null,
        hash: ar?.hash ?? null,
        version: ar?.version ?? null,
        status: hasBinarySource ? 'ready' : 'missing',
        reason: hasBinarySource ? null : `GLB "${def.name}" belum memiliki sumber file atau mediaId.`,
      });
    }
  }
  return Array.from(byKey.values());
}

export function validateCinematicReferences(world:EpisodeWorldState,actorIds?:Set<string>,shotIds?:Set<string>):WorldValidationIssue[] {
  const issues:WorldValidationIssue[]=[];
  if(!world.cinematicCues?.length)return issues;
  const locById=new Map(world.locations.map(loc=>[loc.locationId,loc]));
  const instById=new Map(world.propInstances.map(prop=>[prop.instanceId,prop]));
  const definitions=new Map(world.propDefinitions.map(def=>[def.propId,def]));
  const resolveDef=(propId:string)=>definitions.get(propId)??WORLD_PROP_REGISTRY_BY_ID.get(propId);
  for (const cue of world.cinematicCues ?? []) {
    const prop=cue.target.kind==='prop'?instById.get(cue.target.id):undefined;
    const locationId=cue.locationId??prop?.locationId;
    const routeValid=world.locations.some(loc=>(!locationId||loc.locationId===locationId)
      &&loc.productionRoutes?.some(route=>route.id===cue.routeId&&route.pointsCm.length>=2));
    const support=cue.propInstanceId?instById.get(cue.propInstanceId):undefined;
    const supportedAnchors=support?resolveDef(support.propId)?.interactionAnchors??[]:[];
    const propDef=prop?resolveDef(prop.propId):undefined;
    const hasRoute=cue.pointsCm?.some((point,i,points)=>i>0&&
      Math.hypot(point.x-points[i-1].x,point.y-points[i-1].y,point.z-points[i-1].z)>.01);
    const anchorValid=(id:string|undefined)=>!id||supportedAnchors.some(a=>a.anchorId===id);
    const validTarget=cue.target.kind==='prop'?Boolean(prop&&(!cue.locationId||prop.locationId===cue.locationId)):
      !actorIds||actorIds.has(cue.target.id);
    if (!validTarget || (locationId&&!locById.has(locationId)) ||
      (cue.shotId&&shotIds&&!shotIds.has(cue.shotId)) ||
      (cue.kind==='ride'&&(cue.target.kind!=='actor'||!support||(locationId&&support.locationId!==locationId)||!anchorValid(cue.anchorId)||!anchorValid(cue.exitAnchorId))) ||
      (cue.kind==='travel'&&(cue.target.kind!=='prop'||(!hasRoute&&!routeValid))) ||
      (['fold','modular_shape','animate_object'].includes(cue.kind)&&
        (cue.target.kind!=='prop'||(cue.channel?!supportsMechanicalControl(propDef,cue.channel):
          cue.kind!=='animate_object'||!cue.offsetCm)))) {
      issues.push({severity:'error',code:'invalid_ref',cueId:cue.id,locationId,shotId:cue.shotId,
        message:`Cue cinematic "${cue.id}" memiliki target, jalur, mekanisme atau anchor yang tidak valid.`});
    }
  }
  return issues;
}

export function validateEpisodeWorld(
  world: EpisodeWorldState | null | undefined,
  context?: {
    scenes?: StoryboardSceneSkeleton[];
    cast?: EpisodeCastMember[];
    availableMediaIds?: Set<string>;
    missingAssetKeys?: Set<string>;
    extraRawIssues?: WorldValidationIssue[];
  }
): WorldValidationReport {
  const issues: WorldValidationIssue[] = [...(context?.extraRawIssues ?? [])];
  if (!world) {
    return {
      ok: issues.filter((i) => i.severity === 'error').length === 0,
      locationCount: 0,
      propDefinitionCount: 0,
      propInstanceCount: 0,
      propCueCount: 0,
      missingAssetCount: 0,
      invalidRefCount: 0,
      errorCount: issues.filter((i) => i.severity === 'error').length,
      warningCount: issues.filter((i) => i.severity === 'warning').length,
      issues,
    };
  }

  const locById = new Map(world.locations.map((l) => [l.locationId, l]));
  const defById = new Map<string, WorldPropDef>();
  for (const r of WORLD_PROP_REGISTRY_BY_ID.values()) defById.set(r.propId, r);
  for (const d of world.propDefinitions) defById.set(d.propId, d);
  const instById = new Map(world.propInstances.map((i) => [i.instanceId, i]));

  const castIds = new Set<string>();
  const actorIds = new Set<string>();
  for (const c of context?.cast ?? []) {
    castIds.add(c.castId);
    actorIds.add(c.castId);
  }
  for (const sc of context?.scenes ?? []) {
    for (const sh of sc.shots ?? []) {
      for (const pl of sh.castPlacements ?? []) {
        if (pl.actorId) actorIds.add(pl.actorId);
        if (pl.castId) actorIds.add(pl.castId);
      }
      for (const cid of sh.castRefs ?? []) actorIds.add(cid);
    }
  }

  const shotIds=new Set((context?.scenes??[]).flatMap(sc=>sc.shots.map(sh=>sh.id)));
  issues.push(...validateCinematicReferences(world,context?.cast?actorIds:undefined,context?.scenes?shotIds:undefined));
  for(const cue of world.fantasyCues??[]){
    const invalidLocation=!locById.has(cue.locationId);
    const invalidShot=Boolean(cue.shotId&&context?.scenes&&!shotIds.has(cue.shotId));
    const attachment=cue.attachment;
    const invalidAttachment=attachment && (attachment.kind==='prop' ?
      instById.get(attachment.id)?.locationId!==cue.locationId :
      Boolean(context?.cast&&!actorIds.has(attachment.id)));
    if(invalidLocation||invalidShot||invalidAttachment){
      issues.push({severity:'warning',code:'invalid_ref',cueId:cue.id,locationId:cue.locationId,shotId:cue.shotId,
        message:`Cue "${cue.presetId}" merujuk ${invalidLocation?'lokasi':invalidShot?'shot':'attachment'} yang tidak tersedia.`});
    }
  }

  // Validate scenes referencing locations
  for (const sc of context?.scenes ?? []) {
    const refId = sc.locationId || sc.world3DRef;
    if (refId && world.locations.length > 0 && !locById.has(refId)) {
      issues.push({
        severity: 'error',
        code: 'invalid_ref',
        sceneId: sc.id,
        locationId: refId,
        message: `Adegan "${sc.title}" merujuk locationId "${refId}" yang tidak ditemukan.`,
      });
    }
  }

  // Validate locations
  for (const loc of world.locations) {
    if (!isFinitePositive(loc.sizeCm.x) || !isFinitePositive(loc.sizeCm.y) || !isFinitePositive(loc.sizeCm.z)) {
      issues.push({
        severity: 'error',
        code: 'invalid_dimension',
        locationId: loc.locationId,
        message: `Lokasi "${loc.name}" memiliki ukuran tidak valid.`,
      });
    }
    for (const op of loc.openings ?? []) {
      const span = op.wall === 'north' || op.wall === 'south' ? loc.sizeCm.x : loc.sizeCm.z;
      if (op.rangeCm[1] <= op.rangeCm[0] || op.rangeCm[0] < -0.5 || op.rangeCm[1] > span + 0.5) {
        issues.push({
          severity: 'warning',
          code: 'invalid_dimension',
          locationId: loc.locationId,
          message: `Bukaan "${op.openingId}" pada dinding ${op.wall} keluar dari rentang 0..${span} cm.`,
        });
      }
      if (op.linkedPropInstanceId && !instById.has(op.linkedPropInstanceId)) {
        issues.push({
          severity: 'warning',
          code: 'invalid_ref',
          locationId: loc.locationId,
          instanceId: op.linkedPropInstanceId,
          message: `Bukaan "${op.openingId}" merujuk instance "${op.linkedPropInstanceId}" yang tidak ada.`,
        });
      }
    }
  }

  // Validate assetRefs and GLB prop definitions
  const assetRefById = new Map((world.assetRefs ?? []).map((a) => [a.assetId, a]));
  for (const ref of world.assetRefs ?? []) {
    const key = ref.mediaId || ref.url || ref.assetId;
    if (ref.url && !isSafeWorldAssetUrl(ref.url)) {
      issues.push({
        severity: 'error',
        code: 'unsafe_asset_path',
        message: `URL aset dunia "${ref.fileName}" tidak aman.`,
      });
    } else if (ref.status === 'missing' || context?.missingAssetKeys?.has(key)) {
      issues.push({
        severity: 'error',
        code: 'missing_asset',
        message: `Aset dunia hilang (missing_asset): ${ref.fileName}${ref.reason ? ` — ${ref.reason}` : ''}`,
      });
    } else if (ref.mediaId && context?.availableMediaIds && !context.availableMediaIds.has(ref.mediaId)) {
      issues.push({
        severity: 'error',
        code: 'missing_asset',
        message: `Biner GLB "${ref.fileName}" (${ref.mediaId}) tidak tersedia di penyimpanan.`,
      });
    }
  }

  for (const def of world.propDefinitions) {
    if (def.source === 'glb') {
      const ar = def.assetRef;
      const linked = ar?.assetId ? assetRefById.get(ar.assetId) : undefined;
      const mediaId = ar?.mediaId || linked?.mediaId || null;
      const url = ar?.url || linked?.url || null;
      const key = mediaId || url || ar?.assetId || def.propId;
      if (url && !isSafeWorldAssetUrl(url)) {
        issues.push({
          severity: 'error',
          code: 'unsafe_asset_path',
          propId: def.propId,
          message: `URL GLB properti "${def.name}" tidak aman.`,
        });
      } else if ((!mediaId && !url) || linked?.status === 'missing' || context?.missingAssetKeys?.has(key)) {
        if (!linked) {
          issues.push({
            severity: 'error',
            code: 'missing_asset',
            propId: def.propId,
            message: `Properti GLB "${def.name}" tidak memiliki file valid (missing_asset).`,
          });
        }
      } else if (mediaId && context?.availableMediaIds && !context.availableMediaIds.has(mediaId)) {
        if (!linked) {
          issues.push({
            severity: 'error',
            code: 'missing_asset',
            propId: def.propId,
            message: `Biner GLB properti "${def.name}" (${mediaId}) hilang.`,
          });
        }
      }
    }
  }

  // Validate prop instances & parent cycles
  for (const inst of world.propInstances) {
    if (!locById.has(inst.locationId)) {
      issues.push({
        severity: 'error',
        code: 'invalid_ref',
        instanceId: inst.instanceId,
        locationId: inst.locationId,
        message: `Properti "${inst.name || inst.instanceId}" merujuk locationId "${inst.locationId}" yang tidak ada.`,
      });
    }
    if (!defById.has(inst.propId)) {
      issues.push({
        severity: 'error',
        code: 'invalid_ref',
        instanceId: inst.instanceId,
        propId: inst.propId,
        message: `Instance "${inst.instanceId}" merujuk propId "${inst.propId}" yang tidak terdaftar.`,
      });
    }
    if (inst.parentId) {
      if (!instById.has(inst.parentId)) {
        issues.push({
          severity: 'error',
          code: 'invalid_ref',
          instanceId: inst.instanceId,
          message: `Instance "${inst.instanceId}" merujuk parentId "${inst.parentId}" yang tidak ada.`,
        });
      } else {
        const seen = new Set<string>([inst.instanceId]);
        let cur: string | null | undefined = inst.parentId;
        while (cur) {
          if (seen.has(cur)) {
            issues.push({
              severity: 'error',
              code: 'parent_cycle',
              instanceId: inst.instanceId,
              message: `Siklus parentId terdeteksi pada instance "${inst.instanceId}".`,
            });
            break;
          }
          seen.add(cur);
          cur = instById.get(cur)?.parentId;
        }
      }
    }
  }

  // Validate prop cues
  for (const cue of world.propCues) {
    if (!instById.has(cue.targetInstanceId)) {
      issues.push({
        severity: 'error',
        code: 'invalid_ref',
        cueId: cue.cueId,
        instanceId: cue.targetInstanceId,
        message: `Prop cue "${cue.cueId}" merujuk targetInstanceId "${cue.targetInstanceId}" yang tidak ada.`,
      });
    }
    if (cue.actorId && context?.cast && actorIds.size > 0 && !actorIds.has(cue.actorId) && !castIds.has(cue.actorId)) {
      issues.push({
        severity: 'warning',
        code: 'invalid_ref',
        cueId: cue.cueId,
        message: `Prop cue "${cue.cueId}" merujuk aktor "${cue.actorId}" yang belum ada di cast/shot.`,
      });
    }
    if (cue.endSec < cue.startSec || cue.startSec < 0) {
      issues.push({
        severity: 'error',
        code: 'invalid_timing',
        cueId: cue.cueId,
        message: `Prop cue "${cue.cueId}" memiliki timing tidak valid.`,
      });
    }
  }

  // Validate shot motionCue/placement prop references
  for (const sc of context?.scenes ?? []) {
    for (const sh of sc.shots ?? []) {
      for (const pl of sh.castPlacements ?? []) {
        if (pl.targetPropInstanceId && !instById.has(pl.targetPropInstanceId)) {
          issues.push({
            severity: 'error',
            code: 'invalid_ref',
            shotId: sh.id,
            instanceId: pl.targetPropInstanceId,
            message: `Shot "${sh.title}" placement merujuk targetPropInstanceId "${pl.targetPropInstanceId}" yang tidak ada.`,
          });
        }
      }
      for (const mc of sh.motionCues ?? []) {
        const pid = mc.targetRef?.propInstanceId;
        if (pid && !instById.has(pid)) {
          issues.push({
            severity: 'error',
            code: 'invalid_ref',
            shotId: sh.id,
            cueId: mc.cueId,
            instanceId: pid,
            message: `Motion cue "${mc.cueId}" merujuk propInstanceId "${pid}" yang tidak ada.`,
          });
        }
      }
    }
  }

  const missingAssetCount = issues.filter((i) => i.code === 'missing_asset').length;
  const invalidRefCount = issues.filter((i) => i.code === 'invalid_ref').length;
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;

  return {
    ok: errorCount === 0,
    locationCount: world.locations.length,
    propDefinitionCount: world.propDefinitions.length,
    propInstanceCount: world.propInstances.length,
    propCueCount: world.propCues.length,
    missingAssetCount,
    invalidRefCount,
    errorCount,
    warningCount,
    issues,
  };
}

export function resolveSceneLocation(
  world: EpisodeWorldState | null | undefined,
  locationIdOrRef?: string | null
): WorldLocationDef | null {
  if (!world || world.locations.length === 0) return null;
  if (locationIdOrRef) {
    const exact = world.locations.find((l) => l.locationId === locationIdOrRef);
    if (exact) return exact;
  }
  if (world.defaultLocationId) {
    const def = world.locations.find((l) => l.locationId === world.defaultLocationId);
    if (def) return def;
  }
  return world.locations[0] ?? null;
}

// ---------- Identifier Remapping (Duplicate Episode Isolation) ----------

function makeRemappedId(prefix: string, idx: number, suffix: string): string {
  return `${prefix}_${suffix}_${idx + 1}`;
}

export function remapEpisodeWorldIdentifiers(
  world: EpisodeWorldState | undefined,
  sceneIdMap: Map<string, string>,
  shotIdMap: Map<string, string>,
  mediaIdMap: Map<string, string>,
  uniqueSuffix: string
): {
  world: EpisodeWorldState | undefined;
  instanceIdMap: Map<string, string>;
  cueIdMap: Map<string, string>;
} {
  const instanceIdMap = new Map<string, string>();
  const cueIdMap = new Map<string, string>();
  if (!world) return { world: undefined, instanceIdMap, cueIdMap };

  const cloned = sanitizeEpisodeWorldState(JSON.parse(JSON.stringify(world)));

  cloned.propInstances.forEach((inst, idx) => {
    // Generated IDs are location-scoped and stable so a cloned location can regenerate its own blocks.
    const generated=inst.instanceId.startsWith(inst.locationId+'__auto_cell_');
    instanceIdMap.set(inst.instanceId, generated?inst.instanceId:makeRemappedId('pi', idx, uniqueSuffix));
  });
  cloned.propCues.forEach((cue, idx) => {
    cueIdMap.set(cue.cueId, makeRemappedId('pc', idx, uniqueSuffix));
  });

  if (cloned.cinematicCues) cloned.cinematicCues=cloned.cinematicCues.map((cue,index)=>({
    ...cue,id:makeRemappedId('cinema',index,uniqueSuffix),
    shotId:cue.shotId?shotIdMap.get(cue.shotId)??cue.shotId:undefined,
    propInstanceId:cue.propInstanceId?instanceIdMap.get(cue.propInstanceId)??cue.propInstanceId:undefined,
    target:cue.target.kind==='prop'?{kind:'prop',id:instanceIdMap.get(cue.target.id)??cue.target.id}:cue.target,
  }));

  if (cloned.fantasyCues) cloned.fantasyCues = cloned.fantasyCues.map((cue,index)=>({
    ...cue, id:makeRemappedId('fx',index,uniqueSuffix),
    shotId:cue.shotId ? shotIdMap.get(cue.shotId) ?? cue.shotId : undefined,
    attachment:cue.attachment?.kind==='prop'
      ? {...cue.attachment,id:instanceIdMap.get(cue.attachment.id) ?? cue.attachment.id} : cue.attachment,
  }));

  // Remap mediaIds on assetRefs & propDefinitions
  cloned.assetRefs = (cloned.assetRefs ?? []).map((ar, idx) => ({
    ...ar,
    assetId: makeRemappedId('wa', idx, uniqueSuffix),
    mediaId: ar.mediaId ? mediaIdMap.get(ar.mediaId) ?? ar.mediaId : null,
    sceneRefs: ar.sceneRefs?.map((id) => sceneIdMap.get(id) ?? id),
    shotRefs: ar.shotRefs?.map((id) => shotIdMap.get(id) ?? id),
  }));

  const assetIdMap = new Map<string, string>();
  (world.assetRefs ?? []).forEach((ar, idx) => {
    if (cloned.assetRefs?.[idx]) assetIdMap.set(ar.assetId, cloned.assetRefs[idx].assetId);
  });

  cloned.propDefinitions = cloned.propDefinitions.map((def) => ({
    ...def,
    assetRef: def.assetRef
      ? {
          ...def.assetRef,
          assetId: def.assetRef.assetId ? assetIdMap.get(def.assetRef.assetId) ?? def.assetRef.assetId : null,
          mediaId: def.assetRef.mediaId ? mediaIdMap.get(def.assetRef.mediaId) ?? def.assetRef.mediaId : null,
        }
      : null,
  }));

  // Remap linkedPropInstanceId in location openings
  cloned.locations = cloned.locations.map((loc) => ({
    ...loc,
    assembly:loc.assembly?{...loc.assembly,lockedIds:loc.assembly.lockedIds.map(id=>instanceIdMap.get(id)??id)}:undefined,
    trafficDensityByScene: loc.trafficDensityByScene ? Object.fromEntries(Object.entries(loc.trafficDensityByScene)
      .map(([sceneId,count])=>[sceneIdMap.get(sceneId)??sceneId,count])) : undefined,
    openings: (loc.openings ?? []).map((op) => ({
      ...op,
      linkedPropInstanceId: op.linkedPropInstanceId
        ? instanceIdMap.get(op.linkedPropInstanceId) ?? op.linkedPropInstanceId
        : null,
    })),
  }));

  // Remap propInstances
  cloned.propInstances = cloned.propInstances.map((inst) => ({
    ...inst,
    instanceId: instanceIdMap.get(inst.instanceId) ?? inst.instanceId,
    parentId: inst.parentId ? instanceIdMap.get(inst.parentId) ?? inst.parentId : null,
    sceneRefs: inst.sceneRefs?.map((id) => sceneIdMap.get(id) ?? id),
    shotRefs: inst.shotRefs?.map((id) => shotIdMap.get(id) ?? id),
  }));

  // Remap propCues
  cloned.propCues = cloned.propCues.map((cue) => ({
    ...cue,
    cueId: cueIdMap.get(cue.cueId) ?? cue.cueId,
    targetInstanceId: instanceIdMap.get(cue.targetInstanceId) ?? cue.targetInstanceId,
    shotId: cue.shotId ? shotIdMap.get(cue.shotId) ?? cue.shotId : null,
    sceneId: cue.sceneId ? sceneIdMap.get(cue.sceneId) ?? cue.sceneId : null,
  }));

  // Remap secondaryCues
  cloned.secondaryCues = (cloned.secondaryCues ?? []).map((sc, idx) => ({
    ...sc,
    cueId: makeRemappedId('sec', idx, uniqueSuffix),
    targetInstanceId: sc.targetInstanceId ? instanceIdMap.get(sc.targetInstanceId) ?? sc.targetInstanceId : null,
  }));

  return { world: cloned, instanceIdMap, cueIdMap };
}

// ---------- Wall Piercing Geometry (Interior/Hybrid) ----------

export interface WallSegmentCm {
  id: string;
  wall: WorldWallSide;
  role: 'solid' | 'pier' | 'sill' | 'lintel';
  minCm: Vec3Cm;
  maxCm: Vec3Cm;
  centerCm: Vec3Cm;
  sizeCm: Vec3Cm;
}

/**
 * Slices each wall of an interior/hybrid room around real door/window/archway openings.
 * Walls always expand OUTWARD from the exact interior footprint [origin .. origin + size]
 * so interior dimensions remain exact. North/south walls extend across the corners to avoid seams.
 */
export function buildLocationWallSegments(loc: WorldLocationDef): WallSegmentCm[] {
  if (loc.kind === 'exterior' || loc.wallThicknessCm <= 0) return [];
  const t = loc.wallThicknessCm;
  const ox = loc.originCm.x;
  const oz = loc.originCm.z;
  const y0 = loc.floorLevelCm;
  const W = loc.sizeCm.x;
  const H = loc.ceilingHeightCm ?? loc.sizeCm.y;
  const D = loc.sizeCm.z;
  const openings = loc.openings ?? [];
  const out: WallSegmentCm[] = [];

  const sides: WorldWallSide[] = ['south', 'north', 'west', 'east'];
  for (const wall of sides) {
    const isAlongX = wall === 'south' || wall === 'north';
    const span = isAlongX ? W : D;
    const cornerExt = isAlongX ? t : 0;
    const wallOpenings = openings
      .filter((o) => o.wall === wall && o.rangeCm[1] > o.rangeCm[0])
      .map((o) => ({
        ...o,
        u0: clampNum(o.rangeCm[0], 0, span),
        u1: clampNum(o.rangeCm[1], 0, span),
        v0: clampNum(o.sillCm, 0, H),
        v1: clampNum(o.sillCm + o.heightCm, 0, H),
      }))
      .filter((o) => o.u1 - o.u0 > 0.5 && o.v1 - o.v0 > 0.5)
      .sort((a, b) => a.u0 - b.u0);

    const pushBox = (
      idx: number,
      role: WallSegmentCm['role'],
      u0: number,
      u1: number,
      v0: number,
      v1: number
    ) => {
      if (u1 - u0 < 0.25 || v1 - v0 < 0.25) return;
      let minX: number;
      let maxX: number;
      let minZ: number;
      let maxZ: number;
      if (wall === 'south') {
        minX = ox + u0;
        maxX = ox + u1;
        minZ = oz - t;
        maxZ = oz;
      } else if (wall === 'north') {
        minX = ox + u0;
        maxX = ox + u1;
        minZ = oz + D;
        maxZ = oz + D + t;
      } else if (wall === 'west') {
        minX = ox - t;
        maxX = ox;
        minZ = oz + u0;
        maxZ = oz + u1;
      } else {
        minX = ox + W;
        maxX = ox + W + t;
        minZ = oz + u0;
        maxZ = oz + u1;
      }
      const minY = y0 + v0;
      const maxY = y0 + v1;
      out.push({
        id: `${loc.locationId}_wall_${wall}_${role}_${idx}`,
        wall,
        role,
        minCm: { x: minX, y: minY, z: minZ },
        maxCm: { x: maxX, y: maxY, z: maxZ },
        centerCm: { x: (minX + maxX) * 0.5, y: (minY + maxY) * 0.5, z: (minZ + maxZ) * 0.5 },
        sizeCm: { x: maxX - minX, y: maxY - minY, z: maxZ - minZ },
      });
    };

    if (wallOpenings.length === 0) {
      pushBox(0, 'solid', -cornerExt, span + cornerExt, 0, H);
      continue;
    }

    let cursor = -cornerExt;
    let segIdx = 0;
    for (const op of wallOpenings) {
      if (op.u0 > cursor + 0.25) {
        pushBox(segIdx++, 'pier', cursor, op.u0, 0, H);
      }
      if (op.v0 > 0.25) {
        pushBox(segIdx++, 'sill', op.u0, op.u1, 0, op.v0);
      }
      if (op.v1 < H - 0.25) {
        pushBox(segIdx++, 'lintel', op.u0, op.u1, op.v1, H);
      }
      cursor = Math.max(cursor, op.u1);
    }
    if (cursor < span + cornerExt - 0.25) {
      pushBox(segIdx++, 'pier', cursor, span + cornerExt, 0, H);
    }
  }

  return out;
}

export function sampleWalkableHeightCm(
  loc: WorldLocationDef | null,
  xCm: number,
  zCm: number,
  referenceYCm?: number
): number {
  if (!loc) return 0;
  let bestY = loc.floorLevelCm;
  const layered=loc.modules?.length && referenceYCm!==undefined;
  for (const st of loc.stairs ?? []) {
    const minX = Math.min(st.minX, st.maxX);
    const maxX = Math.max(st.minX, st.maxX);
    const minZ = Math.min(st.minZ, st.maxZ);
    const maxZ = Math.max(st.minZ, st.maxZ);
    if (xCm >= minX && xCm <= maxX && zCm >= minZ && zCm <= maxZ) {
      let u = 0;
      if (st.direction === 'north') u = (zCm - minZ) / Math.max(1, maxZ - minZ);
      else if (st.direction === 'south') u = (maxZ - zCm) / Math.max(1, maxZ - minZ);
      else if (st.direction === 'east') u = (xCm - minX) / Math.max(1, maxX - minX);
      else u = (maxX - xCm) / Math.max(1, maxX - minX);
      const y = lerpNum(st.startYCm, st.endYCm, clamp01Num(u));
      if (y > bestY && (!layered || y <= referenceYCm! + 55)) bestY = y;
    }
  }
  for (const wa of loc.walkableAreas ?? []) {
    if (xCm >= wa.minX && xCm <= wa.maxX && zCm >= wa.minZ && zCm <= wa.maxZ) {
      if (wa.yCm > bestY && (!layered || wa.yCm <= referenceYCm! + 55)) bestY = wa.yCm;
    }
  }
  return bestY;
}

export function supportsWorldFootprint(collider:WorldColliderBox,x:number,z:number,radiusCm=0):boolean{
  if(!collider.walkableSupport)return false;
  const local=rotateXZ(x-collider.centerCm.x,z-collider.centerCm.z,-collider.yawRad);
  return Math.abs(local.x)+radiusCm<=collider.halfExtentsCm.x&&Math.abs(local.z)+radiusCm<=collider.halfExtentsCm.z;
}

export function sampleEvaluatedGroundCm(
  loc:WorldLocationDef|null, colliders:WorldColliderBox[], x:number,z:number,referenceY:number,
):number{
  let ground=sampleWalkableHeightCm(loc,x,z,referenceY);
  for(const support of colliders){
    if(!support.walkableSupport||support.maxYCm>referenceY+55||support.maxYCm<=ground)continue;
    if(supportsWorldFootprint(support,x,z))ground=support.maxYCm;
  }
  return ground;
}

// ---------- Shared Door Hinge & OBB Geometry ----------

export function getDoorHingeLocalOffset(
  dims: Vec3Cm,
  pivot: WorldPropDef['pivot'],
  hingeSide: WorldPropDef['hingeSide']
): Vec3Cm {
  if (pivot === 'hinge') return { x: 0, y: 0, z: 0 };
  if (hingeSide === 'maxX') return { x: dims.x * 0.5, y: 0, z: 0 };
  if (hingeSide === 'minX') return { x: -dims.x * 0.5, y: 0, z: 0 };
  if (hingeSide === 'maxZ') return { x: 0, y: 0, z: dims.z * 0.5 };
  if (hingeSide === 'minZ') return { x: 0, y: 0, z: -dims.z * 0.5 };
  return { x: -dims.x * 0.5, y: 0, z: 0 };
}

/**
 * Signed Three.js right-handed Y rotation (radians) so positive openAngleDeg
 * swings a hinged door leaf cleanly inward along +Z (for north/south doors) or +X.
 */
export function getDoorHingeSignedYawRad(
  hingeSide: WorldPropDef['hingeSide'],
  openAngleDeg: number
): number {
  const rad = (openAngleDeg * Math.PI) / 180;
  // rotY(+theta): x' = x*cos + z*sin, z' = -x*sin + z*cos.
  // Leaf along [-W, 0] (maxX hinge) -> positive theta pushes leaf to +Z.
  // Leaf along [0, +W] (minX hinge) -> negative theta pushes leaf to +Z.
  if (hingeSide === 'minX' || hingeSide === 'maxZ') return -rad;
  return rad;
}

export function getDoorLeafCenterFromHinge(
  dims: Vec3Cm,
  hingeSide: WorldPropDef['hingeSide']
): Vec3Cm {
  if (hingeSide === 'maxX') return { x: -dims.x * 0.5, y: dims.y * 0.5, z: 0 };
  if (hingeSide === 'minX') return { x: dims.x * 0.5, y: dims.y * 0.5, z: 0 };
  if (hingeSide === 'maxZ') return { x: 0, y: dims.y * 0.5, z: -dims.z * 0.5 };
  return { x: 0, y: dims.y * 0.5, z: dims.z * 0.5 };
}

export interface WorldColliderBox {
  id: string;
  sourceKind: 'wall' | 'prop' | 'floor' | 'ceiling';
  instanceId?: string;
  layer: 'static' | 'door' | 'furniture' | 'pickup' | 'trigger';
  centerCm: Vec3Cm;
  halfExtentsCm: Vec3Cm;
  yawRad: number;
  minYCm: number;
  maxYCm: number;
  /** True when collider should block actors/cameras (false for carried pickups or triggers) */
  solid: boolean;
  walkableSupport?: boolean;
}

export function rotateXZ(x: number, z: number, yawRad: number): { x: number; z: number } {
  const c = Math.cos(yawRad);
  const s = Math.sin(yawRad);
  return {
    x: x * c + z * s,
    z: -x * s + z * c,
  };
}

/**
 * Exact 2D circle vs oriented box push-out vector in the XZ plane (cm).
 * Returns null if separated.
 */
export function resolveCircleVsObb2D(
  cx: number,
  cz: number,
  radius: number,
  box: Pick<WorldColliderBox, 'centerCm' | 'halfExtentsCm' | 'yawRad'>
): { pushX: number; pushZ: number; penetration: number } | null {
  const dx = cx - box.centerCm.x;
  const dz = cz - box.centerCm.z;
  const c = Math.cos(-box.yawRad);
  const s = Math.sin(-box.yawRad);
  const lx = dx * c + dz * s;
  const lz = -dx * s + dz * c;

  const hx = box.halfExtentsCm.x;
  const hz = box.halfExtentsCm.z;
  const qx = clampNum(lx, -hx, hx);
  const qz = clampNum(lz, -hz, hz);

  let vx = lx - qx;
  let vz = lz - qz;
  const distSq = vx * vx + vz * vz;

  if (distSq >= radius * radius) return null;

  let localPushX = 0;
  let localPushZ = 0;
  let penetration = 0;

  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    penetration = radius - dist;
    localPushX = (vx / dist) * penetration;
    localPushZ = (vz / dist) * penetration;
  } else {
    // Circle center is inside OBB — push out along shallowest axis
    const overlapX = hx - Math.abs(lx) + radius;
    const overlapZ = hz - Math.abs(lz) + radius;
    if (overlapX <= overlapZ) {
      penetration = overlapX;
      localPushX = lx >= 0 ? overlapX : -overlapX;
    } else {
      penetration = overlapZ;
      localPushZ = lz >= 0 ? overlapZ : -overlapZ;
    }
  }

  const cw = Math.cos(box.yawRad);
  const sw = Math.sin(box.yawRad);
  return {
    pushX: localPushX * cw + localPushZ * sw,
    pushZ: -localPushX * sw + localPushZ * cw,
    penetration,
  };
}

/**
 * Exact 3D segment [p0, p1] vs Y-rotated OBB intersection (slab method).
 * Returns smallest t in [0, 1] and outward normal, or null.
 */
export function intersectSegmentObb3D(
  p0: Vec3Cm,
  p1: Vec3Cm,
  box: Pick<WorldColliderBox, 'centerCm' | 'halfExtentsCm' | 'yawRad'>,
  inflateCm = 0
): { t: number; normalCm: Vec3Cm } | null {
  const c = Math.cos(-box.yawRad);
  const s = Math.sin(-box.yawRad);

  const d0x = p0.x - box.centerCm.x;
  const d0z = p0.z - box.centerCm.z;
  const oX = d0x * c + d0z * s;
  const oY = p0.y - box.centerCm.y;
  const oZ = -d0x * s + d0z * c;

  const d1x = p1.x - box.centerCm.x;
  const d1z = p1.z - box.centerCm.z;
  const eX = d1x * c + d1z * s;
  const eY = p1.y - box.centerCm.y;
  const eZ = -d1x * s + d1z * c;

  const rX = eX - oX;
  const rY = eY - oY;
  const rZ = eZ - oZ;

  const hx = box.halfExtentsCm.x + inflateCm;
  const hy = box.halfExtentsCm.y + inflateCm;
  const hz = box.halfExtentsCm.z + inflateCm;

  let tMin = 0;
  let tMax = 1;
  let hitAxis = 0;
  let hitSign = 1;

  const slabs: Array<[number, number, number, number]> = [
    [oX, rX, hx, 0],
    [oY, rY, hy, 1],
    [oZ, rZ, hz, 2],
  ];

  for (const [o, r, h, axis] of slabs) {
    if (Math.abs(r) < 1e-8) {
      if (o < -h || o > h) return null;
    } else {
      const inv = 1 / r;
      let t1 = (-h - o) * inv;
      let t2 = (h - o) * inv;
      let sign = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        sign = 1;
      }
      if (t1 > tMin) {
        tMin = t1;
        hitAxis = axis;
        hitSign = sign;
      }
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return null;
    }
  }

  const lnX = hitAxis === 0 ? hitSign : 0;
  const lnY = hitAxis === 1 ? hitSign : 0;
  const lnZ = hitAxis === 2 ? hitSign : 0;
  const cw = Math.cos(box.yawRad);
  const sw = Math.sin(box.yawRad);

  return {
    t: clamp01Num(tMin),
    normalCm: {
      x: lnX * cw + lnZ * sw,
      y: lnY,
      z: -lnX * sw + lnZ * cw,
    },
  };
}

// ---------- Deterministic World State Evaluation ----------

export interface ShotTimeSpanRef {
  shotId: string;
  startSec: number;
  endSec: number;
}

export interface ActivePropCueInteraction {
  cueId: string;
  targetInstanceId: string;
  operation: WorldPropCue['operation'];
  actorId: string;
  hand: 'left' | 'right';
  anchorId: string | null;
  absStartSec: number;
  absEndSec: number;
  contactSec: number;
  progress01: number;
  ikWeight: number;
  ikEnabled: boolean;
  contactPositionCm?:Vec3Cm;
}

export interface EvaluatedPropInstance {
  instanceId: string;
  propId: string;
  name: string;
  locationId: string;
  def: WorldPropDef | null;
  category: WorldPropCategory;
  source: WorldPropDef['source'];
  isMissingDef: boolean;
  isMissingAsset: boolean;
  missingReason: string | null;
  dimensionsCm: Vec3Cm;
  cinematicScale?: Vec3Cm;
  scale: Vec3Cm;
  positionCm: Vec3Cm;
  rotationDeg: Vec3Cm;
  colorHex: string;
  visible: boolean;
  state: WorldPropState;
  secondaryOffsetCm: Vec3Cm;
  secondaryRotDeg: Vec3Cm;
  /** World-space bounds of the prop (approximate AABB after Y rotation) */
  worldMinCm: Vec3Cm;
  worldMaxCm: Vec3Cm;
  /** World-space interaction anchors */
  anchorsWorld: Record<
    string,
    {
      anchor: WorldInteractionAnchor;
      positionCm: Vec3Cm;
      approachPositionCm: Vec3Cm | null;
      approachYawDeg: number | null;
    }
  >;
  collider: WorldColliderBox | null;
}

export interface EvaluatedWorldState {
  cinematicShadows?: Array<{id:string;positionCm:Vec3Cm;yawDeg:number;widthCm:number;heightCm:number}>;
  creatureActors?: CreatureStageActor[];
  fantasyFrames?: FantasyFrame[];
  timeSec: number;
  location: WorldLocationDef | null;
  wallSegments: WallSegmentCm[];
  props: EvaluatedPropInstance[];
  propsById: Record<string, EvaluatedPropInstance>;
  colliders: WorldColliderBox[];
  activeInteractions: ActivePropCueInteraction[];
  missingAssets: Array<{ instanceId: string; propId: string; name: string; reason: string }>;
}

function resolvePropCueAbsTimes(
  cue: WorldPropCue,
  shotSpanById: Map<string, ShotTimeSpanRef>
): { startSec: number; endSec: number; contactSec: number } {
  const shot = cue.shotId ? shotSpanById.get(cue.shotId) : undefined;
  const offset = shot && cue.timeBase === 'shot' ? shot.startSec : 0;
  const startSec = offset + Math.max(0, cue.startSec);
  const endSec = offset + Math.max(cue.startSec, cue.endSec);
  let contactSec: number;
  if (isFiniteNum(cue.contactTimeSec)) {
    contactSec = offset + cue.contactTimeSec;
  } else if (isFiniteNum(cue.contactFrame)) {
    contactSec = offset + cue.contactFrame / WORLD_FPS;
  } else if (cue.operation === 'press') {
    contactSec = startSec + (endSec - startSec) * 0.6;
  } else if (cue.operation === 'attach' || cue.operation === 'detach') {
    contactSec = startSec + (endSec - startSec) * 0.5;
  } else {
    contactSec = startSec;
  }
  return { startSec, endSec, contactSec };
}

function transformLocalPropPoint(
  local: Vec3Cm,
  originCm: Vec3Cm,
  yawRad: number,
  scale: Vec3Cm,
  isDoorLeaf: boolean,
  hingeLocalOffset: Vec3Cm,
  hingeYawRad: number
): Vec3Cm {
  let lx = local.x * scale.x;
  const ly = local.y * scale.y;
  let lz = local.z * scale.z;
  if (isDoorLeaf) {
    const rx = lx - hingeLocalOffset.x;
    const rz = lz - hingeLocalOffset.z;
    const rot = rotateXZ(rx, rz, hingeYawRad);
    lx = hingeLocalOffset.x + rot.x;
    lz = hingeLocalOffset.z + rot.z;
  }
  const worldRot = rotateXZ(lx, lz, yawRad);
  return {
    x: originCm.x + worldRot.x,
    y: originCm.y + ly,
    z: originCm.z + worldRot.z,
  };
}

function computeSupportSurfaceY(
  xCm: number,
  zCm: number,
  referenceYCm: number,
  loc: WorldLocationDef | null,
  staticSupportBoxes: Array<{ instanceId: string; centerCm: Vec3Cm; halfExtentsCm: Vec3Cm; yawRad: number; topYCm: number }>,
  ignoreInstanceId: string
): number {
  let bestY = sampleWalkableHeightCm(loc, xCm, zCm, referenceYCm);
  for (const box of staticSupportBoxes) {
    if (box.instanceId === ignoreInstanceId) continue;
    const c = Math.cos(-box.yawRad);
    const s = Math.sin(-box.yawRad);
    const dx = xCm - box.centerCm.x;
    const dz = zCm - box.centerCm.z;
    const lx = dx * c + dz * s;
    const lz = -dx * s + dz * c;
    if (Math.abs(lx) <= box.halfExtentsCm.x + 1 && Math.abs(lz) <= box.halfExtentsCm.z + 1) {
      if (box.topYCm <= referenceYCm + 18 && box.topYCm > bestY) {
        bestY = box.topYCm;
      }
    }
  }
  return bestY;
}

const modularColliderCache=new WeakMap<WorldLocationDef,WorldColliderBox[]>();
function getModularColliders(location:WorldLocationDef):WorldColliderBox[]{
  if(!location.modules?.length)return [];
  const stored=modularColliderCache.get(location);
  if(stored)return stored;
  const colliders:WorldColliderBox[]=[];
  for(const module of location.modules){
    if(!module.solid||module.kind!=='box')continue;
    const {x,y,z}=module.sizeCm;
    colliders.push({
      id:module.id,sourceKind:module.role==='floor'||module.role==='balcony'?'floor':'wall',layer:'static',centerCm:module.centerCm,
      halfExtentsCm:{x:x/2,y:y/2,z:z/2},yawRad:(module.rotationDeg?.y??0)*Math.PI/180,
      minYCm:module.centerCm.y-y/2,maxYCm:module.centerCm.y+y/2,solid:true,
    });
  }
  modularColliderCache.set(location,colliders);
  return colliders;
}

export function evaluateWorldState(
  world: EpisodeWorldState | null | undefined,
  locationIdOrRef: string | null | undefined,
  rawTimeSec: number,
  shotSpans: ShotTimeSpanRef[] = [],
  options?: {
    missingAssetKeys?: Set<string>;
    sceneId?: string;
  }
): EvaluatedWorldState {
  const timeSec = isFiniteNum(rawTimeSec) ? Math.max(0, rawTimeSec) : 0;
  const location = resolveSceneLocation(world, locationIdOrRef);
  if (!world || !location) {
    return {
      timeSec,
      location: null,
      wallSegments: [],
      props: [],
      propsById: {},
      colliders: [],
      activeInteractions: [],
      missingAssets: [],
    };
  }

  const wallSegments = buildLocationWallSegments(location);
  const shotSpanById = new Map(shotSpans.map((s) => [s.shotId, s]));
  const cinematic=scheduleCinematic(world.cinematicCues,shotSpans,location.locationId);
  const cinematicShadows: NonNullable<EvaluatedWorldState['cinematicShadows']>=[];
  const routes=new Map(location.productionRoutes?.map(route=>[route.id,route.pointsCm]));
  const locInstances = world.propInstances.filter((i) => i.locationId === location.locationId);
  const instById = new Map(locInstances.map((i) => [i.instanceId, i]));
  const trafficCount=options?.sceneId ? location.trafficDensityByScene?.[options.sceneId] : undefined;
  const hiddenTraffic=typeof trafficCount==='number' ? new Set(locInstances
    .filter(i=>i.initialState?.custom?.layoutTraffic===true).slice(trafficCount).map(i=>i.instanceId)) : undefined;

  // Topological sort so parentId always evaluates before child
  const orderedInstances: WorldPropInstance[] = [];
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const visit = (inst: WorldPropInstance) => {
    if (visited.has(inst.instanceId) || visiting.has(inst.instanceId)) return;
    visiting.add(inst.instanceId);
    if (inst.parentId && instById.has(inst.parentId)) {
      visit(instById.get(inst.parentId)!);
    }
    visiting.delete(inst.instanceId);
    visited.add(inst.instanceId);
    orderedInstances.push(inst);
  };
  for (const inst of locInstances) visit(inst);

  // Build baseline prop state & sort all cues deterministically
  const assetRefById = new Map((world.assetRefs ?? []).map((a) => [a.assetId, a]));
  const sortedCues = (world.propCues ?? [])
    .map((cue, order) => ({
      cue,
      order,
      times: resolvePropCueAbsTimes(cue, shotSpanById),
    }))
    .sort((a, b) => a.times.startSec - b.times.startSec || a.order - b.order);

  const cuesByInstance = new Map<string, typeof sortedCues>();
  for (const item of sortedCues) {
    const arr = cuesByInstance.get(item.cue.targetInstanceId) ?? [];
    arr.push(item);
    cuesByInstance.set(item.cue.targetInstanceId, arr);
  }

  // First pass: static support surfaces (for detach landing height clamping)
  const staticSupports: Array<{
    instanceId: string;
    centerCm: Vec3Cm;
    halfExtentsCm: Vec3Cm;
    yawRad: number;
    topYCm: number;
  }> = [];
  for (const inst of orderedInstances) {
    const def = getResolvedPropDef(world, inst.propId);
    if (!def||inst.visible===false||hiddenTraffic?.has(inst.instanceId)) continue;
    const cat = def.category ?? 'generic';
    if (cat === 'door' || cat === 'window' || cat === 'cup' || cat === 'book' || cat === 'alarm_clock') continue;
    const dims = inst.dimensionsOverrideCm ?? def.dimensionsCm;
    const sc = inst.scale ?? { x: 1, y: 1, z: 1 };
    const w = dims.x * sc.x;
    const h = dims.y*sc.y*(def.walkableTopCm===undefined?1:def.walkableTopCm/def.dimensionsCm.y);
    const d = dims.z * sc.z;
    staticSupports.push({
      instanceId: inst.instanceId,
      centerCm: { x: inst.positionCm.x, y: inst.positionCm.y + h * 0.5, z: inst.positionCm.z },
      halfExtentsCm: { x: w * 0.5, y: h * 0.5, z: d * 0.5 },
      yawRad: ((inst.rotationDeg?.y ?? 0) * Math.PI) / 180,
      topYCm: inst.positionCm.y + h,
    });
  }

  const props: EvaluatedPropInstance[] = [];
  const propsById: Record<string, EvaluatedPropInstance> = {};
  const colliders: WorldColliderBox[] = [];
  const activeInteractions: ActivePropCueInteraction[] = [];
  const missingAssets: EvaluatedWorldState['missingAssets'] = [];

  // Add pierced wall segment colliders
  for (const seg of wallSegments) {
    colliders.push({
      id: seg.id,
      sourceKind: 'wall',
      layer: 'static',
      centerCm: seg.centerCm,
      halfExtentsCm: { x: seg.sizeCm.x * 0.5, y: seg.sizeCm.y * 0.5, z: seg.sizeCm.z * 0.5 },
      yawRad: 0,
      minYCm: seg.minCm.y,
      maxYCm: seg.maxCm.y,
      solid: true,
    });
  }

  colliders.push(...getModularColliders(location));

  for (const inst of orderedInstances) {
    const def = getResolvedPropDef(world, inst.propId) ?? null;
    const isMissingDef = !def;
    const category: WorldPropCategory = def?.category ?? 'generic';
    const source: WorldPropDef['source'] = def?.source ?? 'primitive';
    const dims = inst.dimensionsOverrideCm ?? def?.dimensionsCm ?? { x: 40, y: 40, z: 40 };
    const cinematicCues=cinematic('prop',inst.instanceId);
    const skyTime=sampleCinematicClock(cinematicCues,timeSec);
    const effects=cinematicCues.length ? sampleCinematicEffects(cinematicCues,skyTime) : undefined;
    const baseScale=inst.scale ?? {x:1,y:1,z:1};
    const dynamicScale=effects?.scaleXYZ;
    const scale=dynamicScale?{x:baseScale.x*dynamicScale.x,y:baseScale.y*dynamicScale.y,z:baseScale.z*dynamicScale.z}:baseScale;
    const colorHex = inst.colorOverrideHex ?? def?.colorHex ?? '#C8C2B8';
    const pivot = def?.pivot ?? (category === 'door' ? 'hinge' : 'bottom_center');
    const hingeSide = def?.hingeSide ?? 'maxX';

    // Check missing GLB asset explicitly (never silently swap)
    let isMissingAsset = false;
    let missingReason: string | null = null;
    if (isMissingDef) {
      isMissingAsset = true;
      missingReason = `propId "${inst.propId}" tidak terdaftar`;
    } else if (def.source === 'glb') {
      const ar = def.assetRef;
      const linked = ar?.assetId ? assetRefById.get(ar.assetId) : undefined;
      const mediaId = ar?.mediaId || linked?.mediaId || null;
      const url = ar?.url || linked?.url || null;
      const key = mediaId || url || ar?.assetId || def.propId;
      if (url && !isSafeWorldAssetUrl(url)) {
        isMissingAsset = true;
        missingReason = `unsafe_asset_path: ${url}`;
      } else if (!mediaId && !url) {
        isMissingAsset = true;
        missingReason = `GLB "${def.name}" belum terhubung ke file/mediaId`;
      } else if (linked?.status === 'missing') {
        isMissingAsset = true;
        missingReason = linked.reason || `Aset GLB "${linked.fileName}" hilang`;
      } else if (options?.missingAssetKeys?.has(key)) {
        isMissingAsset = true;
        missingReason = `Gagal memuat GLB "${ar?.fileName || def.propId}"`;
      }
    }

    if (isMissingAsset) {
      missingAssets.push({
        instanceId: inst.instanceId,
        propId: inst.propId,
        name: inst.name || def?.name || inst.instanceId,
        reason: missingReason || 'missing_asset',
      });
    }

    // Start from deterministic baseline state
    const state: WorldPropState = {
      openRatio: inst.initialState?.openRatio ?? 0,
      openAngleDeg:
        inst.initialState?.openAngleDeg ??
        (inst.initialState?.openRatio ? inst.initialState.openRatio * 90 : 0),
      pressedRatio: inst.initialState?.pressedRatio ?? 0,
      slideRatio: inst.initialState?.slideRatio ?? 0,
      active: inst.initialState?.active,
      ringing: inst.initialState?.ringing,
      visible: inst.initialState?.visible ?? inst.visible ?? true,
      ownerActorId: inst.initialState?.ownerActorId ?? null,
      ownerHand: inst.initialState?.ownerHand ?? null,
      label: inst.initialState?.label,
      custom: inst.initialState?.custom ? { ...inst.initialState.custom } : undefined,
    };

    let localPos: Vec3Cm = { ...inst.positionCm };
    let localRot: Vec3Cm = {
      x: inst.rotationDeg?.x ?? 0,
      y: inst.rotationDeg?.y ?? 0,
      z: inst.rotationDeg?.z ?? 0,
    };
    let visible = state.visible !== false && inst.visible !== false;

    const instCues = cuesByInstance.get(inst.instanceId) ?? [];
    for (const { cue, times } of instCues) {
      const { startSec, endSec, contactSec } = times;
      const dur = Math.max(0.0001, endSec - startSec);
      const isBefore = skyTime < startSec - 1e-5;
      const isAfter = skyTime >= endSec - 1e-5;
      const rawU = isBefore ? 0 : isAfter ? 1 : (skyTime - startSec) / dur;
      const u = applyWorldEasing(rawU, cue.easing ?? 'ease_in_out');

      // Record active actor IK interaction window
      if (
        cue.actorId &&
        cue.ikEnabled !== false &&
        (cue.operation === 'press' ||
          cue.operation === 'open' ||
          cue.operation === 'close' ||
          cue.operation === 'attach' ||
          cue.operation === 'detach' ||
          cue.operation === 'slide')
      ) {
        const preReach = 0.28;
        const postRelease = cue.operation === 'press' ? 0.22 : 0.2;
        if (skyTime >= startSec - 0.05 && skyTime <= endSec + postRelease) {
          let ikWeight = 0;
          if (cue.operation === 'press') {
            if (skyTime <= contactSec) {
              const ramp = Math.max(0.12, contactSec - startSec);
              ikWeight = applyWorldEasing((skyTime - startSec) / ramp, 'ease_out');
            } else {
              const holdEnd = Math.min(endSec, contactSec + 0.16);
              if (skyTime <= holdEnd) ikWeight = 1;
              else {
                const relDur = Math.max(0.12, endSec + postRelease - holdEnd);
                ikWeight = 1 - applyWorldEasing((skyTime - holdEnd) / relDur, 'ease_in');
              }
            }
          } else {
            const rampIn = Math.min(preReach, Math.max(0.08, dur * 0.35));
            const rampOut = Math.min(postRelease, Math.max(0.08, dur * 0.35));
            if (skyTime < startSec + rampIn) {
              ikWeight = applyWorldEasing((skyTime - startSec) / rampIn, 'ease_out');
            } else if (skyTime > endSec - rampOut) {
              ikWeight = 1 - applyWorldEasing((skyTime - (endSec - rampOut)) / (rampOut + postRelease), 'ease_in');
            } else {
              ikWeight = 1;
            }
          }
          if (ikWeight > 0.01) {
            const defaultAnchor =
              cue.anchorId ??
              def?.interactionAnchors?.[0]?.anchorId ??
              (cue.operation === 'press'
                ? 'button'
                : cue.operation === 'open' || cue.operation === 'close'
                ? 'doorHandle'
                : 'handGrip');
            activeInteractions.push({
              cueId: cue.cueId,
              targetInstanceId: inst.instanceId,
              operation: cue.operation,
              actorId: cue.actorId,
              hand: cue.hand ?? 'right',
              anchorId: defaultAnchor,
              absStartSec: startSec,
              absEndSec: endSec,
              contactSec,
              progress01: rawU,
              ikWeight: clamp01Num(ikWeight),
              ikEnabled: true,
              contactPositionCm:cue.contactPositionCm,
            });
          }
        }
      }

      if (isBefore) continue;

      if (cue.initialState && rawU <= 0.001) {
        Object.assign(state, cue.initialState);
      }

      switch (cue.operation) {
        case 'open': {
          const fromR = cue.from ?? state.openRatio ?? 0;
          const toR = cue.to ?? 1;
          const targetAngle = cue.openAngleDeg ?? 90;
          const ratio = lerpNum(fromR, toR, u);
          state.openRatio = clamp01Num(ratio);
          state.openAngleDeg = ratio * targetAngle;
          break;
        }
        case 'close': {
          const fromR = cue.from ?? state.openRatio ?? 1;
          const toR = cue.to ?? 0;
          const targetAngle = cue.openAngleDeg ?? (state.openAngleDeg || 90);
          const ratio = lerpNum(fromR, toR, u);
          state.openRatio = clamp01Num(ratio);
          state.openAngleDeg = ratio * targetAngle;
          break;
        }
        case 'press': {
          // Button ONLY depresses AT contactSec, never prematurely before hand arrives
          const fromP = cue.from ?? state.pressedRatio ?? 0;
          const toP = cue.to ?? 1;
          if (skyTime < contactSec - 0.005) {
            state.pressedRatio = fromP;
          } else {
            const pressDur = Math.max(0.06, Math.min(0.14, endSec - contactSec || 0.08));
            const pu = applyWorldEasing((skyTime - contactSec) / pressDur, 'ease_out');
            state.pressedRatio = lerpNum(fromP, toP, pu);
            if (cue.finalState) {
              if (typeof cue.finalState.active === 'boolean') state.active = cue.finalState.active;
              if (typeof cue.finalState.ringing === 'boolean') state.ringing = cue.finalState.ringing;
              if (typeof cue.finalState.label === 'string') state.label = cue.finalState.label;
              if (cue.finalState.custom) state.custom = { ...(state.custom ?? {}), ...cue.finalState.custom };
            } else {
              // Default alarm toggle off at contact
              if (category === 'alarm_clock') {
                state.ringing = false;
                state.active = false;
                state.label = 'OFF';
              }
            }
          }
          break;
        }
        case 'release': {
          const fromP = cue.from ?? state.pressedRatio ?? 1;
          const toP = cue.to ?? 0;
          state.pressedRatio = lerpNum(fromP, toP, u);
          break;
        }
        case 'slide': {
          const fromS = cue.from ?? state.slideRatio ?? 0;
          const toS = cue.to ?? 1;
          state.slideRatio = lerpNum(fromS, toS, u);
          break;
        }
        case 'mechanical': {
          const key=cue.mechanicalControl;
          if(key&&supportsMechanicalControl(def??undefined,key)){
            const from=cue.from??state.custom?.[key];
            const start=typeof from==='number'?from:0;
            const amount=lerpNum(start,cue.to??1,u);
            state.custom={...state.custom,[key]:key.endsWith('Ratio')?clamp01Num(amount):amount};
            if(key==='openRatio'&&category==='door'){
              state.openRatio=clamp01Num(amount);
              state.openAngleDeg=state.openRatio*90;
            }
            if(key==='slideRatio'&&category==='nightstand')state.slideRatio=clamp01Num(amount);
          }
          break;
        }
        case 'attach': {
          if (skyTime >= contactSec - 0.005) {
            state.ownerActorId = cue.actorId ?? state.ownerActorId ?? null;
            state.ownerHand = cue.hand ?? 'right';
            if(def?.propId.startsWith('p25bx_'))state.custom={...state.custom,carryAnchorId:cue.anchorId??null};
          }
          break;
        }
        case 'detach': {
          if (skyTime >= contactSec - 0.005) {
            state.ownerActorId = null;
            state.ownerHand = null;
            if(state.custom?.carryAnchorId)state.custom={...state.custom,carryAnchorId:null};
            if (cue.targetPositionCm) {
              const supportY = computeSupportSurfaceY(
                cue.targetPositionCm.x,
                cue.targetPositionCm.z,
                cue.targetPositionCm.y,
                location,
                staticSupports,
                inst.instanceId
              );
              localPos = {
                x: cue.targetPositionCm.x,
                y: Math.max(supportY, cue.targetPositionCm.y),
                z: cue.targetPositionCm.z,
              };
            } else {
              const supportY = computeSupportSurfaceY(
                localPos.x,
                localPos.z,
                localPos.y + 40,
                location,
                staticSupports,
                inst.instanceId
              );
              localPos = { ...localPos, y: supportY };
            }
            if (cue.targetRotationDeg) {
              localRot = { ...cue.targetRotationDeg };
            }
          }
          break;
        }
        case 'move': {
          if (cue.targetPositionCm) {
            localPos = {
              x: lerpNum(localPos.x, cue.targetPositionCm.x, u),
              y: lerpNum(localPos.y, cue.targetPositionCm.y, u),
              z: lerpNum(localPos.z, cue.targetPositionCm.z, u),
            };
          }
          if (cue.targetRotationDeg) {
            localRot = {
              x: lerpNum(localRot.x, cue.targetRotationDeg.x, u),
              y: lerpNum(localRot.y, cue.targetRotationDeg.y, u),
              z: lerpNum(localRot.z, cue.targetRotationDeg.z, u),
            };
          }
          break;
        }
        case 'visibility': {
          if (skyTime >= contactSec - 0.005) {
            const v = cue.visibility ?? true;
            state.visible = v;
            visible = v;
          }
          break;
        }
        case 'set_state':
        default: {
          if (cue.finalState && skyTime >= contactSec - 0.005) {
            Object.assign(state, cue.finalState);
            if (typeof cue.finalState.visible === 'boolean') visible = cue.finalState.visible;
          }
          break;
        }
      }

      if (isAfter && cue.finalState) {
        if (cue.finalState.custom) {
          state.custom = { ...(state.custom ?? {}), ...cue.finalState.custom };
        }
        const { custom: _c, ...rest } = cue.finalState;
        Object.assign(state, rest);
        if (typeof cue.finalState.visible === 'boolean') visible = cue.finalState.visible;
        if (cue.operation === 'open' || cue.operation === 'close') {
          if (isFiniteNum(cue.finalState.openAngleDeg)) state.openAngleDeg = cue.finalState.openAngleDeg;
          else if (isFiniteNum(cue.finalState.openRatio)) {
            state.openAngleDeg = cue.finalState.openRatio * (cue.openAngleDeg ?? 90);
          }
        }
      }
    }

    if(hiddenTraffic?.has(inst.instanceId)){
      visible=false;
      state.visible=false;
    }
    // Apply parent hierarchy transform (when not carried by an actor)
    let worldPos: Vec3Cm = { ...localPos };
    let worldRot: Vec3Cm = { ...localRot };
    if (inst.parentId && !state.ownerActorId && propsById[inst.parentId]) {
      const parent = propsById[inst.parentId];
      const pyRad = (parent.rotationDeg.y * Math.PI) / 180;
      const r = rotateXZ(localPos.x, localPos.z, pyRad);
      worldPos = {
        x: parent.positionCm.x + r.x,
        y: parent.positionCm.y + localPos.y,
        z: parent.positionCm.z + r.z,
      };
      worldRot = {
        x: parent.rotationDeg.x + localRot.x,
        y: parent.rotationDeg.y + localRot.y,
        z: parent.rotationDeg.z + localRot.z,
      };
    }

    // Deterministic secondary motion (ONLY when an explicit cue targets this instance or location+kind)
    const secondaryOffsetCm: Vec3Cm = { x: 0, y: 0, z: 0 };
    const secondaryRotDeg: Vec3Cm = { x: 0, y: 0, z: 0 };
    for (const sc of world.secondaryCues ?? []) {
      if (sc.enabled === false) continue;
      const matchesInstance = sc.targetInstanceId === inst.instanceId;
      const matchesCategory =
        !sc.targetInstanceId &&
        (!sc.locationId || sc.locationId === location.locationId) &&
        ((sc.kind === 'foliage' && category === 'tree') ||
          (sc.kind === 'curtain' && category === 'curtain') ||
          (sc.kind === 'lamp' && category === 'lamp'));
      if (!matchesInstance && !matchesCategory) continue;
      const phase = sc.phase ?? 0;
      const dir = sc.directionCm ?? { x: 1, y: 0, z: 0 };
      const dLen = Math.hypot(dir.x, dir.y, dir.z) || 1;
      const nx = dir.x / dLen;
      const ny = dir.y / dLen;
      const nz = dir.z / dLen;
      if (sc.kind === 'traffic' || sc.kind === 'cloud') {
        const travel = sc.speed * timeSec * 100;
        const span = Math.max(100, sc.amplitudeCm);
        const offset = sc.loop !== false ? ((travel + phase * span) % span) - span * 0.5 : Math.min(travel, span);
        secondaryOffsetCm.x += nx * offset;
        secondaryOffsetCm.y += ny * offset;
        secondaryOffsetCm.z += nz * offset;
      } else {
        const wave = Math.sin(timeSec * sc.speed * Math.PI * 2 + phase);
        const deg = clampNum((sc.amplitudeCm / 100) * 18, 0.2, 16) * wave;
        secondaryRotDeg.z += nx * deg;
        secondaryRotDeg.x += nz * deg;
        secondaryOffsetCm.x += nx * wave * Math.min(sc.amplitudeCm, 8) * 0.25;
      }
    }

    const travel=effects?.travel;
    if (travel) {
      const points=travel.pointsCm&&travel.pointsCm.length>=2?travel.pointsCm:travel.routeId?routes.get(travel.routeId):undefined;
      let path=points&&sampleCinematicPath(points,cueFraction(travel,skyTime),travel.gapCm);
      if(path&&points&&travel.clearanceCm){
        const clearance=travel.clearanceCm;
        let distance=0,limit=path.distanceCm;
        const blockers=colliders.filter(c=>c.solid&&c.sourceKind!=='floor'&&!c.walkableSupport&&c.layer!=='pickup');
        for(let i=1;i<points.length&&distance<limit;i++){
          const a={...points[i-1],y:points[i-1].y+dims.y*scale.y*.45};
          const b={...points[i],y:points[i].y+dims.y*scale.y*.45};
          const length=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
          if(length<.001)continue;
          for(const box of blockers){
            const hit=intersectSegmentObb3D(a,b,box,clearance);
            if(hit)limit=Math.min(limit,Math.max(0,distance+length*hit.t-5));
          }
          distance+=length;
        }
        if(limit<path.distanceCm-.01){
          path=sampleCinematicPath(points,cueFraction(travel,skyTime),(travel.gapCm??0)+path.distanceCm-limit);
          state.custom={...state.custom,travelBlocked:true};
        }
      }
      if (path) {
        worldPos=path.positionCm;
        worldRot.y=path.yawDeg;
        const mode=travel.mode??(inst.propId==='p25bx_helicopter'?'rotor':inst.propId==='p25bx_passenger-plane'?'air':
          inst.propId==='p25bx_train'?'rail':['p25bx_boat','p25bx_passenger-ship'].includes(inst.propId)?'water':'road');
        state.custom={...state.custom,
          wheelSpinDeg:mode==='water'?0:path.distanceCm/((travel.wheelRadiusCm||Math.max(14,dims.y*.17))*Math.PI/180),
          steeringDeg:path.steeringDeg,
          rotorDeg:mode==='rotor'?Math.min(skyTime-travel.start,travel.end-travel.start)*1440:
            mode==='water'?path.distanceCm*2.5:0};
        if (mode==='water') {
          const wave=Math.sin(skyTime*2.25)*(travel.intensity??1);
          worldPos={...worldPos,y:worldPos.y+wave*4};
          worldRot.z+=wave*1.8;
        }
        if (mode==='air'||mode==='rotor') worldRot.x-=path.pitchDeg;
      }
    }
    if (effects) {
      const {offset,tilt,channels,shadow}=effects;
      worldPos={x:worldPos.x+offset.x,y:worldPos.y+offset.y,z:worldPos.z+offset.z};
      worldRot={x:worldRot.x+tilt.x,y:worldRot.y+tilt.y,z:worldRot.z+tilt.z};
      for(const [key,value] of Object.entries(channels)) {
        state.custom={...state.custom,[key]:key.endsWith('Ratio')?clamp01Num(value):value};
      }
      if (channels.openRatio!==undefined) {
        state.openRatio=clamp01Num(channels.openRatio);
        state.openAngleDeg=state.openRatio*90;
      }
      if (channels.slideRatio!==undefined) state.slideRatio=clamp01Num(channels.slideRatio);
      if (shadow&&visible) cinematicShadows.push({id:inst.instanceId,yawDeg:worldRot.y,widthCm:dims.x*scale.x,
        heightCm:dims.y*scale.y,positionCm:{x:worldPos.x+shadow.x,y:sampleEvaluatedGroundCm(location,colliders,worldPos.x,worldPos.z,worldPos.y),z:worldPos.z+shadow.z}});
    }

    // Compute collider & world bounds
    const scaledDims: Vec3Cm = {
      x: dims.x * scale.x,
      y: dims.y * scale.y,
      z: dims.z * scale.z,
    };
    const isDoor = category === 'door';
    const baseYawRad = (worldRot.y * Math.PI) / 180;
    const openAngleDeg = state.openAngleDeg ?? (state.openRatio ?? 0) * 90;
    const hingeLocalOffset = isDoor ? getDoorHingeLocalOffset(scaledDims, pivot, hingeSide) : { x: 0, y: 0, z: 0 };
    const hingeYawRad = isDoor ? getDoorHingeSignedYawRad(hingeSide, openAngleDeg) : 0;

    let collider: WorldColliderBox | null = null;
    let worldMinCm: Vec3Cm;
    let worldMaxCm: Vec3Cm;

    const colDef = def?.collider;
    const colEnabled = colDef ? colDef.enabled && colDef.shape !== 'none' : !isMissingDef;
    const isCarried = Boolean(state.ownerActorId);

    if (isDoor) {
      const leafCenterLocal = getDoorLeafCenterFromHinge(scaledDims, hingeSide);
      const rotLeaf = rotateXZ(leafCenterLocal.x, leafCenterLocal.z, hingeYawRad);
      const centerInProp = {
        x: hingeLocalOffset.x + rotLeaf.x,
        y: leafCenterLocal.y,
        z: hingeLocalOffset.z + rotLeaf.z,
      };
      const rotWorld = rotateXZ(centerInProp.x, centerInProp.z, baseYawRad);
      const centerCm = {
        x: worldPos.x + rotWorld.x,
        y: worldPos.y + centerInProp.y,
        z: worldPos.z + rotWorld.z,
      };
      const totalYaw = baseYawRad + hingeYawRad;
      const hx = scaledDims.x * 0.5;
      const hy = scaledDims.y * 0.5;
      const hz = Math.max(2, scaledDims.z * 0.5);
      const ex = Math.abs(hx * Math.cos(totalYaw)) + Math.abs(hz * Math.sin(totalYaw));
      const ez = Math.abs(hx * Math.sin(totalYaw)) + Math.abs(hz * Math.cos(totalYaw));
      worldMinCm = { x: centerCm.x - ex, y: centerCm.y - hy, z: centerCm.z - ez };
      worldMaxCm = { x: centerCm.x + ex, y: centerCm.y + hy, z: centerCm.z + ez };
      if (visible && colEnabled && !isCarried) {
        collider = {
          id: `${inst.instanceId}_col`,
          sourceKind: 'prop',
          instanceId: inst.instanceId,
          layer: 'door',
          centerCm,
          halfExtentsCm: { x: hx, y: hy, z: hz },
          yawRad: totalYaw,
          minYCm: worldMinCm.y,
          maxYCm: worldMaxCm.y,
          solid: true,
        };
        colliders.push(collider);
      }
    } else {
      const cSize: Vec3Cm = colDef?.sizeCm
        ? { x: colDef.sizeCm.x * scale.x, y: colDef.sizeCm.y * scale.y, z: colDef.sizeCm.z * scale.z }
        : scaledDims;
      const cOff = colDef?.offsetCm ?? { x: 0, y: 0, z: 0 };
      const pivotYOffset = pivot === 'center' ? 0 : cSize.y * 0.5;
      const rotOff = rotateXZ(cOff.x * scale.x, cOff.z * scale.z, baseYawRad);
      const centerCm: Vec3Cm = {
        x: worldPos.x + rotOff.x + secondaryOffsetCm.x,
        y: worldPos.y + pivotYOffset + cOff.y * scale.y + secondaryOffsetCm.y,
        z: worldPos.z + rotOff.z + secondaryOffsetCm.z,
      };
      const hx = cSize.x * 0.5;
      const hy = cSize.y * 0.5;
      const hz = cSize.z * 0.5;
      const fullHx = scaledDims.x * 0.5;
      const fullHy = scaledDims.y * 0.5;
      const fullHz = scaledDims.z * 0.5;
      const ex = Math.abs(fullHx * Math.cos(baseYawRad)) + Math.abs(fullHz * Math.sin(baseYawRad));
      const ez = Math.abs(fullHx * Math.sin(baseYawRad)) + Math.abs(fullHz * Math.cos(baseYawRad));
      const geomCenterY = worldPos.y + (pivot === 'center' ? 0 : fullHy) + secondaryOffsetCm.y;
      worldMinCm = {
        x: worldPos.x + secondaryOffsetCm.x - ex,
        y: geomCenterY - fullHy,
        z: worldPos.z + secondaryOffsetCm.z - ez,
      };
      worldMaxCm = {
        x: worldPos.x + secondaryOffsetCm.x + ex,
        y: geomCenterY + fullHy,
        z: worldPos.z + secondaryOffsetCm.z + ez,
      };
      if(visible&&colEnabled&&!isCarried&&inst.propId==='p25bx_automatic-door'){
        const open=clamp01Num(isFiniteNum(state.custom?.openRatio)?state.custom.openRatio:state.openRatio??0);
        for(const side of [-1,1]){
          const inset=65*open,half=(145-inset)/2;
          const offset=rotateXZ(side*(145-half)*scale.x,0,baseYawRad);
          const leafCenter={x:centerCm.x+offset.x,y:centerCm.y,z:centerCm.z+offset.z};
          const leaf:WorldColliderBox={id:inst.instanceId+'_leaf_'+side,sourceKind:'prop',instanceId:inst.instanceId,
            layer:'door',centerCm:leafCenter,halfExtentsCm:{x:half*scale.x,y:hy,z:hz},
            yawRad:baseYawRad,minYCm:leafCenter.y-hy,maxYCm:leafCenter.y+hy,solid:true};
          colliders.push(leaf);collider??=leaf;
        }
      }else if (visible && colEnabled && !isCarried && !colDef?.isTrigger) {
        collider = {
          id: `${inst.instanceId}_col`,
          sourceKind: 'prop',
          instanceId: inst.instanceId,
          layer: colDef?.layer ?? 'furniture',
          centerCm,
          halfExtentsCm: { x: hx, y: hy, z: hz },
          yawRad: colDef?.shape === 'aabb' ? 0 : baseYawRad,
          minYCm: centerCm.y - hy,
          maxYCm: centerCm.y + hy,
          solid: true,
        };
        if(def?.walkableTopCm){
          const support=def.walkableTopCm*scaledDims.y/def.dimensionsCm.y;
          collider={...collider,sourceKind:'floor',walkableSupport:true,
            centerCm:{...centerCm,y:worldMinCm.y+support*.5},halfExtentsCm:{x:hx,y:support*.5,z:hz},
            minYCm:worldMinCm.y,maxYCm:worldMinCm.y+support};
        }
        colliders.push(collider);
      }
    }

    const anchorRotation=effects&&(worldRot.x||worldRot.z)
      ? new Quaternion().setFromEuler(new Euler(worldRot.x*Math.PI/180,baseYawRad,worldRot.z*Math.PI/180))
        .multiply(new Quaternion().setFromEuler(new Euler(0,-baseYawRad,0))) : undefined;
    const rotateAnchor=(p:Vec3Cm)=>anchorRotation
      ? new Vector3(p.x-worldPos.x,p.y-worldPos.y,p.z-worldPos.z).applyQuaternion(anchorRotation)
        .add(new Vector3(worldPos.x,worldPos.y,worldPos.z))
      : p;
    // World-space interaction anchors
    const anchorsWorld: EvaluatedPropInstance['anchorsWorld'] = {};
    for (const anchor of def?.interactionAnchors ?? []) {
      const aPos = transformLocalPropPoint(
        anchor.localPositionCm,
        worldPos,
        baseYawRad,
        scale,
        isDoor,
        hingeLocalOffset,
        hingeYawRad
      );
      let appPos: Vec3Cm | null = null;
      if (anchor.approachPositionCm) {
        appPos = transformLocalPropPoint(
          anchor.approachPositionCm,
          worldPos,
          baseYawRad,
          scale,
          false,
          hingeLocalOffset,
          0
        );
      }
      anchorsWorld[anchor.anchorId] = {
        anchor,
        positionCm: rotateAnchor(aPos),
        approachPositionCm: appPos?rotateAnchor(appPos):null,
        approachYawDeg: isFiniteNum(anchor.approachYawDeg) ? worldRot.y + anchor.approachYawDeg : null,
      };
    }

    const evaluated: EvaluatedPropInstance = {
      instanceId: inst.instanceId,
      propId: inst.propId,
      name: inst.name || def?.name || inst.instanceId,
      locationId: inst.locationId,
      def,
      category,
      source,
      isMissingDef,
      isMissingAsset,
      missingReason,
      dimensionsCm: scaledDims,
      ...(dynamicScale?{cinematicScale:dynamicScale}:{}),
      scale,
      positionCm: worldPos,
      rotationDeg: worldRot,
      colorHex,
      visible,
      state,
      secondaryOffsetCm,
      secondaryRotDeg,
      worldMinCm,
      worldMaxCm,
      anchorsWorld,
      collider,
    };

    props.push(evaluated);
    propsById[inst.instanceId] = evaluated;
  }

  return {
    timeSec,
    location,
    ...(cinematicShadows.length?{cinematicShadows}:{}),
    wallSegments,
    props,
    propsById,
    colliders,
    activeInteractions,
    missingAssets,
  };
}

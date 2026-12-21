import type { Vec3Cm } from '../types/productionLayout';

export const CINEMATIC_KINDS = [
  'travel', 'ride', 'hover', 'reverse_gravity', 'gravity_direction', 'scale',
  'freeze', 'slow_time', 'fast_time', 'teleport', 'animate_object', 'modular_shape',
  'independent_shadow', 'fold',
] as const;
export const VEHICLE_MODES = ['road', 'rail', 'water', 'air', 'rotor'] as const;
export const CINEMATIC_CHANNELS = ['openRatio', 'slideRatio', 'doorRatio', 'liftRatio', 'stepRatio', 'wheelSpinDeg', 'steeringDeg', 'rotorDeg'] as const;
type Channel = typeof CINEMATIC_CHANNELS[number];
export interface CinematicCue {
  id: string;
  kind: typeof CINEMATIC_KINDS[number];
  target: { kind: 'actor' | 'prop'; id: string };
  startSec: number;
  endSec: number;
  shotId?: string;
  locationId?: string;
  easing?: 'linear' | 'ease_in' | 'ease_out' | 'ease_in_out';
  holdEnd?: boolean;
  intensity?: number;
  pointsCm?: Vec3Cm[];
  routeId?: string;
  mode?: typeof VEHICLE_MODES[number];
  wheelRadiusCm?: number;
  gapCm?: number;
  clearanceCm?: number;
  propInstanceId?: string;
  anchorId?: string;
  exitAnchorId?: string;
  enterSec?: number;
  exitSec?: number;
  offsetCm?: Vec3Cm;
  scaleXYZ?: Vec3Cm;
  channel?: Channel;
  from?: number;
  to?: number;
}
export type ShotSpan = { shotId: string; startSec: number; endSec: number };
type ScheduledCue = CinematicCue & { start: number; end: number };
type Target = CinematicCue['target']['kind'];
const ZERO = { x: 0, y: 0, z: 0 };
const ONE = { x: 1, y: 1, z: 1 };
const bound = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const blend = (a: number, b: number, t: number) => a + (b - a) * t;
export const blendCm = (a: Vec3Cm, b: Vec3Cm, t: number): Vec3Cm => ({
  x: blend(a.x, b.x, t), y: blend(a.y, b.y, t), z: blend(a.z, b.z, t),
});
const number = (v: unknown, fallback: number, lo: number, hi: number) =>
  typeof v === 'number' && Number.isFinite(v) ? bound(v,lo,hi) : fallback;
const id = (v: unknown) => typeof v === 'string' && v.trim() ? v.trim().slice(0,160) : undefined;
function vector(v: unknown, lo: number, hi: number): Vec3Cm | undefined {
  if (!v || typeof v !== 'object') return;
  const {x,y,z} = v as Partial<Vec3Cm>;
  if (typeof x !== 'number' || typeof y !== 'number' || typeof z !== 'number' || ![x,y,z].every(Number.isFinite)) return;
  return {x:bound(x,lo,hi),y:bound(y,lo,hi),z:bound(z,lo,hi)};
}

export function sanitizeCinematicCue(raw: unknown): CinematicCue | undefined {
  if (!raw || typeof raw !== 'object') return;
  const c = raw as Partial<CinematicCue>;
  const key = id(c.id), targetId = id(c.target?.id);
  if (!key || !targetId || !c.kind || !CINEMATIC_KINDS.includes(c.kind) ||
      (c.target?.kind !== 'actor' && c.target?.kind !== 'prop')) return;
  const startSec = number(c.startSec, 0, 0, 14399.95);
  const easing = c.easing && ['linear','ease_in','ease_out','ease_in_out'].includes(c.easing) ? c.easing : undefined;
  return {
    id:key, kind:c.kind, target:{kind:c.target.kind,id:targetId}, startSec,
    endSec:number(c.endSec,startSec+1,startSec+.05,14400),
    locationId:id(c.locationId),shotId:id(c.shotId),easing,
    holdEnd:typeof c.holdEnd === 'boolean' ? c.holdEnd : undefined,
    intensity:number(c.intensity,1,0,4), routeId:id(c.routeId),
    pointsCm:Array.isArray(c.pointsCm) ? c.pointsCm.slice(0,128).flatMap(p=>vector(p,-100000,100000) ?? []) : undefined,
    mode:c.mode && VEHICLE_MODES.includes(c.mode) ? c.mode : undefined,
    wheelRadiusCm:number(c.wheelRadiusCm,0,0,300), gapCm:number(c.gapCm,0,0,4000),
    clearanceCm:number(c.clearanceCm,0,0,300),
    propInstanceId:id(c.propInstanceId),anchorId:id(c.anchorId),exitAnchorId:id(c.exitAnchorId),
    enterSec:number(c.enterSec,.35,0,30),exitSec:number(c.exitSec,.35,0,30),
    offsetCm:vector(c.offsetCm,-100000,100000),scaleXYZ:vector(c.scaleXYZ,.02,25),
    channel:c.channel && CINEMATIC_CHANNELS.includes(c.channel) ? c.channel : undefined,
    from:number(c.from,0,-360000,360000),to:number(c.to,1,-360000,360000),
  };
}

export function scheduleCinematic(cues: CinematicCue[] | undefined, spans: ShotSpan[], locationId?: string | null) {
  const byShot = new Map(spans.map(span=>[span.shotId,span]));
  const targets = new Map<string,ScheduledCue[]>();
  for (const cue of cues ?? []) {
    if (cue.locationId && locationId && locationId !== cue.locationId) continue;
    const span = cue.shotId ? byShot.get(cue.shotId) : undefined;
    if (cue.shotId && !span) continue;
    const start = cue.startSec + (span?.startSec ?? 0);
    const end = Math.min(span?.endSec ?? Infinity, cue.endSec + (span?.startSec ?? 0));
    if (end <= start) continue;
    const key = cue.target.kind + ':' + cue.target.id;
    const list = targets.get(key) ?? [];
    list.push({...cue,start,end});
    targets.set(key,list);
  }
  for (const list of targets.values()) list.sort((a,b)=>a.start-b.start || a.id.localeCompare(b.id));
  return (kind: Target, targetId: string): readonly ScheduledCue[] => targets.get(kind+':'+targetId) ?? [];
}

export function sampleCinematicClock(cues: readonly ScheduledCue[], time: number, floor = 0): number {
  // Later cues override earlier cues while they overlap. Integrate rates between boundaries; never track frame history.
  const warps = cues.filter(c=>c.start<time && c.end>floor && ['freeze','slow_time','fast_time'].includes(c.kind));
  if (!warps.length) return time;
  const cuts = [floor,time,...warps.flatMap(c=>[Math.max(floor,c.start),Math.min(time,c.end)])].sort((a,b)=>a-b);
  let sample = floor;
  for (let i=1;i<cuts.length;i++) {
    const previous = cuts[i-1], current = cuts[i];
    let warp: ScheduledCue | undefined;
    for (const candidate of warps) if (candidate.start<=previous && candidate.end>previous) warp=candidate;
    const strength = warp?.intensity ?? 1;
    const rate = warp?.kind==='freeze'?0:warp?.kind==='slow_time'?1/(1+strength):warp?.kind==='fast_time'?1+strength:1;
    sample += (current-previous)*rate;
  }
  return sample;
}

export function cinematicEase(u: number, ease: CinematicCue['easing'] = 'ease_in_out'): number {
  const t=bound(u,0,1);
  if (ease==='linear') return t;
  if (ease==='ease_in') return t*t;
  if (ease==='ease_out') return 1-(1-t)*(1-t);
  return t*t*(3-2*t);
}

export function cueFraction(c: ScheduledCue, t: number): number {
  return cinematicEase((t-c.start)/(c.end-c.start), c.easing);
}

export function sampleCinematicEffects(cues: readonly ScheduledCue[], time: number) {
  let offset = {...ZERO}, scaleXYZ = {...ONE}, tilt = {...ZERO};
  let shadow:Vec3Cm|undefined, ride:ScheduledCue|undefined, travel:ScheduledCue|undefined;
  const channels: Partial<Record<Channel,number>> = {};
  for (const c of cues) {
    if (time<c.start) continue;
    const expired = time>=c.end;
    const persistent = c.holdEnd ?? ['travel','teleport','scale','modular_shape','fold'].includes(c.kind);
    if (expired && !persistent) continue;
    const u = cueFraction(c,time), strength = c.intensity ?? 1;
    const distance = c.offsetCm ?? {x:0,y:100,z:0};
    const envelope = persistent ? u : Math.sin(Math.PI*u);
    switch (c.kind) {
      case 'hover':
      case 'gravity_direction':
      case 'reverse_gravity': {
        const k=envelope*strength;
        const pulse=c.kind==='hover'?k*(1+Math.sin((time-c.start)*4)*.12):k;
        offset={x:offset.x+distance.x*pulse,y:offset.y+distance.y*pulse,z:offset.z+distance.z*pulse};
        if(c.kind==='reverse_gravity') tilt.z+=180*k;
        if(c.kind==='gravity_direction'){
          tilt.x+=Math.atan2(distance.z,-distance.y)*180/Math.PI*k;
          tilt.z-=Math.atan2(distance.x,Math.hypot(distance.y,distance.z))*180/Math.PI*k;
        }
        break;
      }
      case 'teleport':
        if (u>=.5) offset={x:offset.x+distance.x,y:offset.y+distance.y,z:offset.z+distance.z};
        break;
      case 'scale':
        scaleXYZ=blendCm(ONE,c.scaleXYZ??ONE,bound(envelope*strength,0,1));
        break;
      case 'animate_object':
      case 'modular_shape':
      case 'fold':
        if (c.channel) channels[c.channel]=blend(c.from??0,c.to??1,bound(u*strength,0,1));
        if (c.offsetCm && c.kind==='animate_object') {
          const k=envelope*strength;
          offset={x:offset.x+distance.x*k,y:offset.y+distance.y*k,z:offset.z+distance.z*k};
        }
        break;
      case 'independent_shadow':
        shadow={x:distance.x*envelope*strength,y:0,z:distance.z*envelope*strength};
        break;
      case 'ride': ride=c; break;
      case 'travel': travel=c; break;
      default: break;
    }
  }
  return {offset,scaleXYZ,tilt,channels,shadow,ride,travel};
}

export function sampleCinematicPath(points: Vec3Cm[], progress: number, gapCm = 0) {
  const segments = points.slice(1).flatMap((b,i) => {
    const a=points[i], length=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
    return length>.001 ? [{a,b,length,yaw:Math.atan2(b.x-a.x,b.z-a.z)*180/Math.PI}] : [];
  });
  if (!segments.length) return;
  const total=segments.reduce((sum,s)=>sum+s.length,0);
  const distance=bound(total*progress-gapCm,0,total);
  let left=distance;
  for (let i=0;i<segments.length;i++) {
    const s=segments[i];
    if (left>s.length && i<segments.length-1) {left-=s.length;continue;}
    const u=bound(left/s.length,0,1);
    const upcoming=segments[i+1]?.yaw ?? s.yaw;
    const turn=((upcoming-s.yaw+540)%360)-180;
    const past=segments[i-1]?.yaw ?? s.yaw;
    const previousTurn=((past-s.yaw+540)%360)-180;
    const into=cinematicEase((u-.8)/.2), out=1-cinematicEase(u/.2);
    return {positionCm:blendCm(s.a,s.b,u),distanceCm:distance,
      yawDeg:s.yaw+(turn*into+previousTurn*out)/2,
      steeringDeg:bound(turn*into-previousTurn*out,-40,40),
      pitchDeg:Math.asin(bound((s.b.y-s.a.y)/s.length,-1,1))*180/Math.PI};
  }
}

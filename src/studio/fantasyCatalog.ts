import type {CreatureJointPose} from './creatureScale';
import type {CreatureExpression,CreatureLook,CreatureMotion} from './creatureCatalog';
import type {Vec3Cm} from '../types/productionLayout';

export const SPECIAL_ENVIRONMENTS=[
  ['desert','Gurun','rural'],['snow-country','Kawasan bersalju','mountain'],
  ['cave','Gua kristal','underground'],['underworld','Dunia bawah tanah','underground'],
  ['outer-space','Luar angkasa','sky'],['anomaly-world','Dunia anomali','fantasy'],
] as const;
export type SpecialEnvironmentId=typeof SPECIAL_ENVIRONMENTS[number][0];
export const WEATHER_PRESETS=[
  ['rain','Hujan','#B2DBED',92,490],['snowfall','Salju','#E5EFFB',90,83],
  ['lightning','Petir','#EFF2F9',20,245],['wind','Angin','#C4CAB1',55,196],
  ['fog','Kabut','#BEC9CF',65,41],['thunderstorm','Badai','#A6BFCE',122,640],
] as const;
export const VFX_PRESETS=[
  ['fire','Api','#FF9B42',76,170],['smoke','Asap','#9BA2AE',64,84],
  ['dust','Debu','#D0AF87',63,91],['water-splash','Percikan air','#92D5EE',82,218],
  ['stylized-burst','Ledakan stylized','#FFAC5A',92,276],['portal','Portal','#A992F8',72,124],
  ['teleport','Teleportasi','#91E2EA',79,206],['energy-aura','Aura energi','#80D9AE',68,103],
  ['light-flash','Kilatan cahaya','#FAE6AB',55,181],['magic-particles','Partikel sihir','#DBA9EC',84,121],
] as const;
export type FantasyCueId=(typeof WEATHER_PRESETS|typeof VFX_PRESETS)[number][0];
export type FantasyCuePreset={id:FantasyCueId;title:string;kind:'weather'|'vfx';color:string;density:number;speedCmSec:number};
export const FANTASY_CUES:readonly FantasyCuePreset[]=[
  ...WEATHER_PRESETS.map(([id,title,color,density,speedCmSec])=>({id,title,kind:'weather' as const,color,density,speedCmSec})),
  ...VFX_PRESETS.map(([id,title,color,density,speedCmSec])=>({id,title,kind:'vfx' as const,color,density,speedCmSec})),
];
export const FANTASY_CUE_BY_ID=new Map(FANTASY_CUES.map(asset=>[asset.id,asset]));
export interface FantasyCue {
  id:string;
  presetId:FantasyCueId;
  locationId:string;
  shotId?:string;
  startSec:number;
  durationSec:number;
  positionCm:Vec3Cm;
  direction:Vec3Cm;
  sizeCm:number;
  intensity:number;
  speedCmSec:number;
  density:number;
  color:string;
  attachment?:{kind:'actor'|'prop';id:string;anchor?:string};
}
const number=(value:unknown,fallback:number,min:number,max:number)=>typeof value==='number'&&Number.isFinite(value)?
  Math.min(max,Math.max(min,value)):fallback;
const vec=(value:unknown,fallback:Vec3Cm,min:number,max:number):Vec3Cm=>{
  const p=value&&typeof value==='object'?value as Partial<Vec3Cm>:{};
  return {x:number(p.x,fallback.x,min,max),y:number(p.y,fallback.y,min,max),z:number(p.z,fallback.z,min,max)};
};
export function sanitizeFantasyCue(value:unknown):FantasyCue|undefined{
  if(!value||typeof value!=='object')return;
  const item=value as Partial<FantasyCue>,preset=FANTASY_CUE_BY_ID.get(item.presetId!);
  if(!preset||typeof item.id!=='string'||!item.id.trim()||typeof item.locationId!=='string'||!item.locationId.trim())return;
  const weather=preset.kind==='weather';
  const attachment=item.attachment;
  return {id:item.id.trim(),presetId:preset.id,locationId:item.locationId.trim(),
    shotId:typeof item.shotId==='string'&&item.shotId.trim()?item.shotId.trim():undefined,
    startSec:number(item.startSec,0,0,14400),durationSec:number(item.durationSec,weather?12:3,.05,240),
    positionCm:vec(item.positionCm,{x:0,y:weather?230:80,z:0},-100000,100000),
    direction:vec(item.direction,{x:.18,y:weather?-1:1,z:.08},-20,20),
    sizeCm:number(item.sizeCm,weather?960:138,10,9000),intensity:number(item.intensity,1,0,4),
    speedCmSec:number(item.speedCmSec,preset.speedCmSec,0,2400),density:Math.round(number(item.density,preset.density,1,260)),
    color:typeof item.color==='string'&&/^#[0-9a-f]{6}$/i.test(item.color)?item.color:preset.color,
    attachment:attachment&&(attachment.kind==='actor'||attachment.kind==='prop')&&typeof attachment.id==='string'&&attachment.id.trim()
      ? {kind:attachment.kind,id:attachment.id.trim(),...(typeof attachment.anchor==='string'?{anchor:attachment.anchor.slice(0,64)}:{})}:undefined};
}

export interface CreatureStageActor {
  actorId:string;
  castId:string;
  name:string;
  look:CreatureLook;
  motion:CreatureMotion;
  expression:CreatureExpression;
  positionCm:Vec3Cm;
  yawDeg:number;
  cinematicTiltDeg?:Vec3Cm;
  timeSec:number;
  targetYawRad?:number;
  scaleXYZ:Vec3Cm;
  boundsCm:{min:Vec3Cm;max:Vec3Cm};
  anchorsCm:Record<string,Vec3Cm>;
  verticalOffsetCm:number;
  feetCm:Vec3Cm[];
  jointPose:CreatureJointPose;
  blocked:boolean;
}
export interface FantasyFrame extends FantasyCue { ageSec:number }
export function evaluateFantasyCues(
  cues:FantasyCue[]|undefined, locationId:string|undefined, shotId:string, shotStart:number, time:number,
  resolve:(kind:'actor'|'prop',id:string,anchor?:string)=>{positionCm:Vec3Cm;yawDeg:number;scaleXYZ?:Vec3Cm}|undefined,
):FantasyFrame[]{
  if(!locationId)return [];
  const result:FantasyFrame[]=[];
  for(const cue of cues??[]){
    if(cue.locationId!==locationId||(cue.shotId&&cue.shotId!==shotId)||!cue.intensity)continue;
    const ageSec=time-cue.startSec-(cue.shotId?shotStart:0);
    if(ageSec<0||ageSec>=cue.durationSec)continue;
    let positionCm=cue.positionCm;
    if(cue.attachment){
      const target=resolve(cue.attachment.kind,cue.attachment.id,cue.attachment.anchor);
      if(!target)continue;
      const scale=target.scaleXYZ??{x:1,y:1,z:1};
      const x=cue.positionCm.x*scale.x,y=cue.positionCm.y*scale.y,z=cue.positionCm.z*scale.z;
      const a=target.yawDeg*Math.PI/180;
      positionCm={x:target.positionCm.x+x*Math.cos(a)+z*Math.sin(a),y:target.positionCm.y+y,
        z:target.positionCm.z-x*Math.sin(a)+z*Math.cos(a)};
    }
    result.push({...cue,positionCm,ageSec});
  }
  return result;
}

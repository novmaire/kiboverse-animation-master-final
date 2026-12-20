import {Box3,MathUtils,Vector3,type Mesh} from 'three';
import type {Vec3Cm} from '../types/productionLayout';
import {CREATURE_BY_ID,creatureSizeForActor,type CreatureLook,type CreatureSize,type CreatureMotion,type CreatureExpression} from './creatureCatalog';
import {createCreatureRig} from './creatureRig';

export const CREATURE_MIN_CM=.5;
export const CREATURE_MAX_CM=20000;
const models=new Map<string,{rig:ReturnType<typeof createCreatureRig>; rest:Box3; dimensions:Vec3Cm}>();
const localBox=new Box3();
const point=new Vector3();
const result=new Box3();

function model(assetId:string){
  let entry=models.get(assetId);
  if(!entry){
    const spec=CREATURE_BY_ID.get(assetId);
    if(!spec)throw Error('Unknown creature: '+assetId);
    const rig=createCreatureRig(spec);
    const rest=activeBounds(rig.root).clone();
    const {x,y,z}=rest.getSize(new Vector3());
    entry={rig,rest,dimensions:{x,y,z}};
    models.set(assetId,entry);
  }
  return entry;
}

export function creatureOriginalDimensions(assetId:string):Readonly<Vec3Cm>{
  return model(assetId).dimensions;
}

export function resolveCreatureSize(look:CreatureLook,actorId?:string){
  const original=creatureOriginalDimensions(look.assetId);
  const size=creatureSizeForActor(look,actorId);
  const min=Math.max(CREATURE_MIN_CM/original.x,CREATURE_MIN_CM/original.y,CREATURE_MIN_CM/original.z);
  const max=Math.min(CREATURE_MAX_CM/original.x,CREATURE_MAX_CM/original.y,CREATURE_MAX_CM/original.z);
  const uniform=MathUtils.clamp(size.scale??1,min,max);
  const axisScale=(axis:keyof Vec3Cm)=>{
    const cm=size.dimensionsCm?.[axis];
    return MathUtils.clamp(cm!==undefined?cm/original[axis]:size.scaleXYZ?.[axis]??uniform,
      CREATURE_MIN_CM/original[axis],CREATURE_MAX_CM/original[axis]);
  };
  const scaleXYZ={x:axisScale('x'),y:axisScale('y'),z:axisScale('z')};
  return {scaleXYZ,dimensions:{x:original.x*scaleXYZ.x,y:original.y*scaleXYZ.y,z:original.z*scaleXYZ.z}};
}

/** Timeline interpolation leaves the persisted cast dimensions intact. */
export function interpolateCreatureSize(from:Vec3Cm,to:Vec3Cm,t:number):CreatureSize{
  const u=MathUtils.clamp(t,0,1);
  return {scaleXYZ:{x:MathUtils.lerp(from.x,to.x,u),y:MathUtils.lerp(from.y,to.y,u),z:MathUtils.lerp(from.z,to.z,u)}};
}

const vector=(v:Vector3):Vec3Cm=>({x:v.x,y:v.y,z:v.z});
function activeBounds(root:ReturnType<typeof createCreatureRig>['root']){
  result.makeEmpty();
  root.updateMatrixWorld(true);
  root.traverseVisible(node=>{
    const mesh=node as Mesh;
    if(!mesh.isMesh)return;
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
    if(mesh.geometry.boundingBox)result.union(localBox.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld));
  });
  return result;
}

export function measureCreaturePose(assetId:string,scale:Vec3Cm,yawDeg:number,time:number,
  motion:CreatureMotion,expression:CreatureExpression,targetYawRad?:number){
  const {rig,rest}=model(assetId);
  rig.root.position.set(0,0,0);
  rig.root.rotation.y=MathUtils.degToRad(yawDeg);
  rig.root.scale.set(scale.x,scale.y,scale.z);
  rig.animate(time,motion,expression,targetYawRad);
  const bounds=activeBounds(rig.root);
  const airborne=motion==='hover'||motion==='fly'||motion==='swim';
  const hop=motion==='hop'?(rig.joints.get('torso')?.position.y??0)*scale.y:0;
  const offsetY=airborne?-rest.min.y*scale.y:-bounds.min.y+hop;
  const minCm=vector(bounds.min),maxCm=vector(bounds.max);
  minCm.y+=offsetY;maxCm.y+=offsetY;
  const anchors:Record<string,Vec3Cm>={};
  for(const name of ['head','jaw','hand_-1','hand_1','tongue']){
    const node=rig.joints.get(name);
    if(!node)continue;
    node.getWorldPosition(point);
    anchors[name]=vector(point);
    anchors[name].y+=offsetY;
  }
  const eye=rig.joints.get('head');
  if(eye){
    const namedEye=rig.joints.get('eye_single')??rig.joints.get('eye_left');
    if(namedEye)namedEye.getWorldPosition(point);
    else eye.localToWorld(point.set(0,0,(rest.max.z-rest.min.z)*.14));
    anchors.eyes=vector(point);anchors.eyes.y+=offsetY;
  }
  const feet:Vec3Cm[]=[];
  for(const [name,node] of rig.joints){
    if(!/^leg_.*_end$|^knee_/.test(name))continue;
    localBox.setFromObject(node);
    if(!localBox.isEmpty())feet.push({x:(localBox.min.x+localBox.max.x)/2,y:localBox.min.y+offsetY,z:(localBox.min.z+localBox.max.z)/2});
  }
  rig.root.scale.setScalar(1);rig.root.rotation.y=0;
  return {offsetY,minCm,maxCm,anchors,feet};
}

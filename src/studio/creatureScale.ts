import {Box3,MathUtils,Quaternion,Vector3,type Group,type Mesh} from 'three';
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
  const lockedAxis=(['y','x','z'] as const).find(axis=>size.dimensionsCm?.[axis]!==undefined);
  const lockedInput=lockedAxis?size.dimensionsCm![lockedAxis]!/original[lockedAxis]:size.scaleXYZ?.y;
  const uniform=MathUtils.clamp((size.proportionsLocked?lockedInput:undefined)??size.scale??1,min,max);
  const axisScale=(axis:keyof Vec3Cm)=>{
    if(size.proportionsLocked)return uniform;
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

const jointDelta=new Quaternion();
const start=new Vector3(),goal=new Vector3(),axis=new Vector3(),solePoint=new Vector3();
export type CreatureJointPose=Record<string,[number,number,number,number]>;

function soleFor(node:Group){
  localBox.setFromObject(node);
  return solePoint.set((localBox.min.x+localBox.max.x)*.5,localBox.min.y,(localBox.min.z+localBox.max.z)*.5);
}

/** Local-space CCD preserves shin and thigh lengths even under nonuniform scale. */
function solveCreatureFoot(lower:Group,goalCm:Vec3Cm,joints:CreatureJointPose){
  const upper=lower.parent as Group;
  for(let pass=0;pass<2;pass++){
    for(const hinge of [lower,upper]){
      if(!hinge.parent)continue;
      const from=hinge.parent.worldToLocal(start.copy(soleFor(lower))).sub(hinge.position).normalize();
      const to=hinge.parent.worldToLocal(goal.set(goalCm.x,goalCm.y,goalCm.z)).sub(hinge.position).normalize();
      axis.crossVectors(from,to);
      if(axis.lengthSq()<1e-8)continue;
      const angle=Math.min(.27,Math.acos(MathUtils.clamp(from.dot(to),-1,1)));
      hinge.quaternion.premultiply(jointDelta.setFromAxisAngle(axis.normalize(),angle));
      hinge.updateWorldMatrix(true,true);
      joints[hinge.name]=hinge.quaternion.toArray();
    }
  }
}

export function resetCreatureLegPose(rig:ReturnType<typeof createCreatureRig>){
  for(const [name,node] of rig.joints){
    if(!/^knee_|^leg_/.test(name))continue;
    if(!node.userData.restJointRotation)node.userData.restJointRotation=node.rotation.toArray();
    else node.rotation.fromArray(node.userData.restJointRotation);
  }
}

export function applyCreatureJointPose(rig:ReturnType<typeof createCreatureRig>,joints:CreatureJointPose){
  for(const [name,rotation] of Object.entries(joints)) rig.joints.get(name)?.quaternion.fromArray(rotation);
}

export function measureCreaturePose(assetId:string,scale:Vec3Cm,yawDeg:number,time:number,
  motion:CreatureMotion,expression:CreatureExpression,targetYawRad?:number,
  footTargets?:Readonly<Record<string,Vec3Cm>>,fixedOffsetY?:number){
  const {rig,rest}=model(assetId);
  rig.root.position.set(0,0,0);
  rig.root.rotation.y=MathUtils.degToRad(yawDeg);
  rig.root.scale.set(scale.x,scale.y,scale.z);
  resetCreatureLegPose(rig);
  rig.animate(time,motion,expression,targetYawRad);
  rig.root.updateMatrixWorld(true);
  const joints:CreatureJointPose={};
  const footNodes=[...rig.joints].filter(([name])=>/^leg_.*_end$|^knee_/.test(name));
  for(const [name,node] of footNodes){
    const target=footTargets?.[name];
    if(target)solveCreatureFoot(node,target,joints);
  }
  const bounds=activeBounds(rig.root);
  const airborne=motion==='hover'||motion==='fly'||motion==='swim';
  const hop=motion==='hop'?(rig.joints.get('torso')?.position.y??0)*scale.y:0;
  const offsetY=fixedOffsetY??(airborne?-rest.min.y*scale.y:-bounds.min.y+hop);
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
  const feet=footNodes.map(([name,node])=>{
    const sole=soleFor(node);
    return {name,x:sole.x,y:sole.y+offsetY,z:sole.z};
  });
  rig.root.scale.setScalar(1);rig.root.rotation.y=0;
  return {offsetY,minCm,maxCm,anchors,feet,joints};
}

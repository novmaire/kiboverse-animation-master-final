import * as T from 'three';
import { sampleHeadSurfaceByDir, type HeadConfig } from './headEngine';

const sourceHead: HeadConfig = {
  shape:'classic_rounded',width:.82,height:.74,depth:.76,topCurve:.76,cornerRadius:.165,
};
const shapeGeometries = new WeakMap<T.BufferGeometry, Map<string, {geometry:T.BufferGeometry;uses:number}>>();
type MeshFit = {mesh:T.Mesh; original:T.BufferGeometry; key:string};
const attachments = new WeakMap<T.Object3D, {key:string; meshes:MeshFit[]}>();

function createAdaptation(original:T.BufferGeometry, head:HeadConfig) {
  const geometry=original.clone();
  const target={...head,width:sourceHead.width,height:sourceHead.height,depth:sourceHead.depth};
  const positions=geometry.getAttribute('position');
  const gridWidth=64, gridHeight=28;
  const directions = Array.from({length:(gridWidth+1)*(gridHeight+1)},(_,i)=>{
    const az=(i%(gridWidth+1))/gridWidth*Math.PI*2-Math.PI;
    const elevation=Math.floor(i/(gridWidth+1))/gridHeight*Math.PI-Math.PI/2;
    const x=Math.sin(az)*Math.cos(elevation), y=Math.sin(elevation), z=Math.cos(az)*Math.cos(elevation);
    const source=sampleHeadSurfaceByDir(x,y,z,sourceHead);
    const offset=sampleHeadSurfaceByDir(x,y,z,target).sub(source);
    return {source,offset};
  });
  const p=new T.Vector3(), offset=new T.Vector3(), headPoint=new T.Vector3();
  for(let i=0;i<positions.count;i++){
    p.fromBufferAttribute(positions,i);
    const x=p.x/.41,y=(p.y-.41)/.37,z=p.z/.38;
    const u=(Math.atan2(x,z)+Math.PI)/(2*Math.PI)*gridWidth;
    const w=(Math.atan2(y,Math.hypot(x,z))+Math.PI/2)/Math.PI*gridHeight;
    const a=Math.min(gridWidth-1,Math.floor(u)), b=Math.min(gridHeight-1,Math.floor(w));
    const s=u-a,t=w-b,k=b*(gridWidth+1)+a;
    const weights=[(1-s)*(1-t),s*(1-t),(1-s)*t,s*t];
    const corners=[directions[k],directions[k+1],directions[k+gridWidth+1],directions[k+gridWidth+2]];
    offset.set(0,0,0);headPoint.set(0,0,0);
    for(let j=0;j<4;j++){
      offset.addScaledVector(corners[j].offset,weights[j]);
      headPoint.addScaledVector(corners[j].source,weights[j]);
    }
    const weight=1-T.MathUtils.smoothstep(p.distanceTo(headPoint),.11,.34);
    p.addScaledVector(offset,weight);
    positions.setXYZ(i,p.x,p.y,p.z);
  }
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

export function releaseCollectionHairGeometry(model:T.Object3D) {
  const current=attachments.get(model);
  if(!current)return;
  for(const {mesh,original,key} of current.meshes){
    const byShape=shapeGeometries.get(original);
    const variant=byShape?.get(key);
    mesh.geometry=original;
    if(variant && --variant.uses===0){
      variant.geometry.dispose();
      byShape?.delete(key);
    }
  }
  attachments.delete(model);
}

export function conformCollectionHairGeometry(model:T.Object3D, head:HeadConfig) {
  const key=[head.shape,head.topCurve,head.cornerRadius].join('/');
  if(attachments.get(model)?.key===key)return;
  releaseCollectionHairGeometry(model);
  if(head.shape===sourceHead.shape && head.topCurve===sourceHead.topCurve && head.cornerRadius===sourceHead.cornerRadius)return;
  const meshes:MeshFit[]=[];
  model.traverse(object=>{
    if(!(object instanceof T.Mesh))return;
    const material=Array.isArray(object.material) ? object.material[0] : object.material;
    if(material.name==='Hair tie')return;
    const original=object.geometry;
    let byShape=shapeGeometries.get(original);
    if(!byShape){byShape=new Map();shapeGeometries.set(original,byShape);}
    let variant=byShape.get(key);
    if(!variant){variant={geometry:createAdaptation(original,head),uses:0};byShape.set(key,variant);}
    variant.uses++;
    object.geometry=variant.geometry;
    meshes.push({mesh:object,original,key});
  });
  attachments.set(model,{key,meshes});
}

// Cloning an editor model can start from an active fitted mesh. Restore the authored
// geometry on the clone before it acquires its own shape variant and reference count.
export function restoreAuthoredHairOnClone(source:T.Object3D, clone:T.Object3D) {
  const current=attachments.get(source);
  if(!current)return;
  const originals=new Map(current.meshes.map(item=>[item.mesh.geometry,item.original]));
  clone.traverse(object=>{
    if(object instanceof T.Mesh){
      const original=originals.get(object.geometry);
      if(original)object.geometry=original;
    }
  });
}

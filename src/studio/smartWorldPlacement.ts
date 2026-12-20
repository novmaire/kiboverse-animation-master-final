import type { EpisodeWorldState, Vec3Cm, WorldLocationDef, WorldPropDef, WorldPropInstance } from '../types/productionLayout';
import { evaluateWorldState, intersectSegmentObb3D, rotateXZ, sampleEvaluatedGroundCm, supportsWorldFootprint, type WorldColliderBox } from './worldEngine';

const radians=(deg:number)=>deg*Math.PI/180;
const dot=(a:{x:number;z:number},b:{x:number;z:number})=>a.x*b.x+a.z*b.z;
const axes=(yaw:number)=>[rotateXZ(1,0,yaw),rotateXZ(0,1,yaw)];
const overlaps=(a:WorldColliderBox,b:WorldColliderBox,clearance:number)=>{
  if(a.maxYCm<=b.minYCm+.6||b.maxYCm<=a.minYCm+.6)return false;
  const ua=axes(a.yawRad),ub=axes(b.yawRad);
  const delta={x:a.centerCm.x-b.centerCm.x,z:a.centerCm.z-b.centerCm.z};
  return [...ua,...ub].every(axis=>Math.abs(dot(delta,axis)) <
    Math.abs(dot(ua[0],axis))*a.halfExtentsCm.x+Math.abs(dot(ua[1],axis))*a.halfExtentsCm.z+
    Math.abs(dot(ub[0],axis))*b.halfExtentsCm.x+Math.abs(dot(ub[1],axis))*b.halfExtentsCm.z+clearance);
};

function box(instance:WorldPropInstance,def:WorldPropDef):WorldColliderBox{
  const dimensions=instance.dimensionsOverrideCm??def.dimensionsCm;
  const scale=instance.scale??{x:1,y:1,z:1};
  const yawRad=radians(instance.rotationDeg?.y??0);
  const offsetX=def.pivot==='hinge'?(def.hingeSide==='maxX'?-1:1)*dimensions.x*scale.x/2:0;
  const rotated=rotateXZ(offsetX,0,yawRad);
  const height=dimensions.y*scale.y;
  const minY=instance.positionCm.y-(def.pivot==='center'?height/2:0);
  return {id:instance.instanceId,sourceKind:'prop',instanceId:instance.instanceId,layer:'furniture',
    centerCm:{x:instance.positionCm.x+rotated.x,y:minY+height/2,z:instance.positionCm.z+rotated.z},
    halfExtentsCm:{x:dimensions.x*scale.x/2,y:height/2,z:dimensions.z*scale.z/2},
    yawRad,minYCm:minY,maxYCm:minY+height,solid:true};
}

const routeBox=(zone:NonNullable<WorldLocationDef['zones']>[number]):WorldColliderBox=>{
  const a=zone.minCm,b=zone.maxCm;
  return {id:zone.zoneId,sourceKind:'wall',layer:'static',centerCm:{x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2},
    halfExtentsCm:{x:Math.abs(b.x-a.x)/2,y:Math.abs(b.y-a.y)/2,z:Math.abs(b.z-a.z)/2},yawRad:0,
    minYCm:a.y,maxYCm:b.y,solid:true};
};
const covers=(a:{minX:number;maxX:number;minZ:number;maxZ:number},x:number,z:number,ex:number,ez:number)=>
  x-ex>=a.minX-.1&&x+ex<=a.maxX+.1&&z-ez>=a.minZ-.1&&z+ez<=a.maxZ+.1;
const footprint=(b:WorldColliderBox)=>{
  const [u,v]=axes(b.yawRad);
  return {x:b.centerCm.x,z:b.centerCm.z,ex:Math.abs(u.x)*b.halfExtentsCm.x+Math.abs(v.x)*b.halfExtentsCm.z,
    ez:Math.abs(u.z)*b.halfExtentsCm.x+Math.abs(v.z)*b.halfExtentsCm.z};
};

export type SmartPlacementResult={ok:true;instance:WorldPropInstance}|{ok:false;reason:string};

/** Searches a snapped lattice around the preferred point and preserves floor or tabletop support. */
export function fitWorldProp(
  world:EpisodeWorldState,loc:WorldLocationDef,def:WorldPropDef,instance:WorldPropInstance,
  options:{gridCm?:number;surfaceId?:string;relocate?:boolean;sceneId?:string}={}
):SmartPlacementResult {
  const step=Math.max(5,Math.min(100,options.gridCm??20));
  const evaluated=evaluateWorldState(world,loc.locationId,0,[],{sceneId:options.sceneId});
  const surface=options.surfaceId?evaluated.propsById[options.surfaceId]:undefined;
  if(options.surfaceId && (!surface || surface.instanceId===instance.instanceId || !['desk','nightstand','box'].includes(surface.category)))
    return {ok:false,reason:'Permukaan penempatan tidak tersedia.'};
  const tableBounds=surface?{minX:surface.worldMinCm.x,maxX:surface.worldMaxCm.x,minZ:surface.worldMinCm.z,maxZ:surface.worldMaxCm.z}:null;
  const bounds={minX:loc.originCm.x,maxX:loc.originCm.x+loc.sizeCm.x,minZ:loc.originCm.z,maxZ:loc.originCm.z+loc.sizeCm.z};
  const supportColliders=evaluated.colliders.filter(c=>c.walkableSupport&&c.instanceId!==instance.instanceId);
  const blockers=evaluated.colliders.filter(c=>c.solid&&c.instanceId!==instance.instanceId&&c.instanceId!==surface?.instanceId);
  const furniture=['bed','nightstand','desk','chair'].includes(def.category??'');
  const restricted=(loc.zones??[]).filter(z=>(z.kind==='route'&&def.category!=='road'&&def.category!=='sidewalk')||z.kind==='no_placement').map(routeBox);
  const rooms=(loc.zones??[]).filter(z=>(def.category==='bed'||def.category==='nightstand')?z.kind==='bedroom':
    furniture?z.kind==='living':z.kind==='sidewalk');
  const preferred=rooms[0];
  const preferredPos=options.relocate&&preferred ? {x:(preferred.minCm.x+preferred.maxCm.x)/2,z:(preferred.minCm.z+preferred.maxCm.z)/2}:instance.positionCm;
  const targetX=Math.round((surface?.positionCm.x??preferredPos.x)/step)*step;
  const targetZ=Math.round((surface?.positionCm.z??preferredPos.z)/step)*step;
  const radius=options.relocate?Math.min(36,Math.ceil(Math.max(loc.sizeCm.x,loc.sizeCm.z)/step)):0;
  const floorRef=instance.positionCm.y;
  const activeSurfaces=loc.environment?.hideBaseFloor?loc.walkableAreas??[]:null;

  for(let ring=0;ring<=radius;ring++){
    for(let dz=-ring;dz<=ring;dz++)for(let dx=-ring;dx<=ring;dx++){
      if(Math.max(Math.abs(dx),Math.abs(dz))!==ring)continue;
      const x=targetX+dx*step,z=targetZ+dz*step;
      const halfH=def.pivot==='center'?(instance.dimensionsOverrideCm??def.dimensionsCm).y*(instance.scale?.y??1)/2:0;
      const base=surface?.worldMaxCm.y??sampleEvaluatedGroundCm(loc,supportColliders,x,z,floorRef);
      const candidate={...instance,positionCm:{x,y:base+halfH,z}};
      const b=box(candidate,def);
      const f=footprint(b);
      if(!covers(bounds,f.x,f.z,f.ex,f.ez))continue;
      if(tableBounds && !covers(tableBounds,f.x,f.z,f.ex,f.ez))continue;
      if(!surface&&activeSurfaces && !activeSurfaces.some(s=>covers(s,f.x,f.z,f.ex,f.ez)))continue;
      if(blockers.some(c=>overlaps(b,c,5))||restricted.some(c=>overlaps(b,c,9)))continue;
      return {ok:true,instance:candidate};
    }
  }
  return {ok:false,reason:'Ruang bebas tidak ditemukan. Periksa dinding, jalur, dan ukuran objek.'};
}

/** Bounded 2D grid path with capsule clearance, followed by line-of-sight simplification. */
export function findWorldRoute(world:EpisodeWorldState,loc:WorldLocationDef,start:Vec3Cm,end:Vec3Cm,sceneId?:string):Vec3Cm[]|null{
  const step=30, capsule=27;
  const colliders=evaluateWorldState(world,loc.locationId,0,[],{sceneId}).colliders;
  const supportColliders=colliders.filter(c=>c.walkableSupport);
  const onGround=(p:Vec3Cm)=>!loc.environment?.hideBaseFloor||
    (loc.walkableAreas??[]).some(a=>covers(a,p.x,p.z,capsule,capsule))||
    supportColliders.some(s=>supportsWorldFootprint(s,p.x,p.z,capsule));
  const clear=(a:Vec3Cm,b:Vec3Cm)=>{
    const samples=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/step));
    let priorY=a.y;
    for(let i=0;i<=samples;i++){
      const t=i/samples,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,y=a.y+(b.y-a.y)*t;
      const support=sampleEvaluatedGroundCm(loc,supportColliders,x,z,priorY);
      if(!onGround({x,y,z})||Math.abs(support-priorY)>55||Math.abs(support-y)>55)return false;
      priorY=support;
    }
    if(Math.abs(priorY-b.y)>35)return false;
    return !colliders.some(c=>c.solid&&c.maxYCm>Math.min(a.y,b.y)+4&&c.minYCm<Math.max(a.y,b.y)+160&&
      !(c.sourceKind==='floor'&&c.maxYCm<=Math.max(a.y,b.y)+28)&&intersectSegmentObb3D({...a,y:a.y+32},{...b,y:b.y+32},c,capsule));
  };
  if(clear(start,end))return [end];
  const snap=(p:Vec3Cm)=>[Math.round(p.x/step),Math.round(p.z/step)] as const;
  const [sx,sz]=snap(start),[ex,ez]=snap(end);
  const point=(x:number,z:number,height:number)=>({x:x*step,y:sampleEvaluatedGroundCm(loc,supportColliders,x*step,z*step,height),z:z*step});
  const first=point(sx,sz,start.y);
  if(!clear(start,first))return null;
  type Node={x:number;z:number;point:Vec3Cm;cost:number;priority:number;previous?:Node};
  const key=(x:number,z:number,y:number)=>x+':'+z+':'+Math.round(y);
  const open:Node[]=[{x:sx,z:sz,point:first,cost:0,priority:0}];
  const costs=new Map<string,number>([[key(sx,sz,first.y),0]]);
  for(let iteration=0;open.length&&iteration<6400;iteration++){
    open.sort((a,b)=>b.priority-a.priority);
    const current=open.pop()!;
    const here=current.point;
    if(current.x===ex&&current.z===ez&&clear(here,end)){
      const raw=[end];
      for(let n:Node|undefined=current;n;n=n.previous)raw.unshift(n.point);
      const result:Vec3Cm[]=[];
      let cursor=start;
      for(let i=0;i<raw.length;){
        let j=i;
        while(j+1<raw.length&&clear(cursor,raw[j+1]))j++;
        result.push(raw[j]);cursor=raw[j];i=j+1;
      }
      return result;
    }
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const x=current.x+dx,z=current.z+dz,cost=current.cost+1,next=point(x,z,here.y),k=key(x,z,next.y);
      if(next.x<loc.originCm.x+capsule||next.x>loc.originCm.x+loc.sizeCm.x-capsule||
        next.z<loc.originCm.z+capsule||next.z>loc.originCm.z+loc.sizeCm.z-capsule||
        cost>=(costs.get(k)??Infinity)||!clear(here,next))continue;
      costs.set(k,cost);open.push({x,z,point:next,cost,
        priority:cost+Math.abs(x-ex)+Math.abs(z-ez)+Math.abs(end.y-next.y)/step,previous:current});
    }
  }
  return null;
}

import type {EpisodeWorldState,Vec3Cm,WorldLocationDef,WorldModule,WorldPropInstance} from '../types/productionLayout';
import {createEmptyEpisodeWorldState} from './worldEngine';
import {addCatalogBuilding} from './worldLibrary';
import {density,MAX_EXPANSION_TILES,type LocationAssembly,type Population,type WorldDirection} from './smartAssemblyTypes';

export const BLOCK_LENGTH_CM=2650;
const MAX_MODULES=3900;
const v=(x:number,y:number,z:number):Vec3Cm=>({x,y,z});
const numberHash=(value:string)=>{
  let hash=2166136261;
  for(let i=0;i<value.length;i++)hash=Math.imul(hash^value.charCodeAt(i),16777619);
  return hash>>>0;
};
const blockId=(id:string,dir:WorldDirection,index:number)=>id+'__auto_cell_'+dir+'_'+index+'__';
const angles={north:0,south:180,east:90,west:-90};
const homes=['simple-house','modern-house','two-storey-house','cafe','minimarket'];
const urban=['office','apartment','clinic','hotel','bank','cafe'];
const natureProps=['p25b_birch','p25b_cypress','p25b_maple','p25bx_rock-set'];
const vehicleProps=['p25b_sedan','p25b_taxi','p25b_suv','p25b_van'];
const templates=new Map<string,ReturnType<typeof addCatalogBuilding>>();
function building(id:string){
  let template=templates.get(id);
  if(!template){template=addCatalogBuilding(createEmptyEpisodeWorldState(),id);templates.set(id,template);}
  return template;
}

function getSeam(loc:WorldLocationDef,dir:WorldDirection){
  const longitudinal=dir==='north'||dir==='south';
  const positive=dir==='north'||dir==='east',corner=positive?loc.bounds.maxCm:loc.bounds.minCm;
  const road=(loc.modules??[]).filter(m=>m.role==='floor'&&m.material==='asphalt'&&
    (longitudinal?m.sizeCm.z>m.sizeCm.x:m.sizeCm.x>m.sizeCm.z)).sort(
    (a,b)=>(longitudinal?b.sizeCm.z-a.sizeCm.z:b.sizeCm.x-a.sizeCm.x))[0];
  if(road){
    const axial=longitudinal?road.centerCm.z:road.centerCm.x;
    const length=longitudinal?road.sizeCm.z:road.sizeCm.x;
    return {edge:axial+(positive?1:-1)*length*.5,axis:longitudinal?road.centerCm.x:road.centerCm.z,
      y:road.centerCm.y+road.sizeCm.y*.5};
  }
  if(loc.environment?.hideBaseFloor){
    const route=loc.productionRoutes?.find(r=>r.kind==='pedestrian');
    const candidates=route?.pointsCm??[];
    const end=candidates.reduce<Vec3Cm|undefined>((best,p)=>!best||
      (positive?1:-1)*(longitudinal?p.z-best.z:p.x-best.x)>0?p:best,undefined);
    if(end)return {edge:longitudinal?end.z:end.x,axis:longitudinal?end.x:end.z,y:end.y};
  }
  return {edge:longitudinal?corner.z:corner.x,
    axis:longitudinal?(loc.bounds.minCm.x+loc.bounds.maxCm.x)/2:(loc.bounds.minCm.z+loc.bounds.maxCm.z)/2,y:loc.floorLevelCm};
}

export interface ExpansionResult {
  world:EpisodeWorldState;
  location:WorldLocationDef;
  addedModules:number;
  addedProps:number;
  tiles:number;
  limit:boolean;
}

export function expandWorldLocation(world:EpisodeWorldState,locationId:string,direction:WorldDirection,count:number,
  population?:Population,regenerate=false):ExpansionResult|null {
  const current=world.locations.find(l=>l.locationId===locationId);
  if(!current)return null;
  const prior:LocationAssembly=current.assembly??{seed:current.locationId,assetId:current.environment?.theme??current.kind,
    lockedIds:[],tiles:{},seams:{},population:{}};
  const existing=prior.tiles[direction]??0;
  const unchanged={world,location:current,addedModules:0,addedProps:0,tiles:existing,limit:false};
  if(prior.locked||current.kind==='interior')return {...unchanged,limit:true};
  const usedElsewhere=Object.entries(prior.tiles).reduce((n,[dir,tiles])=>n+(dir===direction?0:tiles),0);
  const wanted=Math.max(existing,Math.floor(Number.isFinite(count)?count:existing));
  const goal=Math.min(Math.max(0,MAX_EXPANSION_TILES-usedElsewhere),wanted);
  if(!regenerate&&goal===existing)return {...unchanged,limit:goal<wanted};
  const locked=new Set([
    ...prior.lockedIds,
    ...world.propCues.map(c=>c.targetInstanceId),
    ...(world.secondaryCues??[]).flatMap(c=>c.targetInstanceId?[c.targetInstanceId]:[]),
    ...(world.cinematicCues??[]).flatMap(c=>[...(c.target.kind==='prop'?[c.target.id]:[]),...(c.propInstanceId?[c.propInstanceId]:[])]),
    ...(world.fantasyCues??[]).flatMap(c=>c.attachment?.kind==='prop'?[c.attachment.id]:[]),
    ...world.propInstances.flatMap(p=>p.parentId?[p.parentId]:[]),
  ]);
  const seam=prior.seams[direction]??getSeam(current,direction);
  const state:LocationAssembly={...prior,population:{...prior.population,...population},
    tiles:{...prior.tiles},seams:{...prior.seams,[direction]:seam}};
  const prefix=blockId(locationId,direction,0).replace('_0__','_');
  const removed=(id:string)=>regenerate&&id.startsWith(prefix)&&!locked.has(id);
  const loc:WorldLocationDef={...current,assembly:state,
    modules:(current.modules??[]).filter(m=>!removed(m.id)),
    stairs:(current.stairs??[]).filter(x=>!removed(x.stairId)),
    walkableAreas:(current.walkableAreas??[]).filter(x=>!removed(x.id)),
    productionRoutes:(current.productionRoutes??[]).filter(x=>!x.id.startsWith(prefix)),
  };
  const props=world.propInstances.filter(p=>p.locationId!==locationId||!removed(p.instanceId));
  const existingIds=new Set([...loc.modules!.map(m=>m.id),...props.map(p=>p.instanceId)]);
  const rotation=angles[direction];
  const longitudinal=direction==='north'||direction==='south';
  const sign=rotation===0||rotation===90?1:-1;
  const worldPoint=(x:number,y:number,z:number)=>longitudinal?v(seam.axis+sign*x,seam.y+y,seam.edge+sign*z)
    :v(seam.edge+sign*z,seam.y+y,seam.axis-sign*x);
  const rect=(x:number,z:number,w:number,d:number)=>{
    const a=worldPoint(x-w/2,0,z-d/2),b=worldPoint(x+w/2,0,z+d/2);
    return {minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x),minZ:Math.min(a.z,b.z),maxZ:Math.max(a.z,b.z)};
  };
  const hasRoad=loc.modules?.some(module=>module.material==='asphalt'&&module.role==='floor');
  const residential=prior.assetId==='housing'||prior.assetId==='countryside'||(hasRoad&&loc.environment?.theme==='rural');
  const isUrban=residential||prior.assetId==='urban'||prior.assetId==='downtown'||loc.environment?.theme==='urban'||hasRoad;
  const floating=Boolean(loc.environment?.hideBaseFloor);
  const roadWidth=prior.assetId==='countryside'?472:residential?520:780;
  const pathWidth=isUrban?roadWidth:floating?590:440;
  const offset=isUrban?roadWidth/2+90:0;
  let built=regenerate?0:existing,addedModules=0,addedProps=0,limit=goal<wanted;
  const put=(m:WorldModule)=>{
    if(existingIds.has(m.id))return;
    existingIds.add(m.id);loc.modules!.push(m);addedModules++;
  };
  const addProp=(p:WorldPropInstance)=>{
    if(existingIds.has(p.instanceId))return;
    existingIds.add(p.instanceId);props.push(p);addedProps++;
  };
  for(let i=built;i<goal;i++){
    const id=blockId(locationId,direction,i),start=i*BLOCK_LENGTH_CM,rand=numberHash(prior.seed+direction+i);
    const builds=isUrban?Math.min(2,Math.round(density(state.population,'buildings')*2.8)):0;
    const buildingIds=Array.from({length:builds},(_,index)=>{
      const list=residential?homes:urban;
      return list[(rand+i+index*2)%list.length];
    });
    if(loc.modules!.length+32+buildingIds.reduce((n,key)=>n+(building(key).location.modules?.length??0),0)>MAX_MODULES){limit=true;break;}
    const floor=(name:string,x:number,z:number,w:number,d:number,dy:number,material:WorldModule['material'],color:string,thickness=4)=>{
      const floorId=id+name;
      put({id:floorId,kind:'box',role:'floor',material,colorHex:color,solid:true,centerCm:worldPoint(x,dy-thickness/2,z),
        sizeCm:v(w,thickness,d),rotationDeg:v(0,rotation,0)});
      if(!loc.walkableAreas!.some(a=>a.id===floorId))
        loc.walkableAreas!.push({id:floorId,...rect(x,z,w,d),yCm:seam.y+dy});
    };
    floor('main',0,start+BLOCK_LENGTH_CM/2-(i===0?40:0),pathWidth,BLOCK_LENGTH_CM+(i===0?80:0),0,
      isUrban?'asphalt':floating?'stone':'soil',isUrban?'#677482':floating?'#767190':'#AA9673',floating?30:4);
    if(isUrban){
      floor('cross',0,start+2210,3900,345,0,'asphalt','#677482');
      for(const side of [-1,1]){
        // Separate sidewalks from the intersection. Crosswalks preserve a continuous route.
        floor('walk_'+side,side*offset,start+1040,180,2300,2,'concrete','#C5BDA9');
        floor('walk_end_'+side,side*offset,start+2470,180,360,2,'concrete','#C5BDA9');
        floor('walk_cross_'+side,side*offset,start+2240,180,290,.05,'concrete','#B6B8AC');
        for(let stripe=0;stripe<6;stripe++){
          put({id:id+'crossing_'+side+'_'+stripe,kind:'box',role:'detail',material:'concrete',colorHex:'#E9DCCC',
            centerCm:worldPoint(-pathWidth*.41+stripe*pathWidth*.164,.4,start+2010+side*65),
            sizeCm:v(24,1,140),rotationDeg:v(0,rotation,0)});
        }
      }
    }else{
      for(const side of [-1,1])floor('clearing_'+side,side*370,start+1310,420,800,0,floating?'stone':'grass',
        floating?'#8C819F':'#829267',floating?88:4);
    }
    for(const [index,key] of buildingIds.entries()){
      const stamp=building(key),source=stamp.location,side=index%2===0?-1:1;
      const homeWidth=Math.max(650,source.sizeCm.x*.42);
      const x=side*(pathWidth*.5+640+(key==='hotel'?180:0)+Math.min(400,source.sizeCm.z*.24));
      const z=start+950+(index>0?62:-35);
      // Doors (+Z) face the access lane. The outside apron connects the sidewalk to the existing entrance.
      const move=(p:Vec3Cm)=>worldPoint(x-side*p.z,p.y,z+side*p.x);
      for(const m of source.modules??[]){
        if(m.role==='floor'&&m.sizeCm.y<=4&&Math.abs(m.centerCm.z)>source.sizeCm.z*.4)continue;
        put({...m,id:id+'building_'+index+'_'+m.id,centerCm:move(m.centerCm),
          rotationDeg:v(m.rotationDeg?.x??0,(m.rotationDeg?.y??0)+rotation-side*90,m.rotationDeg?.z??0)});
      }
      const translateRect=(a:{minX:number;maxX:number;minZ:number;maxZ:number})=>{
        const A=move(v(a.minX,0,a.minZ)),B=move(v(a.maxX,0,a.maxZ));
        return {minX:Math.min(A.x,B.x),maxX:Math.max(A.x,B.x),minZ:Math.min(A.z,B.z),maxZ:Math.max(A.z,B.z)};
      };
      for(const area of source.walkableAreas??[]){
        const areaId=id+'building_'+index+'_'+area.id;
        if(!loc.walkableAreas!.some(a=>a.id===areaId))
          loc.walkableAreas!.push({...area,...translateRect(area),id:areaId,yCm:area.yCm+seam.y});
      }
      const sides=['north','east','south','west'] as const;
      for(const stair of source.stairs??[]){
        const stairId=id+'building_'+index+'_'+stair.stairId;
        if(!loc.stairs!.some(item=>item.stairId===stairId)){
          const dir=(sides.indexOf(stair.direction)+rotation/90-side+8)%4;
          loc.stairs!.push({...stair,...translateRect(stair),stairId,
            startYCm:stair.startYCm+seam.y,endYCm:stair.endYCm+seam.y,direction:sides[dir]});
        }
      }
      for(const prop of stamp.world.propInstances){
        if(prop.positionCm.z>source.sizeCm.z*.48)continue;
        addProp({...prop,instanceId:id+'building_'+index+'_'+prop.instanceId,locationId,positionCm:move(prop.positionCm),
          rotationDeg:v(0,rotation-side*90+(prop.rotationDeg?.y??0),0)});
      }
      floor('entry_'+index,side*(offset+310),z,625,Math.min(540,homeWidth*.62),2,'concrete','#C9C0AE');
    }
    const place=(name:string,propId:string,x:number,z:number,y=0,yaw=0)=>addProp({instanceId:id+name,propId,locationId,
      positionCm:worldPoint(x,y,z),rotationDeg:v(0,rotation+yaw,0)});
    for(let n=0;n<Math.round(density(state.population,'vegetation')*(floating?2:7));n++){
      const side=n%2===0?-1:1;
      place('tree_'+n,natureProps[(rand+n)%natureProps.length],side*(floating?368:isUrban?offset+300:457+n%3*155),
        start+(floating?1200+n*265:320+n*314),floating?0:1,n*67);
    }
    if(isUrban){
      for(let n=0;n<Math.round(density(state.population,'vehicles')*2);n++)
        place('car_'+n,vehicleProps[(rand+n)%vehicleProps.length],(n%2===0?-1:1)*(offset+180),
          start+350+n*1150,2,0);
      for(let n=0;n<Math.round(density(state.population,'props')*4);n++)place('street_'+n,
        ['prop_street_lamp','p25b_bench','p25b_hydrant','prop_fence_segment'][n],
        (n%2===0?-1:1)*(offset+112),start+270+n*455,2,0);
    }
    built=i+1;
  }
  if(built){
    const reach=built*BLOCK_LENGTH_CM;
    const seamWalk=isUrban?offset:0;
    for(const side of isUrban?[-1,1]:[1])loc.productionRoutes!.push({id:prefix+'ped_'+side,kind:'pedestrian',
      label:'Jalur perluasan '+direction,pointsCm:[worldPoint(side*seamWalk,2,-185),
        ...Array.from({length:built},(_,i)=>worldPoint(side*seamWalk,2,(i+1)*BLOCK_LENGTH_CM-60))]});
    if(isUrban)loc.productionRoutes!.push({id:prefix+'veh',kind:'vehicle',label:'Jalan perluasan '+direction,
      pointsCm:[worldPoint(pathWidth*.23,0,-185),worldPoint(pathWidth*.23,0,reach-50)]});
    const edge=rect(0,reach*.5,isUrban?6700:floating?1450:2200,reach+230);
    loc.bounds={minCm:v(Math.min(current.bounds.minCm.x,edge.minX),current.bounds.minCm.y,Math.min(current.bounds.minCm.z,edge.minZ)),
      maxCm:v(Math.max(current.bounds.maxCm.x,edge.maxX),Math.max(current.bounds.maxCm.y,isUrban?1800:seam.y+700),
        Math.max(current.bounds.maxCm.z,edge.maxZ))};
    loc.originCm=v(loc.bounds.minCm.x,loc.floorLevelCm,loc.bounds.minCm.z);
    loc.sizeCm=v(loc.bounds.maxCm.x-loc.originCm.x,loc.bounds.maxCm.y-loc.originCm.y,loc.bounds.maxCm.z-loc.originCm.z);
    const span=Math.max(loc.sizeCm.x,loc.sizeCm.z);
    const cx=loc.originCm.x+loc.sizeCm.x*.5,cz=loc.originCm.z+loc.sizeCm.z*.5;
    loc.cameraAnchors=[...(loc.cameraAnchors??[]).filter(a=>a.anchorId!==locationId+'__auto_establishing'),
      {anchorId:locationId+'__auto_establishing',label:'Perluasan · establishing',positionCm:v(cx-span*.48,Math.max(1100,span*.54),cz+span*.73),
        targetCm:v(cx,Math.max(70,loc.floorLevelCm+140),cz),verticalFovDeg:58}];
  }
  state.tiles[direction]=built;
  return {location:loc,world:{...world,locations:world.locations.map(l=>l.locationId===locationId?loc:l),propInstances:props},
    addedModules,addedProps,tiles:built,limit:limit||built<wanted};
}

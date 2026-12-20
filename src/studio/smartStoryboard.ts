import type {EpisodeWorldState,ShotCameraSpec3D,ShotCastPlacement3D,Vec3Cm,WorldLocationDef,WorldPropInstance} from '../types/productionLayout';
import type {StructuredCastInput,StructuredSceneInput,StructuredShotInput} from './episodeCastIntegration';
import {addCatalogBuilding,addLibraryEnvironment,applyLibrarySky,LIGHT_LIBRARY,type EnvironmentKey} from './worldLibrary';
import {addSpecialEnvironment} from './specialEnvironment';
import {addSmartWorld,WORLD_PRESETS,worldCameraFromAnchor,type SmartWorldPreset} from './smartWorldPresets';
import type {SpecialEnvironmentId} from './fantasyCatalog';
import {sanitizeFantasyCue} from './fantasyCatalog';
import {CREATURE_BY_ID,sanitizeCreatureLook} from './creatureCatalog';
import {resolveCreatureSize} from './creatureScale';
import {fitWorldProp,findWorldRoute} from './smartWorldPlacement';
import {createEmptyEpisodeWorldState,getResolvedPropDef,sanitizeEpisodeWorldState,validateRawWorldInput} from './worldEngine';
import {density,sanitizePopulation,WORLD_DIRECTIONS,type AssetSelector,type AutoLocationInput,type WorldAutoBuild,type WorldDirection} from './smartAssemblyTypes';
import {BLOCK_LENGTH_CM,expandWorldLocation} from './worldAutoExpansion';
import {resolveSmartAsset,type AssetResolution} from './smartAssetResolution';

type ExtCast=StructuredCastInput&{asset?:AssetSelector};
type ExtPlacement=ShotCastPlacement3D&{routeId?:string};
type ExtShot=StructuredShotInput&{cameraAnchorId?:string;castPlacements?:ExtPlacement[]};
type ExtScene=StructuredSceneInput&{shots:ExtShot[]};
type RawStoryboard=Record<string,unknown>&{cast?:ExtCast[];scenes?:ExtScene[];world?:EpisodeWorldState};
export interface AssemblyIssue {field:string;message:string;blocking?:boolean;code:string}
export interface AssemblyReport {
  resolutions:AssetResolution[];
  issues:AssemblyIssue[];
  locations:{locationId:string;beforeModules:number;modules:number;props:number;tiles:number;routeCount:number}[];
  animals:number;
  monsters:number;
  environmentNpc:number;
  estimatedPeakModules:number;
}
const v=(x:number,y:number,z:number):Vec3Cm=>({x,y,z});
const validPoint=(point:unknown):point is Vec3Cm=>{
  if(!point||typeof point!=='object')return false;
  const p=point as Vec3Cm;
  return [p.x,p.y,p.z].every(n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=100000);
};
const isLocationId=(id:unknown):id is string=>typeof id==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/.test(id);
const locationCategories=['environment','special-environment','building'] as const;
const propsCategories=['interior','exterior','story','vehicle','vegetation','road','environment-component'];
const keyOf=(q:AssetSelector)=>typeof q==='string'?q:q?.id;
const sceneLocation=(scene:ExtScene)=>scene.locationId??scene.world3DRef;
const cameraDefault=(index:number):ShotCameraSpec3D['shotType']=>index===0?'establishing':'wide';
const castRadius=(members:ExtCast[],ref:string,actorId?:string)=>{
  const member=members.find(c=>c?.castId===ref);
  const creature=sanitizeCreatureLook(member?.creature);
  if(!creature)return {radius:30,height:member?.heightCm??170};
  const size=resolveCreatureSize(creature,actorId).dimensions;
  return {radius:Math.max(size.x,size.z)*.5,height:size.y};
};

function materializeLocation(world:EpisodeWorldState,request:AutoLocationInput,assetId:string,category:string){
  const empty=createEmptyEpisodeWorldState();
  const template=category==='environment'?addLibraryEnvironment(empty,assetId as EnvironmentKey)
    :category==='special-environment'?addSpecialEnvironment(empty,assetId as SpecialEnvironmentId)
    :category==='building'?addCatalogBuilding(empty,assetId):addSmartWorld(empty,assetId as SmartWorldPreset);
  const source=template.location;
  const id=request.locationId;
  const rename=(name:string)=>name.startsWith(source.locationId)?id+name.slice(source.locationId.length):id+'__'+name;
  const loc:WorldLocationDef={...source,locationId:id,name:request.name||source.name,
    modules:source.modules?.map(m=>({...m,id:rename(m.id)})),
    productionRoutes:source.productionRoutes?.map(r=>({...r,id:rename(r.id)})),
    walkableAreas:source.walkableAreas?.map(a=>({...a,id:rename(a.id)})),
    stairs:source.stairs?.map(a=>({...a,stairId:rename(a.stairId)})),
    zones:source.zones?.map(z=>({...z,zoneId:rename(z.zoneId)})),
    openings:source.openings?.map(o=>({...o,openingId:rename(o.openingId),
      linkedPropInstanceId:o.linkedPropInstanceId?rename(o.linkedPropInstanceId):undefined})),
    cameraAnchors:source.cameraAnchors?.map(a=>({...a,anchorId:rename(a.anchorId)})),
    lightAnchors:source.lightAnchors?.map(a=>({...a,anchorId:rename(a.anchorId)})),
    assembly:{seed:typeof request.seed==='string'?request.seed.slice(0,120):id,assetId,tiles:{},seams:{},lockedIds:[],
      population:sanitizePopulation({...request.population,...(request.expansion===true?undefined:request.expansion?.population)})},
  };
  const props=template.world.propInstances.map(p=>({...p,instanceId:rename(p.instanceId),locationId:id,
    parentId:p.parentId?rename(p.parentId):undefined}));
  return {loc,world:{...world,defaultLocationId:world.defaultLocationId??id,locations:[...world.locations,loc],propInstances:[...world.propInstances,...props]}};
}

function requiredExpansion(loc:WorldLocationDef,scenes:ExtScene[],members:ExtCast[],request:AutoLocationInput){
  const option=request.expansion===true?{}:request.expansion;
  const points:Vec3Cm[]=(Array.isArray(request.props)?request.props:[])
    .flatMap(p=>validPoint(p?.positionCm)?[p.positionCm]:[]);
  let coverageRadius=0;
  for(const scene of scenes){
    for(const shot of scene.shots??[]){
      const camera=shot.cameraSpec;
      const placements=shot.castPlacements??[];
      for(const p of placements){
        if(!p)continue;
        const scale=castRadius(members,p.castId,p.actorId);
        coverageRadius=Math.max(coverageRadius,scale.radius,scale.height*.55);
        for(const point of [p.positionCm,...(p.pathWaypointsCm??[])]){
          if(!point)continue;
          const normalized=v(point.x,point.y??loc.floorLevelCm,point.z);
          if(validPoint(normalized))points.push(normalized);
        }
      }
      const target=camera?.targetCm;
      if(validPoint(target))points.push(target);
      for(const frame of camera?.keyframes??[])if(validPoint(frame.targetCm))points.push(frame.targetCm);
      if(validPoint(target)&&validPoint(camera?.positionCm)){
        const position=camera.positionCm;
        const distance=Math.min(Math.hypot(position.x-target.x,position.z-target.z),option?.viewDistanceCm??3600);
        const side=Math.min(2200,distance*Math.tan((camera.verticalFovDeg??45)*Math.PI/360)*(camera.aspect??9/16));
        const length=Math.hypot(position.x-target.x,position.z-target.z)||1;
        const dx=(position.z-target.z)/length*side,dz=(target.x-position.x)/length*side;
        points.push(v(target.x+dx,target.y,target.z+dz),v(target.x-dx,target.y,target.z-dz));
      }
      if((camera?.moveType==='follow'||camera?.moveType==='truck')&&!placements.some(p=>p?.pathWaypointsCm?.length)){
        const distance=Math.min(2500,(shot.durationSec??3)*95);
        const p=placements.find(p=>validPoint(p?.positionCm))?.positionCm;
        if(validPoint(p))points.push(v(p.x,p.y,p.z+distance));
      }
    }
  }
  const margin=Math.min(1950,Math.max(120,coverageRadius+180,Math.sqrt(members.length)*70));
  const {minCm:min,maxCm:max}=loc.bounds;
  const extra=(dir:WorldDirection)=>Math.max(0,...points.map(p=>({
    north:p.z+margin-max.z,south:min.z-p.z+margin,east:p.x+margin-max.x,west:min.x-p.x+margin,
  }[dir])));
  const direction=option?.direction&&WORLD_DIRECTIONS.includes(option.direction)?option.direction:'north';
  const manual=Math.max(0,Number.isFinite(option?.blocks)?Math.floor(option!.blocks!):0,
    Number.isFinite(option?.extentCm)?Math.ceil(option!.extentCm!/BLOCK_LENGTH_CM):0);
  return WORLD_DIRECTIONS.map(dir=>[dir,Math.max(dir===direction?manual:0,Math.ceil(extra(dir)/BLOCK_LENGTH_CM))] as const)
    .filter(([,blocks])=>blocks>0).sort((a,b)=>b[1]-a[1]);
}

function initialPoint(loc:WorldLocationDef){
  const pedestrian=loc.productionRoutes?.find(r=>r.kind==='pedestrian');
  if(pedestrian?.pointsCm.length)return pedestrian.pointsCm[0];
  const zone=loc.zones?.find(z=>z.kind==='living'||z.kind==='bedroom');
  return zone ? v((zone.minCm.x+zone.maxCm.x)/2,loc.floorLevelCm,(zone.minCm.z+zone.maxCm.z)/2)
    :v(loc.originCm.x+loc.sizeCm.x*.5,loc.floorLevelCm,loc.originCm.z+loc.sizeCm.z*.5);
}

function fillCamera(shot:ExtShot,loc:WorldLocationDef,members:ExtCast[],index:number):ShotCameraSpec3D|undefined{
  const spec=shot.cameraSpec??{};
  if(spec.positionCm||spec.keyframes?.length||spec.shotType==='pov'||spec.shotType==='ots')return shot.cameraSpec;
  const type=spec.shotType??cameraDefault(index)??'wide';
  const anchors=loc.cameraAnchors??[];
  const anchor=shot.cameraAnchorId?anchors.find(a=>a.anchorId===shot.cameraAnchorId||a.label===shot.cameraAnchorId)
    :type==='establishing'?anchors.find(a=>a.anchorId.endsWith('__auto_establishing'))??anchors.find(a=>/establishing/i.test(a.label??''))
    :loc.environment?.theme==='indoor'||loc.kind==='interior'?anchors.find(a=>!/establishing/i.test(a.label??'')):undefined;
  if(anchor)return {...worldCameraFromAnchor(anchor),shotType:type,...spec};
  const front=(shot.castPlacements??[]).find(p=>p?.visible!==false&&validPoint(p?.positionCm));
  const origin=front?.positionCm??initialPoint(loc);
  const size=front?castRadius(members,front.castId,front.actorId):{radius:75,height:165};
  const distance=type==='establishing'?Math.max(loc.sizeCm.x,loc.sizeCm.z)*.65
    :Math.max(360,size.height*2.25,size.radius*2.6);
  const centerY=origin.y??loc.floorLevelCm;
  const target=v(origin.x,centerY+size.height*.52,origin.z);
  const position=v(origin.x+distance*.49,centerY+distance*.52,origin.z+distance);
  return {shotType:type,moveType:'static',verticalFovDeg:type==='establishing'?54:41,positionCm:position,targetCm:target,
    farCm:Math.max(25000,distance*3),...spec};
}

export function compileSmartStoryboard(body:RawStoryboard):{body:RawStoryboard;report:AssemblyReport}|null{
  const recipe=body.world?.autoBuild as WorldAutoBuild|undefined;
  const requestedCast=Array.isArray(body.cast)?body.cast:[];
  if(!recipe&&!requestedCast.some(member=>member?.asset))return null;
  if(!Array.isArray(body.scenes)||!Array.isArray(body.cast))return null;
  const report:AssemblyReport={resolutions:[],issues:[],locations:[],animals:0,monsters:0,environmentNpc:0,estimatedPeakModules:0};
  const result:RawStoryboard=structuredClone(body);
  const scenes=result.scenes!,cast=result.cast!;
  let world=sanitizeEpisodeWorldState(result.world);
  const plan=(field:string,asset:AssetSelector,allowed:readonly string[])=>{
    const resolved=resolveSmartAsset(asset,allowed);
    report.resolutions.push(resolved.resolution);
    if(!resolved.item||resolved.resolution.match==='compatible'){
      const r=resolved.resolution;
      report.issues.push({field,code:!resolved.item?'assembly_missing_asset':'assembly_alternative',
        blocking:!resolved.item&&r.required,message:!resolved.item?'Aset belum tersedia: '+r.request
          :'Alternatif disetujui melalui allowAlternative: '+r.request+' → '+r.assetId});
    }
    return resolved.item;
  };
  for(const member of cast){
    if(!member||typeof member.name!=='string')continue;
    const name=member.name.trim().toLowerCase();
    if(!member.asset&&!member.creature&&!member.sourceCharacterId&&(name==='kibo'||name==='lumi')){
      member.kind='library';member.sourceCharacterId=name==='kibo'?'char-1797480322252-b4imh':'builtin-lumi-standar-utama';
    }else if(member.asset){
      const entry=plan('cast.'+(member.castId??member.name),member.asset,['animal','monster']);
      if(entry){member.kind='npc';member.creature={...member.creature,assetId:entry.id};}
    }else if(recipe&&member.kind!=='library'&&!member.sourceCharacterId&&!member.creature&&member.smartNpc===undefined)member.smartNpc=true;
    const creature=member.creature&&CREATURE_BY_ID.get(member.creature.assetId);
    if(creature?.category==='animal')report.animals++;
    if(creature?.category==='monster')report.monsters++;
  }
  if(recipe){
    if(!Array.isArray(recipe.locations)||recipe.locations.length>24)report.issues.push({field:'world.autoBuild.locations',
      message:'Auto Build memerlukan daftar maksimal 24 lokasi.',code:'assembly_invalid_locations',blocking:true});
    for(const issue of validateRawWorldInput(body.world).filter(i=>i.severity==='error')){
      report.issues.push({field:'world',code:issue.code,message:issue.message,blocking:true});
    }
  }
  const requestIds=new Set<string>();
  const recipeLocations=Array.isArray(recipe?.locations)?recipe.locations.slice(0,24):[];
  for(const request of recipeLocations){
    if(!isLocationId(request?.locationId)||requestIds.has(request.locationId)){
      report.issues.push({field:'world.autoBuild.locations',message:'Gunakan locationId unik yang valid.',code:'assembly_location_id',blocking:true});continue;
    }
    const id=request.locationId;
    requestIds.add(id);
    const field='world.autoBuild.locations.'+id;
    const related=scenes.filter(s=>s&&sceneLocation(s)===id);
    let loc=world.locations.find(l=>l.locationId===id);
    if(!loc){
      const requestedId=keyOf(request.asset);
      const stock=WORLD_PRESETS.find(([key])=>key===requestedId);
      const entry=stock?undefined:plan(field+'.asset',request.asset,locationCategories);
      if(!stock&&!entry)continue;
      if(stock)report.resolutions.push({request:stock[0],category:'world-template',assetId:stock[0],match:'id',alternatives:[],required:true});
      const built=materializeLocation(world,request,stock?.[0]??entry!.id,entry?.category??'world-template');
      world=built.world;loc=built.loc;
    }
    const beforeModules=loc.modules?.length??0;
    if(!loc.assembly?.locked){
      if(request.sky){
        const sky=plan(field+'.sky',request.sky,['sky']);
        if(sky)loc=applyLibrarySky(loc,sky.id);
      }
      if(request.lighting){
        const style=plan(field+'.lighting',request.lighting,['lighting']);
        const light=LIGHT_LIBRARY.find(row=>row[0]===style?.id);
        if(light)loc={...loc,lightingSpec:{...light[2]}};
      }
      world={...world,locations:world.locations.map(l=>l.locationId===id?loc!:l)};
      if(request.expansion){
        for(const [direction,blocks] of requiredExpansion(loc,related,cast,request)){
          const expanded=expandWorldLocation(world,id,direction,blocks);
          if(!expanded)continue;
          world=expanded.world;loc=expanded.location;
          if(expanded.limit){
            const options=request.expansion===true?undefined:request.expansion;
            const explicit=options?.direction??'north';
            const minimum=Math.max(options?.blocks??0,Math.ceil((options?.extentCm??0)/BLOCK_LENGTH_CM));
            report.issues.push({field:field+'.expansion',code:'assembly_budget',
              blocking:direction===explicit&&Number.isFinite(minimum)&&minimum>expanded.tiles,
              message:'Batas modul atau blok tercapai di '+loc.name+' ('+direction+').'});
          }
        }
      }
      const placed=new Set(world.propInstances.map(prop=>prop.instanceId));
      const pending=Array.isArray(request.props)?request.props.slice(0,160):[];
      for(const prop of pending){
        if(!isLocationId(prop?.instanceId)){
          report.issues.push({field:field+'.props',code:'assembly_prop_id',blocking:true,message:'instanceId properti tidak valid.'});continue;
        }
        if(placed.has(prop.instanceId)){
          const existing=world.propInstances.find(p=>p.instanceId===prop.instanceId);
          if(existing?.locationId!==id)report.issues.push({field:field+'.props.'+prop.instanceId,code:'assembly_duplicate_prop',blocking:true,
            message:'ID properti sudah digunakan di lokasi lain.'});
          continue;
        }
        const entry=plan(field+'.props.'+prop.instanceId,prop.asset,propsCategories);
        const propId=entry&&'reference' in entry?entry.reference:undefined;
        const def=propId&&getResolvedPropDef(world,propId);
        if(!entry)continue;
        if(!def||!propId){
          report.issues.push({field:field+'.props.'+prop.instanceId,code:'assembly_catalog_integrity',
            blocking:true,message:'Definisi properti permanen tidak ditemukan untuk '+entry.id+'.'});
          continue;
        }
        const instance:WorldPropInstance={propId,instanceId:prop.instanceId,locationId:id,
          positionCm:validPoint(prop.positionCm)?prop.positionCm:initialPoint(loc),
          rotationDeg:validPoint(prop.rotationDeg)?prop.rotationDeg:undefined,name:entry?.label};
        const placement=fitWorldProp(world,loc,def,instance,{gridCm:10,surfaceId:prop.surfaceId,
          relocate:prop.relocate===true||!prop.positionCm});
        if(!placement.ok){
          report.issues.push({field:field+'.props.'+prop.instanceId,code:'assembly_collision',
            blocking:typeof prop.asset==='object'&&prop.asset.required!==false||typeof prop.asset==='string',
            message:'Penempatan '+instance.name+' gagal. '+placement.reason});continue;
        }
        placed.add(prop.instanceId);world={...world,propInstances:[...world.propInstances,placement.instance]};
      }
      for(const [index,effect] of (Array.isArray(request.effects)?request.effects.slice(0,32):[]).entries()){
        const entry=plan(field+'.effects.'+index,effect?.asset,['weather','vfx']);
        if(!entry)continue;
        const effectId=effect.id??id+'_effect_'+index;
        const cue=sanitizeFantasyCue({...effect,id:effectId,presetId:entry.id,locationId:id});
        if(cue&&!world.fantasyCues?.some(f=>f.id===cue.id))world={...world,fantasyCues:[...(world.fantasyCues??[]),cue]};
      }
    }
    const population=sanitizePopulation({...loc.assembly?.population,...request.population});
    const npcCount=population.npc===undefined?0:Math.round(6*density(population,'npc'));
    const background:ExtCast[]=[];
    for(let n=0;n<npcCount;n++){
      const castId=id+'__background_'+(n+1);
      const functionId=loc.assembly?.assetId??'';
      const functionProfile=/school|university/.test(functionId)?{context:'school',roles:[['Siswa','student'],['Guru','teacher']]}:
        /hospital|clinic/.test(functionId)?{context:'hospital',roles:[['Perawat','nurse'],['Pasien','citizen']]}:
        /market|retail/.test(functionId)?{context:'casual',roles:[['Pedagang','citizen'],['Pengunjung','citizen']]}:
        {context:'outdoor',roles:[['Warga','citizen'],['Pengunjung','citizen']]};
      const [label,profession]=functionProfile.roles[n%2];
      if(cast.filter(c=>c?.smartNpc).length>=44)break;
      const member:ExtCast={castId,name:loc.name+' · '+label+' '+(n+1),role:'Pemeran latar',
        profession,environment:functionProfile.context,age:profession==='student'?'17':'32',
        gender:n%2?'perempuan':'laki-laki',kind:'npc',smartNpc:true};
      if(!cast.some(c=>c?.castId===castId))cast.push(member);
      background.push(member);report.environmentNpc++;
    }
    const priorPositions=new Map<string,Vec3Cm>();
    for(const scene of related){
      scene.locationId=id;
      scene.shots=Array.isArray(scene.shots)?scene.shots:[];
      for(const [index,shot] of scene.shots.entries()){
        if(!shot)continue;
        const manual=Array.isArray(shot.castPlacements)?shot.castPlacements.filter(Boolean):[];
        const refs=Array.isArray(shot.castRefs)?shot.castRefs:scene.castIds??[];
        const anchor=initialPoint(loc);
        const incoming=refs.filter(ref=>!manual.some(p=>p.castId===ref));
        const present=new Set([...refs,...manual.map(p=>p.castId)]);
        const placements=[...manual,...incoming.map((ref):ExtPlacement=>({castId:ref}))];
        const points=(loc.productionRoutes??[]).flatMap(r=>r.kind==='pedestrian'?r.pointsCm:[]);
        for(const [slot,bg] of background.entries()){
          if(present.has(bg.castId!)||!points.length)continue;
          const activity=['walk_slow','look_turn','talk','carry','hold_phone','type_phone','nod','eat'][slot%8];
          const route=loc.productionRoutes?.filter(r=>r.kind==='pedestrian'&&r.pointsCm.length>1);
          const lane=route?.[slot%route.length]?.pointsCm;
          const p=lane?.at(-1)??points[Math.max(0,points.length-1-slot%points.length)];
          const start=priorPositions.get(bg.castId!)??v(p.x+(slot%2?48:-48),p.y,p.z+slot*23);
          const destination=lane?.at(index%2===0?-2:-1);
          const distance=destination?Math.hypot(destination.x-start.x,destination.z-start.z):0;
          const step=Math.min(1,Math.max(1,(shot.durationSec??3)*56)/Math.max(distance,1));
          const next=destination?v(start.x+(destination.x-start.x)*step,destination.y,start.z+(destination.z-start.z)*step):start;
          placements.push({castId:bg.castId!,positionCm:start,motionId:activity,
            ...(activity==='walk_slow'&&distance>10?{pathWaypointsCm:[start,next]}:{})});
          present.add(bg.castId!);
        }
        shot.castPlacements=placements.map((placement,idx)=>{
          const aid=placement.actorId??placement.castId;
          const prev=priorPositions.get(aid);
          const size=castRadius(cast,placement.castId,aid);
          // Reuse the preceding end point unless an authored pose starts a new path.
          const start=placement.positionCm??prev??v(anchor.x+(idx%3)*Math.max(90,size.radius*1.45),anchor.y,anchor.z+Math.floor(idx/3)*105);
          const position={...start,y:start.y??loc!.floorLevelCm};
          const route=placement.routeId?loc!.productionRoutes?.find(r=>r.id===placement.routeId||r.label===placement.routeId):undefined;
          if(placement.routeId&&!route)report.issues.push({field:'shot.'+shot.id+'.routeId',code:'assembly_route',blocking:true,
            message:'Jalur tidak ditemukan: '+placement.routeId});
          const path=placement.pathWaypointsCm??route?.pointsCm;
          const outside=request.expansion&&[position,...(path??[])].some(point=>
            point.x<loc!.bounds.minCm.x||point.x>loc!.bounds.maxCm.x||
            point.z<loc!.bounds.minCm.z||point.z>loc!.bounds.maxCm.z);
          if(outside)report.issues.push({field:'shot.'+shot.id+'.'+aid,code:'assembly_outside_world',blocking:true,
            message:'Titik pemeran tersebut berada di luar denah '+loc!.name+'.'});
          const point=path?.at(-1);
          if(point)priorPositions.set(aid,v(point.x,point.y??position.y,point.z));
          else priorPositions.set(aid,position);
          if(path&&path.length>1&&size.radius<100){
            const end=priorPositions.get(aid)!;
            if(!findWorldRoute(world,loc!,position,end,scene.id))
              report.issues.push({field:'shot.'+shot.id+'.'+aid+'.pathWaypointsCm',code:'assembly_path_clearance',
                message:'Rute perlu diperiksa untuk '+aid+' di '+loc!.name+'.'});
          }
          return {...placement,positionCm:position,...(path?{pathWaypointsCm:path}:{})};
        });
        shot.castRefs=[...present];
        if(recipe?.autoCamera!==false){
          if(shot.cameraAnchorId&&!loc.cameraAnchors?.some(a=>a.anchorId===shot.cameraAnchorId||a.label===shot.cameraAnchorId))
            report.issues.push({field:'shot.'+shot.id+'.cameraAnchorId',code:'assembly_camera_anchor',
              message:'Anchor kamera tidak tersedia. Kamera otomatis digunakan untuk '+shot.title+'.'});
          shot.cameraSpec=fillCamera(shot,loc,cast,index);
        }
      }
    }
    const modules=loc.modules?.length??0;
    report.estimatedPeakModules=Math.max(report.estimatedPeakModules,modules);
    report.locations.push({locationId:id,beforeModules,modules,props:world.propInstances.filter(p=>p.locationId===id).length,
      tiles:Object.values(loc.assembly?.tiles??{}).reduce((a,b)=>a+(b??0),0),routeCount:loc.productionRoutes?.length??0});
  }
  result.world=world;
  return {body:result,report};
}

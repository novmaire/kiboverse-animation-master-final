import {WORLD_LIBRARY,addLibraryEnvironment} from '../src/studio/worldLibrary';
import {CREATURE_BY_ID} from '../src/studio/creatureCatalog';
import {sanitizeFantasyCue,type SpecialEnvironmentId} from '../src/studio/fantasyCatalog';
import {addSpecialEnvironment} from '../src/studio/specialEnvironment';
import {createEmptyEpisodeWorldState} from '../src/studio/worldEngine';
import {xyz as v} from '../src/studio/worldExtensionGeometry';
import type {Vec3Cm,WorldLocationDef} from '../src/types/productionLayout';

const heroes=[
  {castId:'kibo',name:'Kibo',kind:'library',sourceCharacterId:'char-1797480322252-b4imh'},
  {castId:'lumi',name:'Lumi',kind:'library',sourceCharacterId:'builtin-lumi-standar-utama'},
];
const camera=(positionCm:Vec3Cm,target:Vec3Cm,verticalFovDeg=42)=>{
  const targetCm=v(positionCm.x+(target.x-positionCm.x)*.5,positionCm.y+(target.y-positionCm.y)*.5,positionCm.z+(target.z-positionCm.z)*.5);
  return {shotType:'wide',moveType:'static',aspect:4/3,verticalFovDeg,positionCm,targetCm};
};

const studio:WorldLocationDef={locationId:'creature-stage',name:'Panggung makhluk',kind:'exterior',
  originCm:v(-1500,0,-1500),sizeCm:v(3000,1250,3000),axes:{right:'+X',up:'+Y',forward:'+Z'},
  bounds:{minCm:v(-1500,-10,-1500),maxCm:v(1500,1250,1500)},facingDeg:0,
  floorLevelCm:0,wallThicknessCm:0,floorTextureKind:'none',
  palette:{floorHex:'#869593',groundHex:'#869593',skyHex:'#BACBD4',fogHex:'#B4C7CC'},
  environment:{theme:'rural',finiteGround:true,fogRangeCm:[950,4200]}};

export function fantasyFixture(category:string){
  const demo=category==='demo';
  let world=createEmptyEpisodeWorldState();
  world={...world,locations:[studio],defaultLocationId:studio.locationId,fantasyCues:[]};
  const entries=demo?[{id:'demo',label:'Gerakan makhluk, hujan dan VFX',category}]:
    WORLD_LIBRARY.filter(asset=>asset.collection&&asset.category===category);
  const creatures=demo?['cat-tabby','slime','bird-parrot'].map(id=>CREATURE_BY_ID.get(id)!):
    entries.flatMap(item=>{const spec=CREATURE_BY_ID.get(item.id);return spec?[spec]:[];});
  const cast=[...heroes,...creatures.map(spec=>({castId:spec.id,name:spec.name,role:'Pemeran',
    kind:'npc',creature:{assetId:spec.id}}))];
  const exterior=category==='weather'||demo?addLibraryEnvironment(world,'woodland'):null;
  if(exterior)world=exterior.world;
  const scenes=entries.map(({id,label},index)=>{
    let location:WorldLocationDef=exterior?.location??studio;
    let framing=camera(v(140,155,355),v(0,91,0),48);
    const spec=CREATURE_BY_ID.get(id);
    const hidden=heroes.map(c=>({castId:c.castId,visible:false,positionCm:v(0,0,0)}));
    const placements:Array<Record<string,unknown>>=[...hidden];
    if(spec){
      const [w,h,d]=spec.dimensionsCm;
      const width=Math.max(w,d*.88,h*1.1);
      const altitude=['fly','hover','swim'].includes(spec.naturalMotion)?h*.30:0;
      placements.push({castId:id,positionCm:v(0,altitude,0),visible:true,yawDeg:0,
        creatureMotion:spec.naturalMotion,creatureExpression:index%4===0?'happy':'neutral'});
      framing=camera(v(width*1.04,h*.83+altitude+width*.45,width*1.52),v(0,h*.53+altitude,0),44);
    }
    if(category==='special-environment'){
      const result=addSpecialEnvironment(world,id as SpecialEnvironmentId);
      world=result.world;location=result.location;
      const a=location.cameraAnchors![0];
      framing=camera(a.positionCm,a.targetCm!,a.verticalFovDeg);
      for(const [i,p] of placements.entries())Object.assign(p,{visible:true,positionCm:v(i===0?-85:110,0,750)});
    }
    if(category==='weather'||demo){
      framing=camera(v(230,212,550),v(0,110,-70),53);
      if(!demo)Object.assign(placements[0],{visible:true,positionCm:v(34,0,-35)});
    }
    if(demo){
      placements.push(
        {castId:'cat-tabby',visible:true,positionCm:v(-142,0,68),creatureMotion:'walk',
          pathWaypointsCm:[{...v(-142,0,68),timeSec:0},{...v(95,0,95),timeSec:3.25}]},
        {castId:'slime',visible:true,positionCm:v(108,0,-74),creatureMotion:'hop',creatureExpression:'happy'},
        {castId:'bird-parrot',visible:true,positionCm:v(-22,165,15),creatureMotion:'fly',
          pathWaypointsCm:[{...v(-22,165,15),timeSec:0},{...v(145,188,-54),timeSec:3.25}]});
    }
    const shotId='shot_'+id;
    if(category==='weather'||category==='vfx'||demo){
      const selection=demo?['rain','magic-particles','portal']:[id];
      for(const item of selection){
        const weather=category==='weather'||item==='rain';
        const cue=sanitizeFantasyCue({id:'cue_'+item,presetId:item,locationId:location.locationId,shotId,
          startSec:0,durationSec:3.6,density:weather?220:104,sizeCm:weather?880:178,intensity:1.45,
          positionCm:weather?v(0,195,90):demo?(item==='portal'?v(-167,80,-200):v(0,69,0)):
            v(0,item==='portal'||item==='light-flash'?100:32,0),
          ...(demo&&item==='magic-particles'?{attachment:{kind:'actor',id:'cat-tabby'}}:{}),
        });
        if(cue)world.fantasyCues!.push(cue);
      }
    }
    const refs=placements.map(p=>String(p.castId));
    const dark=category==='vfx'||['lightning','thunderstorm'].includes(id);
    return {id:'scene_'+id,title:label,castIds:refs,locationId:location.locationId,
      shots:[{id:shotId,title:label,durationSec:3.6,castRefs:refs,castPlacements:placements,cameraSpec:framing,
        lightingSpec:{profileId:dark?'malam_misteri':category==='weather'?'mendung':'siang_outdoor',
          keyAzimuthDeg:52,keyElevationDeg:43,exposure:dark?.92:.96},
      }]};
  });
  return {
    storyboard:{schema:'kiboverse-structured-storyboard-v2',episodeId:'creature_fantasy_evidence',
      episodeTitle:'KIBOVERSE · Creature, Weather & Fantasy',genre:'Fantasi',cast,scenes,world},
    frames:demo?Array.from({length:24},(_,i)=>['demo-'+i,.12+i*.14] as const):
      entries.map(({id},i)=>[id,i*3.6+(['lightning','thunderstorm'].includes(id)?.54:.88)] as const),
    labels:Object.fromEntries(entries.map(({id,label})=>[id,label])),
  };
}

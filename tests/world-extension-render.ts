import {captureWorldStoryboard} from './world-library-render';
import {WORLD_EXTENSION_LIBRARY,addCatalogBuilding} from '../src/studio/worldLibrary';
import {createEmptyEpisodeWorldState,getResolvedPropDef} from '../src/studio/worldEngine';
import {xyz} from '../src/studio/worldExtensionGeometry';
import type {WorldLocationDef,Vec3Cm} from '../src/types/productionLayout';

const cast=[
  {castId:'kibo',name:'Kibo',kind:'library',sourceCharacterId:'char-1797480322252-b4imh'},
  {castId:'lumi',name:'Lumi',kind:'library',sourceCharacterId:'builtin-lumi-standar-utama'},
];
const nearTarget=(p:Vec3Cm,t:Vec3Cm)=>xyz(p.x+(t.x-p.x)*.24,p.y+(t.y-p.y)*.24,p.z+(t.z-p.z)*.24);
async function captureExtension(category:string,selected:string[]=[]){
  let world=createEmptyEpisodeWorldState();
  const assets=WORLD_EXTENSION_LIBRARY.filter(asset=>asset.category===category);
  const scenes=assets.map((asset,index)=>{
    let locationId:string,position:Vec3Cm,target:Vec3Cm,fov=46;
    if(category==='building'){
      const result=addCatalogBuilding(world,asset.id);
      world=result.world;locationId=result.location.locationId;
      const structure=result.location.modules!.filter(m=>m.role==='roof'||m.role==='wall'||m.role==='facade');
      const h=Math.max(...structure.map(m=>m.centerCm.y+m.sizeCm.y/2));
      const siz=result.location.sizeCm;
      const extent=Math.max(siz.x*.66,siz.z*.62,h);
      const rise=asset.id==='skyscraper'?h*.69:siz.z*.32;
      position=xyz(-extent*.94,rise,extent*1.35);
      if(asset.id==='railway-station'||asset.id==='airport')position=xyz(-extent*.99,siz.z*.35,-extent*1.57);
      target=xyz(0,h*.39,asset.id==='fuel-station'?306:asset.id==='railway-station'?-473:asset.id==='airport'?-250:130);
      fov=asset.id==='skyscraper'?51:49;
    }else{
      const def=getResolvedPropDef(world,asset.propId!)!;
      const {x:w,y:h,z:d}=def.dimensionsCm;
      const extent=Math.max(w,d,h);
      const ground=Math.max(250,extent*3.2);
      locationId='studio_extension_'+asset.id;
      const loc:WorldLocationDef={locationId,name:asset.label,kind:'exterior',
        originCm:xyz(-ground/2,0,-ground/2),sizeCm:xyz(ground,Math.max(220,h*3),ground),axes:{right:'+X',up:'+Y',forward:'+Z'},
        bounds:{minCm:xyz(-ground/2,-5,-ground/2),maxCm:xyz(ground/2,h*3+40,ground/2)},facingDeg:0,
        floorLevelCm:0,wallThicknessCm:0,floorTextureKind:h>110?'concrete':'none',
        palette:{floorHex:'#C6C2B8',groundHex:'#C6C2B8',skyHex:'#B2C4CE'},
        environment:{theme:'urban',finiteGround:true,fogRangeCm:[Math.max(4500,extent*7),Math.max(6500,extent*9)]}};
      world={...world,locations:[...world.locations,loc],propInstances:[...world.propInstances,{
        propId:asset.propId!,instanceId:locationId+'_1',locationId,positionCm:xyz(0,0,0),
        initialState:{openRatio:asset.id==='handheld-umbrella'?0:asset.id==='smartphone'?.36:.64,slideRatio:.22,
          custom:{cabinCutaway:['passenger-plane'].includes(asset.id),liftRatio:.22,stepRatio:.15,doorRatio:.35,rotorDeg:14}},
      }]};
      const pad=Math.max(23,extent);
      position=xyz(pad*(d>w*1.5?.97:.85),h*.56+pad*(category==='story'?.98:.43),pad*(d>w*1.5?.96:1.13));
      target=xyz(0,h*.43,0);fov=category==='story'?43:48;
    }
    return {id:'scene_'+index,title:asset.label,castIds:cast.map(p=>p.castId),locationId,
      shots:[{id:asset.id,title:asset.label,durationSec:3,castRefs:cast.map(p=>p.castId),
        castPlacements:cast.map(p=>({castId:p.castId,visible:false,motionId:'idle',positionCm:xyz(0,0,0)})),
        cameraSpec:{shotType:'wide',moveType:'static',aspect:4/3,verticalFovDeg:fov,positionCm:position,targetCm:nearTarget(position,target)},
        lightingSpec:{profileId:'siang_outdoor',keyAzimuthDeg:55,keyElevationDeg:51,exposure:.99},
      }]};
  });
  const fixture={schema:'kiboverse-structured-storyboard-v2',episodeId:'p25b_extension_review',episodeTitle:'P2.5B Extension',
    genre:'Petualangan',cast,scenes,world};
  const result=await captureWorldStoryboard(fixture,assets.map(({id},i)=>[id,i*3+1]),selected,{width:560,height:420});
  return {...result,labels:Object.fromEntries(assets.map(({id,label})=>[id,label]))};
}
Object.assign(window,{captureExtension});

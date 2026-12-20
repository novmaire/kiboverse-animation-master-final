import {CREATURES,CREATURE_SCALE_PRESETS} from '../src/studio/creatureCatalog';
import {resolveCreatureSize} from '../src/studio/creatureScale';
import {createEmptyEpisodeWorldState} from '../src/studio/worldEngine';
import type {WorldLocationDef} from '../src/types/productionLayout';
import {xyz as v} from '../src/studio/worldExtensionGeometry';

const heroes=[
  {castId:'kibo',name:'Kibo',kind:'library',sourceCharacterId:'char-1797480322252-b4imh'},
  {castId:'lumi',name:'Lumi',kind:'library',sourceCharacterId:'builtin-lumi-standar-utama'},
];
const light={profileId:'siang_outdoor',keyAzimuthDeg:40,keyElevationDeg:51,keyIntensity:2.2,
  fillIntensity:.90,ambientIntensity:.66,exposure:.99,shadowRadius:3};
const night={profileId:'malam_misteri',keyAzimuthDeg:28,keyElevationDeg:31,keyIntensity:2.0,keyColorHex:'#9babd9',
  rimIntensity:1.72,rimColorHex:'#b48068',ambientIntensity:.37,fillIntensity:1.22,exposure:1.05,shadowRadius:3};

export function monsterRefinementFixture(category:string){
  const scaled=category==='scale',dark=category==='cinematic';
  const stage:WorldLocationDef={locationId:'monster-refinement-stage',name:'Panggung pembandingan',kind:'exterior',
    originCm:v(-12000,0,-12000),sizeCm:v(24000,12000,24000),axes:{right:'+X',up:'+Y',forward:'+Z'},
    bounds:{minCm:v(-12000,-1,-12000),maxCm:v(12000,12000,12000)},facingDeg:0,
    floorLevelCm:0,wallThicknessCm:0,floorTextureKind:'none',
    palette:{floorHex:dark?'#454152':'#a3a09c',groundHex:dark?'#454152':'#a3a09c',
      skyHex:dark?'#1c1c33':'#c1c9d3',fogHex:dark?'#363b59':'#b8c3cd'},
    environment:{theme:'rural',fogRangeCm:[12400,35000]}};
  const entries=scaled?CREATURES.filter(spec=>spec.id==='cat-tabby'||spec.id==='shadow-being').flatMap(
    spec=>Object.entries(CREATURE_SCALE_PRESETS).map(([name,scale])=>({spec,id:spec.id+'-'+name.toLowerCase(),name,scale})))
    :CREATURES.filter(spec=>spec.category==='monster').map(spec=>({spec,id:spec.id,name:spec.name,scale:1}));
  const labels:Record<string,string>={};
  const cast=[...heroes,...entries.map(({spec,id,name,scale})=>({castId:id,name,kind:'npc',creature:{assetId:spec.id,scale}}))];
  const scenes=entries.map(({spec,id,name,scale},i)=>{
    const size=resolveCreatureSize({assetId:spec.id,scale}).dimensions;
    const apparentHeight=id==='mimic'?size.y*1.55:Math.max(scaled?205:0,size.y);
    const r=Math.max(size.x*.76,size.z*.72,apparentHeight*.93)*(id==='mimic'?1.12:1);
    const offset=scaled?Math.max(48,size.x*.62):0;
    const altitude=!scaled&&spec.naturalMotion==='hover'?size.y*.09:0;
    const target=v(-offset*.32,apparentHeight*.50+altitude,0);
    const cameraPosition=v(r*(scaled?.37:dark?-.91:.74),target.y+r*.42,r*(scaled?1.98:1.67));
    const refs=[id,'kibo','lumi'];
    labels[id]=scaled?name+' · '+spec.name+' · '+Math.round(size.y)+' cm':spec.name;
    return {id:'scene_'+id,title:labels[id],locationId:stage.locationId,castIds:refs,shots:[{
      id:'shot_'+id,title:labels[id],durationSec:3,castRefs:refs,
      castPlacements:[
        {castId:id,visible:true,positionCm:v(offset*.34,altitude,0),yawDeg:dark?19:0,
          creatureMotion:scaled?'idle':spec.naturalMotion,creatureExpression:scaled?'alert':i%3===1?'angry':'threatening'},
        {castId:'kibo',visible:scaled,positionCm:v(-offset-26,0,27),yawDeg:4,motionId:'idle'},
        {castId:'lumi',visible:false,positionCm:v(0,0,0)}],
      cameraSpec:{shotType:'wide',moveType:'static',positionCm:cameraPosition,targetCm:target,
        verticalFovDeg:scaled?42:40,aspect:4/3,farCm:36000},
      lightingSpec:dark?night:light,
    }]};
  });
  return {storyboard:{schema:'kiboverse-structured-storyboard-v2',episodeId:'monster_refinement',
    episodeTitle:'Monster Refinement & Creature Scale',genre:'Fantasi gelap',cast,scenes,
    world:{...createEmptyEpisodeWorldState(),locations:[stage],defaultLocationId:stage.locationId}},
    frames:entries.map(({id},i)=>[id,i*3+.83] as const),labels};
}

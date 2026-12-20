import {writeFileSync} from 'node:fs';
import {addLibraryBuilding} from '../src/studio/worldLibraryBuildings.ts';
import {addLibraryEnvironment,applyLibrarySky,LIGHT_LIBRARY} from '../src/studio/worldLibrary.ts';
import {worldCameraFromAnchor} from '../src/studio/smartWorldPresets.ts';
import {createEmptyEpisodeWorldState} from '../src/studio/worldEngine.ts';

let world=createEmptyEpisodeWorldState();
const v=(x,y,z)=>({x,y,z});
const scenes=[];
const cast=[
  {castId:'kibo',name:'Kibo',kind:'library',sourceCharacterId:'char-1797480322252-b4imh'},
  {castId:'lumi',name:'Lumi',kind:'library',sourceCharacterId:'builtin-lumi-standar-utama'},
];
const castRefs=cast.map(c=>c.castId);
function use(result,sky,lighting){
  const location=applyLibrarySky(result.location,sky);
  location.lightingSpec=LIGHT_LIBRARY.find(item=>item[0]===lighting)[2];
  world={...result.world,locations:result.world.locations.map(l=>l.locationId===location.locationId?location:l)};
  return location;
}
function shot(location,id,title,cameraSpec,positions,lightingSpec){
  const castPlacements=cast.map((member,index)=>({castId:member.castId,positionCm:positions[index],
    visible:true,motionId:'idle',yawDeg:index===0?16:-15}));
  return {id,title,durationSec:3,castRefs,castPlacements,cameraSpec,lightingSpec};
}
function building(id,title,sky='clear',light='day-balanced'){
  const loc=use(addLibraryBuilding(world,id),sky,light);
  const anchor=loc.cameraAnchors[0],camera=worldCameraFromAnchor(anchor);
  const front=anchor.targetCm.z;
  return {loc,shot:shot(loc,id,title,camera,[v(-57,0,front+232),v(82,0,front+291)])};
}
for(const [id,title] of [['modern-house','Rumah modern'],['school','Sekolah'],['hospital','Rumah sakit']]){
  const result=building(id,title);
  const loc=result.loc;
  const shots=[result.shot];
  if(id==='hospital'){
    const camera={shotType:'wide',moveType:'static',aspect:9/16,verticalFovDeg:65,
      positionCm:v(760,170,-175),targetCm:v(786,105,-570)};
    shots.push(shot(loc,'patient-room','Interior rumah sakit',camera,[v(700,0,-657),v(788,0,-601)],
      LIGHT_LIBRARY.find(p=>p[0]==='clinical')[2]));
  }
  scenes.push({id,title,locationId:loc.locationId,castIds:castRefs,shots});
}
{
  const loc=use(addLibraryEnvironment(world,'urban'),'clear','morning-warm');
  const camera={shotType:'establishing',moveType:'truck',aspect:9/16,verticalFovDeg:52,
    positionCm:v(-63,323,1810),targetCm:v(-24,94,-860),endPositionCm:v(-37,323,1740)};
  scenes.push({id:'city',title:'Jalan perkotaan',locationId:loc.locationId,castIds:castRefs,
    shots:[shot(loc,'city','Jalan perkotaan',camera,[v(-103,0,1070),v(27,0,1029)])]});
}
{
  const loc=use(addLibraryEnvironment(world,'woodland'),'mist','cool-overcast');
  const camera={shotType:'wide',moveType:'static',aspect:9/16,verticalFovDeg:47,
    positionCm:v(37,213,676),targetCm:v(0,111,-90)};
  scenes.push({id:'woods',title:'Hutan',locationId:loc.locationId,castIds:castRefs,
    shots:[shot(loc,'woodland','Hutan',camera,[v(-66,0,94),v(68,0,75)])]});
}
const payload={schema:'kiboverse-structured-storyboard-v2',episodeId:'ep_world_library_review',episodeTitle:'Review P2.5B',
  genre:'Petualangan',cast,scenes,world};
writeFileSync('docs/p2.5b/storyboard-review.json',JSON.stringify(payload,null,2)+'\n');

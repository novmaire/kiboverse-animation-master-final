import {writeFileSync} from 'node:fs';
import {addSmartWorld,worldCameraFromAnchor} from '../src/studio/smartWorldPresets.ts';
import {findWorldRoute} from '../src/studio/smartWorldPlacement.ts';
import {createEmptyEpisodeWorldState} from '../src/studio/worldEngine.ts';

let world=createEmptyEpisodeWorldState();
const scenes=[];
const heroIds=['kibo','lumi'];
const pos=(x,y,z)=>({x,y,z});
for(const [preset, positions] of [
  ['house',[
    [pos(-178,0,731),pos(-37,0,706)],
    [pos(-344,4,22),pos(-211,4,21)],
    [pos(168,4,-73),pos(299,4,-22)],
  ]],
  ['city',[
    [pos(-103,0,1090),pos(27,0,1035)],
  ]],
  ['sky',[
    [pos(-50,0,118),pos(48,0,87)],
    [pos(-56,0,23),pos(52,0,28)],
  ]],
]){
  const built=addSmartWorld(world,preset);
  world=built.world;
  const loc=built.location;
  const shots=positions.map((castPositions,index)=>{
    const anchor=loc.cameraAnchors[index];
    const cameraSpec=worldCameraFromAnchor(anchor);
    const shotId=preset+'_'+index;
    if(preset==='city'){
      // Portrait establishing camera moves along the street without scaling the cast.
      cameraSpec.moveType='truck';cameraSpec.endPositionCm=pos(-94,389,1580);
    }
    const castPlacements=heroIds.map((castId,i)=>({castId,visible:true,positionCm:castPositions[i],
      yawDeg:preset==='house'&&index===1?20:preset==='house'&&index===2?-22:15,
      motionId:index===1&&preset==='sky'&&i===0?'walk':'idle'}));
    if(preset==='sky'&&index===1){
      const route=findWorldRoute(world,loc,castPlacements[0].positionCm,pos(-50,0,-120));
      if(!route)throw Error('Route fixture is blocked');
      castPlacements[0].pathWaypointsCm=route;
    }
    const lightingSpec=preset==='house'&&index>0
      ? {profileId:'interior_siang',ambientIntensity:.58,fillIntensity:1.15,exposure:1.05}
      : undefined;
    return {id:shotId,title:anchor.label,durationSec:3,castRefs:heroIds,castPlacements,cameraSpec,lightingSpec};
  });
  scenes.push({id:preset,title:loc.name,locationId:loc.locationId,castIds:heroIds,shots});
}

const cast=[
  {castId:'kibo',name:'Kibo',kind:'library',sourceCharacterId:'char-1797480322252-b4imh'},
  {castId:'lumi',name:'Lumi',kind:'library',sourceCharacterId:'builtin-lumi-standar-utama'},
];
const fixture={schema:'kiboverse-structured-storyboard-v2',episodeId:'ep_smart_world_review',
  episodeTitle:'Review P2.5A',genre:'Petualangan',cast,scenes,world};
writeFileSync('docs/p2.5a/storyboard-review.json',JSON.stringify(fixture,null,2)+'\n');

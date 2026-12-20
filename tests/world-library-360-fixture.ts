import profiles from '../src/studio/permanentCharacters.json';
import {addLibraryBuilding} from '../src/studio/worldLibraryBuildings';
import {v} from '../src/studio/worldLibraryProps';
import {applyLibrarySky,LIGHT_LIBRARY} from '../src/studio/worldLibrary';
import {createEmptyEpisodeWorldState} from '../src/studio/worldEngine';

const template=addLibraryBuilding(createEmptyEpisodeWorldState(),'school');
const day=LIGHT_LIBRARY.find(item=>item[0]==='morning-warm')![2];
const classroom=LIGHT_LIBRARY.find(item=>item[0]==='classroom')![2];
const location={...applyLibrarySky(template.location,'clear'),lightingSpec:day};
const world={...template.world,locations:[location]};
const cast=[
  {castId:'kibo',name:'Kibo',kind:'library',sourceCharacterId:profiles[1].id},
  {castId:'lumi',name:'Lumi',kind:'library',sourceCharacterId:profiles[0].id},
];
export const views=[
  {id:'front',position:v(0,850,5150),target:v(0,265,15),fov:67},
  {id:'rear',position:v(0,800,-5200),target:v(0,260,0),fov:67},
  {id:'side',position:v(4200,870,0),target:v(75,278,5),fov:63},
  {id:'three-quarter',position:v(-3650,1210,4280),target:v(0,258,10),fov:68},
  {id:'top',position:v(860,6250,845),target:v(0,90,0),fov:64},
  {id:'interior',position:v(-1200,198,-535),target:v(-615,115,-384),fov:64},
];
// Set a near sight point on the same optical axis. The architecture itself
// remains in frame without treating the far wall as a camera obstruction.
const sightPoint=(view:typeof views[number])=>({
  x:view.position.x+(view.target.x-view.position.x)*.20,
  y:view.position.y+(view.target.y-view.position.y)*.20,
  z:view.position.z+(view.target.z-view.position.z)*.20,
});
const scenes=[{
  id:'school360',title:'Sekolah · arsitektur 360°',locationId:location.locationId,castIds:cast.map(c=>c.castId),
  shots:views.map((view,index)=>({
    id:view.id,title:view.id,durationSec:3,castRefs:cast.map(c=>c.castId),
    castPlacements:cast.map((member,i)=>({castId:member.castId,positionCm:i?v(-631,0,-425):v(-603,0,-332),
      visible:index===5,motionId:'idle',yawDeg:i?-64:-81})),
    cameraSpec:{shotType:'wide',moveType:'static',aspect:9/16,verticalFovDeg:view.fov,positionCm:view.position,targetCm:sightPoint(view)},
    lightingSpec:index===5?classroom:day,
  })),
}];
export const storyboard={schema:'kiboverse-structured-storyboard-v2',episodeId:'ep_world_building_360',
  episodeTitle:'P2.5B · Sekolah 360°',genre:'Petualangan',cast,scenes,world};

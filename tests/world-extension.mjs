import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3,Box3} from 'three';
import {WORLD_LIBRARY,WORLD_EXTENSION_LIBRARY,addCatalogBuilding} from '../src/studio/worldLibrary.ts';
import {EXTENSION_BUILDINGS} from '../src/studio/worldExtensionBuildings.ts';
import {xyz} from '../src/studio/worldExtensionGeometry.ts';
import {createEmptyEpisodeWorldState,evaluateWorldState,getResolvedPropDef,sampleEvaluatedGroundCm,
  sanitizeEpisodeWorldState,validateRawWorldInput} from '../src/studio/worldEngine.ts';
import {inspectStoryboardPreflight,buildEpisodeFromStoryboardStaged} from '../src/studio/storyboardImportEngine.ts';
import {evaluateWorldProductionFrame} from '../src/studio/ikCollisionEngine.ts';
import {findWorldRoute,fitWorldProp} from '../src/studio/smartWorldPlacement.ts';
import {buildLocationGroup,buildParametricPropGroup,createWorldSceneHandle,syncWorldSceneGraph,disposeWorldSceneHandle} from '../src/studio/worldBuilder.ts';

const catalog=JSON.parse(readFileSync('public/assets/world/p2.5b/catalog.json','utf8'));
const counts={building:28,environment:10,road:20,sky:10,vegetation:20,vehicle:18,exterior:25,interior:45,
  story:15,'environment-component':10,lighting:14};
assert.deepEqual(Object.fromEntries(Object.keys(counts).map(key=>[key,catalog.categoryCounts[key]])),counts);
assert.equal(catalog.items.filter(item=>!item.collection).length,215);
assert.equal(WORLD_LIBRARY.filter(item=>!item.collection).length,215);
assert.equal(WORLD_EXTENSION_LIBRARY.length,51);
assert.equal(new Set(WORLD_LIBRARY.filter(item=>!item.collection).map(asset=>asset.id)).size,215);
assert.equal(WORLD_EXTENSION_LIBRARY.filter(item=>item.reused).length,1);

const empty=createEmptyEpisodeWorldState();
let locations=empty;
const structures=[];
for(const [key,,width,depth,levels,, , ,storyFunction] of EXTENSION_BUILDINGS){
  assert.ok(storyFunction);
  const result=addCatalogBuilding(locations,key);
  locations=result.world;
  const loc=result.location;
  assert.equal(loc.walkableAreas.filter(a=>a.minX===-width/2&&a.maxX===width/2).length,levels,key);
  assert.ok(loc.cameraAnchors.length>=2&&loc.productionRoutes[0].pointsCm.length>=2,key);
  assert.ok(loc.modules.some(module=>module.role==='ceiling')&&loc.modules.some(module=>module.role==='roof'),key);
  const sides=[['x',-width/2],['x',width/2],['z',-depth/2],['z',depth/2]];
  for(const [axis,coord] of sides){
    const shell=loc.modules.filter(part=>part.centerCm[axis]===coord);
    assert.ok(shell.some(part=>part.role==='wall'&&part.solid&&part.sizeCm[axis]>=18),key+' shell thickness');
    assert.ok(shell.some(part=>part.role==='window'&&part.material==='glass'),key+' glazing');
  }
  assert.ok(loc.modules.some(m=>m.role==='wall'&&Math.abs(m.centerCm.x)<width/2-20&&Math.abs(m.centerCm.z)<depth/2-20),key+' partitions');
  for(const sign of [-1,1]){
    const route=findWorldRoute(locations,loc,xyz(0,0,sign*(depth/2+170)),xyz(0,1.4,sign*(depth/2-150)));
    assert.ok(route,key+' access '+sign);
  }
  const model=buildLocationGroup(loc);
  assert.ok(new Box3().setFromObject(model).getSize(new Vector3()).toArray().every(size=>size>1),key);
  assert.ok(locations.propInstances.filter(i=>i.locationId===loc.locationId).length>5,key);
  structures.push({key,levels,modules:loc.modules.length,frontAndRear:true});
}
const tall=addCatalogBuilding(empty,'skyscraper',{floors:16,storeyHeightCm:389,facade:'bronze'});
const short=addCatalogBuilding(empty,'skyscraper',{floors:6,storeyHeightCm:310,facade:'stone'});
assert.equal(tall.location.stairs.length,15);
assert.equal(short.location.stairs.length,5);
assert.ok(tall.location.sizeCm.y>short.location.sizeCm.y);
assert.ok(tall.location.modules.some(m=>m.colorHex==='#67544C'));
assert.ok(short.location.modules.some(m=>m.colorHex==='#5C6370'));
assert.deepEqual(validateRawWorldInput(tall.world).filter(issue=>issue.severity==='error'),[]);
assert.equal(sanitizeEpisodeWorldState(tall.world).locations[0].modules.length,tall.location.modules.length);
const first=tall.location.stairs[0];
const x=(first.minX+first.maxX)/2;
assert.ok(findWorldRoute(tall.world,tall.location,xyz(x,0,first.minZ),xyz(x,first.endYCm,first.maxZ)));

const loc={...locations.locations[0],locationId:'extension-lot',modules:[],walkableAreas:[],stairs:[],
  cameraAnchors:[],productionRoutes:[],wallThicknessCm:0,floorLevelCm:0};
const lot={...empty,locations:[loc]};
const assets=WORLD_EXTENSION_LIBRARY.filter(asset=>asset.propId);
assert.equal(assets.length,43);
const byId=new Map();
const instances=assets.map((asset,i)=>{
  const def=getResolvedPropDef(lot,asset.propId);
  assert.ok(def,asset.id);
  assert.ok(Object.values(def.dimensionsCm).every(n=>n>0&&Number.isFinite(n)),asset.id);
  assert.ok(def.pivot&&def.collider,asset.id);
  if(!asset.reused)assert.ok(def.storyFunction&&def.parts.length>2,asset.id);
  if(asset.category==='vehicle'){
    const anchors=def.interactionAnchors;
    assert.ok(anchors.some(a=>a.anchorId==='driver_seat')&&anchors.some(a=>a.type==='entry')&&anchors.some(a=>a.type==='exit'),asset.id);
    assert.ok(def.parts.some(part=>part.motion),asset.id);
  }
  if(asset.category==='story')assert.ok(['left','right'].every(hand=>def.interactionAnchors.some(a=>a.hand===hand)),asset.id);
  if(['lift','escalator','automatic-door','smartphone','laptop','suitcase','wallet','cardboard-carton','handheld-umbrella','elevator'].includes(asset.id))
    assert.ok(def.parts.some(part=>part.motion),asset.id);
  const instance={instanceId:asset.id,locationId:loc.locationId,propId:asset.propId,positionCm:xyz((i%8)*850,0,Math.floor(i/8)*850)};
  const fitted=fitWorldProp(lot,loc,def,{...instance,positionCm:xyz(123,0,216)},{gridCm:5});
  assert.ok(fitted.ok&&fitted.instance.positionCm.x===125&&fitted.instance.positionCm.z===215,asset.id+' snap');

  byId.set(asset.id,instance);
  return instance;
});
const state=sanitizeEpisodeWorldState(JSON.parse(JSON.stringify({...lot,propInstances:instances})));
const evaluated=evaluateWorldState(state,loc.locationId,0);
assert.equal(evaluated.props.length,43);
for(const prop of evaluated.props){
  assert.equal(prop.isMissingAsset,false,prop.instanceId);
  const group=buildParametricPropGroup(prop);
  let volume=0;
  group.traverse(node=>{
    if(node.isMesh){
      node.geometry.computeBoundingBox();
      if(node.geometry.boundingBox.getSize(new Vector3()).toArray().every(size=>size>0))volume++;
    }
  });
  assert.ok(volume>1,prop.instanceId+' volume');
}
const door={...byId.get('automatic-door'),positionCm:xyz(0,0,0)};
const closed={...lot,propInstances:[door]};
assert.ok(!findWorldRoute(closed,loc,xyz(0,0,0),xyz(0,0,65)));
const opened={...lot,propInstances:[{...door,initialState:{openRatio:1}}]};
assert.ok(findWorldRoute(opened,loc,xyz(0,0,0),xyz(0,0,65)));
const bridge={...byId.get('wood-bridge'),positionCm:xyz(0,0,0)};
const bridgeWorld=evaluateWorldState({...lot,propInstances:[bridge]},loc.locationId,0);
assert.equal(sampleEvaluatedGroundCm(loc,bridgeWorld.colliders,0,0,0),36.5);
const plate=byId.get('plate');
const fitted=fitWorldProp(lot,loc,getResolvedPropDef(lot,plate.propId),{...plate,positionCm:xyz(123,0,216)},{gridCm:5});
assert.ok(fitted.ok&&fitted.instance.positionCm.x===125&&fitted.instance.positionCm.z===215);

const laptop={...byId.get('laptop'),positionCm:xyz(0,0,0)};
const cues=[
  {cueId:'pick',targetInstanceId:'laptop',startSec:0,endSec:.4,operation:'attach',actorId:'actor-a',hand:'right',anchorId:'grip_right'},
  {cueId:'hand-over',targetInstanceId:'laptop',startSec:1,endSec:1.2,operation:'attach',actorId:'actor-b',hand:'left',anchorId:'grip_left'},
  {cueId:'set-down',targetInstanceId:'laptop',startSec:2,endSec:2.2,operation:'detach',targetPositionCm:xyz(0,0,69)},
  {cueId:'open',targetInstanceId:'laptop',startSec:3,endSec:4,operation:'mechanical',mechanicalControl:'openRatio',from:0,to:1,ikEnabled:false},
];
const packageWorld=sanitizeEpisodeWorldState({...lot,propInstances:[laptop],propCues:cues});
const evalAt=time=>evaluateWorldState(packageWorld,loc.locationId,time);
assert.equal(evalAt(.5).props[0].state.ownerActorId,'actor-a');
assert.equal(evalAt(1.3).props[0].state.ownerActorId,'actor-b');
assert.equal(evalAt(1.3).props[0].state.custom.carryAnchorId,'grip_left');
assert.equal(evalAt(2.4).props[0].state.ownerActorId,null);
assert.equal(evalAt(2.4).props[0].positionCm.z,69);
const handle=createWorldSceneHandle();
syncWorldSceneGraph(handle,packageWorld,evalAt(3),()=>{});
const hinge=handle.propNodes.get('laptop').group.userData.mechanisms[0].hinge;
const initialAngle=hinge.rotation.x;
syncWorldSceneGraph(handle,packageWorld,evalAt(4),()=>{});
assert.ok(Math.abs(hinge.rotation.x-initialAngle)>1.5);
disposeWorldSceneHandle(handle);
const driver={kind:'library',castId:'kibo',name:'Kibo',sourceCharacterId:'char-1797480322252-b4imh'};
const passenger={kind:'library',castId:'lumi',name:'Lumi',sourceCharacterId:'builtin-lumi-standar-utama'};
const pickup={...byId.get('pickup'),positionCm:xyz(0,0,0)};
const cast=[driver,passenger];
const seatFixture={schema:'kiboverse-structured-storyboard-v2',episodeId:'p25bx_seats',episodeTitle:'Extension R15',
  cast,world:{...lot,propInstances:[pickup]},scenes:[{id:'ride',title:'Test kursi',locationId:loc.locationId,
    castIds:cast.map(p=>p.castId),shots:[{id:'ride_seat',title:'Test',durationSec:3,castRefs:cast.map(p=>p.castId),
      castPlacements:cast.map((p,i)=>({castId:p.castId,positionCm:xyz(i?180:-180,0,35),visible:true,
        targetPropInstanceId:pickup.instanceId,targetAnchorId:i?'passenger_seat_1':'driver_seat'})),
      motionCues:cast.map((p,i)=>({cueId:p.castId+'_sit',actorId:p.castId,motionId:'sit',startSec:.1,endSec:.9,timeBase:'shot',
        targetRef:{propInstanceId:pickup.instanceId,anchorId:i?'passenger_seat_1':'driver_seat'}})),
    }]}]};
const context={presets:JSON.parse(readFileSync('src/studio/permanentCharacters.json','utf8')).slice(0,2),
  modularItems:[],storedHairs:[],bundledHairs:[],storedAccessories:[],modularBinaries:new Map()};
const preflight=inspectStoryboardPreflight(JSON.stringify(seatFixture),{sourceKind:'json',sourceFileName:'extension-test.json'},context,[]);
assert.ok(preflight.ok&&preflight.report.canCommit);
assert.ok(!preflight.report.unsupportedActions?.some(issue=>issue.code==='unsupported_interaction_anchor'));
const episode=await buildEpisodeFromStoryboardStaged(preflight.report,{resolutionCtx:context,existingEpisodes:[]});
assert.ok(episode.ok);
const seated=evaluateWorldProductionFrame(episode.episode,1.4).actors;
assert.equal(seated.length,2);
assert.ok(seated.every(a=>a.seatedPropInstanceId===pickup.instanceId));
assert.deepEqual(seated.map(a=>Math.round(a.positionCm.x)).sort((a,b)=>a-b),[-39,39]);
const thumbs=WORLD_EXTENSION_LIBRARY.filter(item=>{
  try{return readFileSync('public/assets/world/p2.5b/thumbs/'+item.id+'.png').subarray(0,8).toString('hex')==='89504e470d0a1a0a';}
  catch{return false;}
}).length;
if(!process.env.WORLD_EXTENSION_SKIP_THUMBS)assert.equal(thumbs,51);
console.log(JSON.stringify({counts,structures,additionalVolumes:assets.length,reused:1,towerLevels:[6,16],
  attachmentTransfer:true,animatedHinge:true,r15DriverAndPassenger:true,automaticDoorCollision:true,bridgeGroundingCm:36.5,snap:true,fitCompatible:assets.length,thumbnails:thumbs},null,2));

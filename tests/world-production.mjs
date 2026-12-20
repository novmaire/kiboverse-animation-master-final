import assert from 'node:assert/strict';
import {v,WORLD_LIBRARY_PROPS} from '../src/studio/worldLibraryProps.ts';
import {addLibraryEnvironment,ENVIRONMENT_LIBRARY,WORLD_LIBRARY} from '../src/studio/worldLibrary.ts';
import {addFacilityLayout,duplicateProductionLocation,FACILITY_LAYOUTS} from '../src/studio/worldProductionLayouts.ts';
import {createEmptyEpisodeWorldState,evaluateWorldState,getResolvedPropDef,sanitizeEpisodeWorldState,validateRawWorldInput} from '../src/studio/worldEngine.ts';
import {findWorldRoute,fitWorldProp} from '../src/studio/smartWorldPlacement.ts';
import {buildParametricPropGroup} from '../src/studio/worldBuilder.ts';

assert.equal(WORLD_LIBRARY.filter(item=>!item.extension&&!item.collection).length,164);
const empty=createEmptyEpisodeWorldState();
let composite=empty;
const layouts=[];
for(const [key,preset,compose] of [...ENVIRONMENT_LIBRARY.map(([id,name])=>[id,name,addLibraryEnvironment]),
  ...FACILITY_LAYOUTS.map(([id,name])=>[id,name,addFacilityLayout])]){
  const result=compose(composite,key);
  assert.deepEqual(validateRawWorldInput(result.world).filter(issue=>issue.severity==='error'),[],key);
  composite=result.world;
  const loc=result.location;
  const instances=composite.propInstances.filter(p=>p.locationId===loc.locationId);
  assert.ok(loc.modules.length>=4&&instances.length>=15,key);
  assert.ok(loc.cameraAnchors.length>=2,key);
  assert.ok(loc.productionRoutes.some(r=>r.kind==='pedestrian'),key);
  assert.ok(loc.productionRoutes.every(r=>r.pointsCm.length>1),key);
  assert.ok(instances.every(i=>getResolvedPropDef(composite,i.propId)),key);
  const stats=evaluateWorldState(composite,loc.locationId,0);
  assert.ok(stats.props.length>=15&&stats.missingAssets.length===0,key);
  const traffic=instances.filter(p=>p.initialState?.custom?.layoutTraffic);
  if(traffic.length)assert.ok(loc.productionRoutes.some(r=>r.kind==='vehicle'),key);
  const walk=loc.productionRoutes.filter(r=>r.kind==='pedestrian');
  const usable=walk.filter(r=>r.pointsCm.slice(1).every((point,i)=>findWorldRoute(composite,loc,r.pointsCm[i],point))).length;
  assert.equal(usable,walk.length,key+' pedestrian routes');
  layouts.push({key,name:preset,modules:loc.modules.length,props:instances.length,vehicleSlots:traffic.length,routes:loc.productionRoutes.length,usablePedestrianRoutes:usable});
}
const restored=sanitizeEpisodeWorldState(JSON.parse(JSON.stringify(composite)));
assert.equal(restored.locations.length,18);
for(const location of restored.locations)assert.ok(location.productionRoutes.length&&location.modules.length);
const original=restored.locations[1];
const clone=duplicateProductionLocation(restored,original,'test_scene');
assert.notEqual(clone.location.locationId,original.locationId);
assert.equal(clone.location.modules.length,original.modules.length);
assert.notEqual(clone.location.modules[0].id,original.modules[0].id);
assert.equal(clone.location.productionRoutes[0].pointsCm.length,original.productionRoutes[0].pointsCm.length);
const visible=clone.world.propInstances.filter(p=>p.locationId===clone.location.locationId&&p.initialState?.custom?.layoutTraffic);
assert.ok(visible.length>0);
const configured={...clone.world,locations:clone.world.locations.map(loc=>loc.locationId===clone.location.locationId?
  {...loc,trafficDensityByScene:{empty_scene:0,full_scene:6}}:loc)};
const emptyScene=evaluateWorldState(configured,clone.location.locationId,0,[],{sceneId:'empty_scene'});
const fullScene=evaluateWorldState(configured,clone.location.locationId,0,[],{sceneId:'full_scene'});
assert.ok(visible.every(i=>!emptyScene.propsById[i.instanceId].visible&&!emptyScene.propsById[i.instanceId].collider));
assert.ok(visible.every(i=>fullScene.propsById[i.instanceId].visible));
assert.equal(sanitizeEpisodeWorldState(configured).locations.at(-1).trafficDensityByScene.empty_scene,0);

const park=restored.locations.find(loc=>loc.name==='Taman kota');
const propId='p25b_bench';
const bench=getResolvedPropDef(restored,propId);
const snapped=fitWorldProp(restored,park,bench,{instanceId:'test_snap',propId,locationId:park.locationId,positionCm:v(217,18,1314)},{gridCm:20,relocate:true});
assert.ok(snapped.ok);
assert.equal(snapped.instance.positionCm.x%20,0);
const cars=WORLD_LIBRARY_PROPS.filter(p=>p.category==='vehicle');
assert.equal(cars.length,10);
for(const car of cars){
  const placed={instanceId:car.id,locationId:park.locationId,propId:car.propId,positionCm:v(0,0,0),
    initialState:{custom:{cabinCutaway:true,wheelSpinDeg:35,steeringDeg:20}}};
  const {props}=evaluateWorldState({...restored,propInstances:[placed]},park.locationId,0);
  const model=buildParametricPropGroup(props[0]);
  const anchors=Object.values(props[0].anchorsWorld);
  assert.ok(anchors.some(a=>a.anchor.anchorId==='driver_seat')&&anchors.filter(a=>a.anchor.type==='seat').length>=2,car.id);
  assert.equal(anchors.filter(a=>a.anchor.type==='entry'||a.anchor.type==='exit').length,4,car.id);
  assert.equal(model.userData.vehicleParts.wheel.length,8,car.id);
  assert.equal(model.userData.vehicleParts.steering.length,1,car.id);
  assert.ok(model.userData.vehicleParts.cabin_roof.length>0,car.id);
}
console.log(JSON.stringify({count:WORLD_LIBRARY.length,layouts,vehicles:cars.length,roundTrip:true,duplicate:true,snap:true},null,2));

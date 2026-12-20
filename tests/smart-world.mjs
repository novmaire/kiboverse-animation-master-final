import * as THREE from 'three';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {addSmartWorld, WORLD_PRESETS, worldCameraFromAnchor} from '../src/studio/smartWorldPresets.ts';
import {fitWorldProp,findWorldRoute} from '../src/studio/smartWorldPlacement.ts';
import {createEmptyEpisodeWorldState,evaluateWorldState,getResolvedPropDef,intersectSegmentObb3D,
  sampleWalkableHeightCm,sanitizeEpisodeWorldState,validateEpisodeWorld,validateRawWorldInput} from '../src/studio/worldEngine.ts';
import {inspectStoryboardPreflight,buildEpisodeFromStoryboardStaged} from '../src/studio/storyboardImportEngine.ts';
import {evaluateWorldProductionFrame} from '../src/studio/ikCollisionEngine.ts';
import {evaluateProductionCamera} from '../src/studio/cameraEngine.ts';
import {buildLocationGroup} from '../src/studio/worldBuilder.ts';
import {sanitizeEpisodeRecord} from '../src/studio/episodeStorage.ts';

const heroProfiles=JSON.parse(readFileSync('src/studio/permanentCharacters.json','utf8')).slice(0,2);
assert.equal(createHash('sha256').update(JSON.stringify(heroProfiles)).digest('hex'),'e1865377635f42dfc7785d74f75e61466762653d22a7eac6d4c4fbb707658c96');
let world=createEmptyEpisodeWorldState();
const built=new Map();
for(const [preset] of WORLD_PRESETS){
  const next=addSmartWorld(world,preset);
  world=next.world;built.set(preset,next.location);
  assert.ok(next.location.modules.length>0,preset);
  assert.ok(next.location.cameraAnchors.length);
}
world=addSmartWorld(world,'house').world;
assert.equal(new Set(world.locations.map(x=>x.locationId)).size,11);
assert.equal(new Set(world.locations.flatMap(x=>x.modules.map(m=>m.id))).size,world.locations.flatMap(x=>x.modules).length);
const clean=sanitizeEpisodeWorldState(JSON.parse(JSON.stringify(world)));
assert.equal(clean.locations.length,11);
for(const loc of clean.locations)assert.ok(loc.environment?.theme&&loc.modules.length>0);
assert.equal(validateEpisodeWorld(clean).issues.filter(issue=>issue.severity==='error').length,0);
assert.equal(validateRawWorldInput(world).length,0);
const badModule={...world.locations[0].modules[0],sizeCm:{x:0,y:8,z:30}};
assert.ok(validateRawWorldInput({locations:[{...world.locations[0],modules:[badModule,badModule]}]})
  .some(issue=>issue.code==='invalid_dimension'));
const house=clean.locations[0];
const city=clean.locations[1],sky=clean.locations[2];
assert.equal(sampleWalkableHeightCm(house,140,-30,0),4);
assert.equal(sampleWalkableHeightCm(house,140,-30,300),300);
assert.ok(sampleWalkableHeightCm(house,590,220,180)>170);
assert.equal(sampleWalkableHeightCm(city,515,300,0),20);
assert.equal(sky.environment.hideBaseFloor,true);
for(const module of sky.modules.filter(m=>m.kind==='rock'&&m.material!=='grass')){
  const mesh=new THREE.Mesh(new THREE.DodecahedronGeometry(.59));
  const s=module.sizeCm,r=module.rotationDeg??{x:0,y:0,z:0};
  mesh.scale.set(s.x,s.y,s.z);
  mesh.rotation.set(...[r.x,r.y,r.z].map(THREE.MathUtils.degToRad));
  mesh.position.set(module.centerCm.x,module.centerCm.y,module.centerCm.z);
  assert.ok(new THREE.Box3().setFromObject(mesh,true).max.y<0,'Island rock pierces surface');
  mesh.geometry.dispose();mesh.material.dispose();
}
const architectural=evaluateWorldState(clean,house.locationId,0).colliders.filter(box=>box.sourceKind==='wall');
const entryA={x:-146,y:103,z:490},entryB={x:-146,y:103,z:239};
assert.equal(architectural.some(c=>intersectSegmentObb3D(entryA,entryB,c,6)),false);
assert.ok(architectural.some(c=>intersectSegmentObb3D({...entryA,x:91},{...entryB,x:91},c)));
const route=findWorldRoute(clean,house,{x:-220,y:4,z:103},{x:120,y:4,z:104});
assert.ok(route?.length>=1);
const around=findWorldRoute(clean,house,{x:-350,y:4,z:-24},{x:166,y:4,z:-52});
assert.ok(around?.length>1);
const upstairs=findWorldRoute(clean,house,{x:585,y:0,z:-150},{x:565,y:300,z:428});
assert.ok(upstairs?.some(point=>point.y===300));
assert.equal(findWorldRoute(clean,sky,{x:0,y:0,z:0},{x:900,y:0,z:0}),null);
const chair=getResolvedPropDef(clean,'prop_chair_wood');
const item={instanceId:'test_chair',propId:chair.propId,locationId:house.locationId,positionCm:{x:0,y:0,z:80}};
assert.equal(fitWorldProp(clean,house,chair,item).ok,false);
const placed=fitWorldProp(clean,house,chair,item,{relocate:true,gridCm:20});
assert.ok(placed.ok);
assert.equal(Math.abs(placed.instance.positionCm.x%20),0);
const desk=clean.propInstances.find(p=>p.locationId===house.locationId&&p.propId==='prop_desk_wood');
const cup=getResolvedPropDef(clean,'prop_cup_ceramic');
const tabletop=fitWorldProp(clean,house,cup,{...item,propId:cup.propId},{surfaceId:desk.instanceId,relocate:true,gridCm:10});
assert.ok(tabletop.ok);
assert.ok(tabletop.instance.positionCm.y>70);
const graph=buildLocationGroup(city);
let batched=0, count=0;
graph.traverse(n=>{if(n.isInstancedMesh){count++;if(n.count>1)batched+=n.count;}});
assert.ok(batched>count);
assert.equal(buildLocationGroup(sky).getObjectByName('exterior_skirt'),undefined);
assert.equal(worldCameraFromAnchor(house.cameraAnchors[0]).aspect,9/16);

const fixture=readFileSync('docs/p2.5a/storyboard-review.json','utf8');
const ctx={presets:heroProfiles,modularItems:[],storedHairs:[],bundledHairs:[],storedAccessories:[],modularBinaries:new Map()};
const report=inspectStoryboardPreflight(fixture,{sourceKind:'json',sourceFileName:'storyboard-review.json'},ctx,[]);
assert.ok(report.ok);
assert.ok(report.report.canCommit,JSON.stringify(report.report.fatalErrors));
const result=await buildEpisodeFromStoryboardStaged(report.report,{resolutionCtx:ctx,existingEpisodes:[]});
assert.ok(result.ok,JSON.stringify(result));
const restored=sanitizeEpisodeRecord(JSON.parse(JSON.stringify(result.episode)));
assert.equal(restored.world.locations.length,3);
assert.ok(restored.world.locations.every(x=>x.modules.length));
const review=[];
for(const time of [1,4,7,10,13,16]){
  const frame=evaluateWorldProductionFrame(restored,time);
  const camera=evaluateProductionCamera(frame,{aspectOverride:9/16});
  assert.ok(camera.ready);
  assert.equal(camera.collisionAdjusted,false);
  assert.equal(frame.actors.filter(x=>x.visible).length,2);
  review.push({time,location:frame.world.location.locationId,camera:camera.positionCm,
    warnings:camera.framingWarnings.map(w=>w.code),actors:frame.actors.map(a=>a.positionCm)});
}
assert.equal(new Set(review.map(row=>row.location)).size,3);
const floating=structuredClone(restored);
floating.world=addSmartWorld(floating.world,'fantasy').world;
floating.scenes[0].locationId='sw_fantasy_1';
floating.scenes[0].shots[0].castPlacements.forEach((p,i)=>{p.positionCm={x:i*115,y:0,z:0};});
assert.ok(evaluateWorldProductionFrame(floating,1).actors.every(actor=>actor.positionCm.y===35));
const obstructed=structuredClone(restored);
obstructed.scenes[0].shots[1].cameraSpec={shotType:'medium',moveType:'static',positionCm:{x:390,y:145,z:30},
  targetCm:{x:-250,y:112,z:-44},fallbackWaypointsCm:[{x:-89,y:146,z:210}]};
const adjusted=evaluateProductionCamera(evaluateWorldProductionFrame(obstructed,4),{aspectOverride:9/16});
assert.notDeepEqual(adjusted.positionCm,{x:390,y:145,z:30});
assert.equal(obstructed.world.locations[0].modules.length,restored.world.locations[0].modules.length);
console.log(JSON.stringify({presets:10,locationsRestored:3,uniqueModules:clean.locations.flatMap(l=>l.modules).length,
  cityInstancedMembers:batched,cityModuleDrawGroups:count,route,around,upstairs,review},null,2));

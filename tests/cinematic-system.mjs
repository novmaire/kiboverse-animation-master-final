import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {PDFDocument} from 'pdf-lib';
import profiles from '../src/studio/permanentCharacters.json' with {type:'json'};
import {inspectStoryboardPreflight,buildEpisodeFromStoryboardStaged,extractStoryboardFromFile} from '../src/studio/storyboardImportEngine.ts';
import {exportEpisodeJsonDocument,parseImportedEpisodeJsonText,remapEpisodeIdentifiers} from '../src/studio/episodeStorage.ts';
import {exportEpisodeZipPackage,stageAndValidateEpisodeZipImport} from '../src/studio/episodeZipBundle.ts';
import {evaluateWorldProductionFrame} from '../src/studio/ikCollisionEngine.ts';
import {evaluateProductionCamera} from '../src/studio/cameraEngine.ts';
import {evaluateWorldState,validateRawWorldInput} from '../src/studio/worldEngine.ts';
import {CINEMATIC_KINDS,cueFraction,sampleCinematicClock,sampleCinematicEffects,sampleCinematicPath,sanitizeCinematicCue,scheduleCinematic} from '../src/studio/cinematicTimeline.ts';
import {CREATURES} from '../src/studio/creatureCatalog.ts';
import {measureCreaturePose} from '../src/studio/creatureScale.ts';
import {MOTION_LIBRARY} from '../src/studio/motionLibrary.ts';
import {WORLD_LIBRARY} from '../src/studio/worldLibrary.ts';
import {EXTENSION_VEHICLES} from '../src/studio/worldExtensionVehicles.ts';
import {WORLD_LIBRARY_PROPS} from '../src/studio/worldLibraryProps.ts';

const v=(x,y,z)=>({x,y,z});
const diff=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const near=(a,b,tolerance=.04)=>assert.ok(Math.abs(a-b)<tolerance,`${a} not within ${tolerance} of ${b}`);
const ctx={presets:profiles.slice(0,2),modularItems:[],storedHairs:[],bundledHairs:[],storedAccessories:[],modularBinaries:new Map()};
const files=['a-aktivitas-kamar','b-serah-terima','c-transportasi','d-hewan-monster','e-dunia-aneh'];
const fixture=name=>JSON.parse(readFileSync('docs/p2.5c2/test-'+name+'.json','utf8'));
const inspect=(raw)=>inspectStoryboardPreflight(JSON.stringify(raw),{sourceKind:'json',sourceFileName:'fixture.json'},ctx,[]);
const load=async raw=>{
  const result=inspect(raw);
  assert.ok(result.ok,JSON.stringify(result).slice(0,750));
  assert.ok(result.report.canCommit&&result.report.productionReady,JSON.stringify(result.report.fatalErrors));
  const built=await buildEpisodeFromStoryboardStaged(result.report,{resolutionCtx:ctx,existingEpisodes:[]});
  assert.ok(built.ok,built.error);
  return built.episode;
};
const scenarios=await Promise.all(files.map(async file=>load(fixture(file))));
const [A,B,C,D,E]=scenarios;
assert.equal(WORLD_LIBRARY.length,267);
assert.equal(MOTION_LIBRARY.length,40);
const at=(episode,t)=>evaluateWorldProductionFrame(episode,t);
const inA=at(A,1.67);
assert.ok(at(A,.08).actors[0].pose.hipsRx<-1);
assert.ok(inA.actors[0].ikResults.length&&inA.actors[0].ikResults[0].residualCm<3);
assert.ok(inA.world.propsById.alarm.state.pressedRatio>.75);
assert.equal(inA.world.propsById.alarm.state.ringing,false);
assert.ok(at(A,4.45).actors[0].positionCm.x-at(A,3.28).actors[0].positionCm.x>100);
const asleep=at(A,.08).actors[0];
assert.ok(asleep.fk.hipsCm.y>45&&asleep.fk.hipsCm.y<95);
assert.ok(at(A,4.35).actors[0].fk.soleLCm.y>=-.5);
const armsError=(actor)=>actor.ikResults.map(r=>Number(r.residualCm.toFixed(2)));

const beforeHandoff=at(B,3.09),afterHandoff=at(B,3.11);
assert.equal(at(B,.3).world.propsById.phone.state.ownerActorId,null);
assert.equal(at(B,1.65).world.propsById.phone.state.ownerActorId,'kibo');
assert.equal(beforeHandoff.world.propsById.phone.state.ownerActorId,'kibo');
assert.equal(afterHandoff.world.propsById.phone.state.ownerActorId,'lumi');
const grip=afterHandoff.world.propsById.phone.anchorsWorld.grip_right;
assert.ok(grip);
near(diff(grip.positionCm,afterHandoff.actors.find(a=>a.actorId==='lumi').fk.palmRCm),0,1.2);
assert.ok(diff(beforeHandoff.world.propsById.phone.positionCm,afterHandoff.world.propsById.phone.positionCm)<15);
assert.ok(afterHandoff.actors.every(actor=>actor.ikResults.some(ik=>ik.residualCm<8)));

const drive=at(C,1.66),pickup=drive.world.propsById.pickup,driver=drive.actors[0];
near(driver.positionCm.x,pickup.anchorsWorld.driver_seat.positionCm.x);
near(driver.positionCm.z,pickup.anchorsWorld.driver_seat.positionCm.z);
near(driver.fk.hipsCm.y,pickup.anchorsWorld.driver_seat.positionCm.y+4,2.6);
assert.ok(pickup.state.custom.wheelSpinDeg>90);
assert.ok(driver.ikResults.length===2&&driver.ikResults.every(ik=>ik.residualCm<5));
for(const time of [.35,1.66,4.90,7.42]){
  const frame=at(C,time);
  const camera=evaluateProductionCamera(frame,{sampleFrame:t=>at(C,t)});
  assert.ok(!camera.framingWarnings.some(w=>w.code==='camera_blocked'),time);
}
assert.ok(at(C,3.18).actors[0].seatedPropInstanceId===null);
const lift=at(C,4.90);
near(lift.actors[0].positionCm.y,14+160*lift.world.propsById.lift.state.custom.liftRatio,3);
assert.ok(at(C,7.42).actors[0].positionCm.y>90);
assert.ok(at(C,8.39).actors[0].positionCm.z>150);

const vehicles=[...WORLD_LIBRARY_PROPS.filter(item=>item.category==='vehicle'),...EXTENSION_VEHICLES];
assert.equal(vehicles.length,18);
for(const vehicle of vehicles){
  const base=C.world.locations[0], location={...base,productionRoutes:[{id:'test-route',kind:'vehicle',label:'test',pointsCm:[v(0,0,0),v(0,0,400),v(240,120,550)]}]};
  const travel=sanitizeCinematicCue({id:'travel',kind:'travel',target:{kind:'prop',id:'test'},routeId:'test-route',startSec:0,endSec:3});
  const w={...C.world,locations:[location],propInstances:[{instanceId:'test',propId:vehicle.propId,locationId:base.locationId,positionCm:v(0,0,0)}],
    cinematicCues:[travel],propCues:[]};
  const state=t=>evaluateWorldState(w,base.locationId,t).propsById.test;
  const first=state(0),moving=state(1.7),parked=state(3.4);
  assert.ok(!moving.isMissingAsset&&moving.collider&&moving.anchorsWorld.driver_seat,vehicle.propId);
  assert.ok(diff(first.positionCm,moving.positionCm)>100,vehicle.propId);
  near(parked.positionCm.z,550,.5);
  assert.ok(Number.isFinite(moving.rotationDeg.y));
}
const barrier={id:'barrier',kind:'box',role:'wall',material:'concrete',colorHex:'#999999',solid:true,
  centerCm:v(0,95,180),sizeCm:v(290,190,18)};
const blockedLocation={...C.world.locations[0],modules:[barrier]};
const protectedRoute={...C.world,locations:[blockedLocation],
  cinematicCues:C.world.cinematicCues.filter(c=>c.kind==='travel').map(c=>({...c,clearanceCm:40}))};
const stopped=evaluateWorldState(protectedRoute,blockedLocation.locationId,2.55).propsById.pickup;
assert.equal(stopped.state.custom.travelBlocked,true);
assert.ok(stopped.positionCm.z<155);
const familySamples=[];
for(const creature of CREATURES){
  const motion=creature.naturalMotion;
  const first=measureCreaturePose(creature.id,v(1,1,1),0,.11,motion,'neutral');
  const next=measureCreaturePose(creature.id,v(1,1.2,1),0,.31,motion,'alert');
  assert.ok(next.maxCm.y>next.minCm.y&&Object.keys(next.anchors).length,creature.id);
  assert.notDeepEqual(first.anchors,next.anchors,creature.id);
  familySamples.push({id:creature.id,motion});
}
assert.deepEqual(at(D,1.46).world.creatureActors.map(actor=>actor.motion),['walk','fly','swim']);
assert.deepEqual(at(D,3.66).world.creatureActors.map(actor=>actor.motion),['prowl','walk']);
assert.equal(at(D,3.66).world.creatureActors[0].feetCm.length,8);

const freeze1=at(E,1.14),freeze2=at(E,2.42);
assert.equal(freeze1.actors[0].cinematicClockSec,freeze2.actors[0].cinematicClockSec);
assert.deepEqual(freeze1.actors[0].pose,freeze2.actors[0].pose);
assert.ok(freeze2.world.creatureActors[0].scaleXYZ.y>freeze1.world.creatureActors[0].scaleXYZ.y);
assert.ok(freeze2.world.propsById.crate.positionCm.y>50);
assert.equal(freeze2.world.fantasyFrames[0].presetId,'portal');
assert.equal(freeze2.world.cinematicShadows[0].id,'kucing');
assert.equal(at(E,4.75).world.creatureActors[0].scaleXYZ.y,5.7);
assert.ok(at(E,3.6).world.propsById.crate.positionCm.x>at(E,2.8).world.propsById.crate.positionCm.x+100);

const target={kind:'prop',id:'p'};
const listed=CINEMATIC_KINDS.map((kind,index)=>sanitizeCinematicCue({id:kind,kind,target,startSec:index*3,endSec:index*3+2,
  channel:'doorRatio',offsetCm:v(64,100,13),scaleXYZ:v(2,3,2),propInstanceId:'carrier',pointsCm:[v(0,0,0),v(0,0,500)]}));
const read=scheduleCinematic(listed,[]);
for(const kind of CINEMATIC_KINDS){
  const cue=read('prop','p').find(c=>c.kind===kind);
  const t=cue.start+1, fx=sampleCinematicEffects([cue],t);
  if(kind==='travel')assert.equal(sampleCinematicPath(cue.pointsCm,cueFraction(cue,t)).positionCm.z,250);
  else if(kind==='ride')assert.equal(fx.ride.propInstanceId,'carrier');
  else if(kind==='scale')assert.equal(fx.scaleXYZ.y,2);
  else if(kind==='independent_shadow')assert.equal(fx.shadow.x,64);
  else if(kind==='freeze')assert.equal(sampleCinematicClock([cue],t),cue.start);
  else if(kind==='slow_time')assert.equal(sampleCinematicClock([cue],t),cue.start+.5);
  else if(kind==='fast_time')assert.equal(sampleCinematicClock([cue],t),cue.start+2);
  else if(['modular_shape','animate_object','fold'].includes(kind))assert.equal(fx.channels.doorRatio,.5);
  else assert.ok(fx.offset.y>=50,kind);
}
assert.equal(sanitizeCinematicCue({kind:'unsupported'}),undefined);
assert.ok(validateRawWorldInput({cinematicCues:[{id:'bad',kind:'scale'}]}).some(i=>i.severity==='error'));
const invalid=fixture('c-transportasi');
invalid.world.cinematicCues[1].anchorId='nonexistent-seat';
const broken=inspect(invalid);
assert.ok(!broken.ok||!broken.report.canCommit||!broken.report.productionReady);
const shifted=remapEpisodeIdentifiers(C,{copyAudioBinaries:false,targetEpisodeId:'p25c2-duplicate'});
assert.notEqual(shifted.world.cinematicCues[1].propInstanceId,C.world.cinematicCues[1].propInstanceId);
const imported=parseImportedEpisodeJsonText(exportEpisodeJsonDocument(E).jsonText,[]);
assert.ok(imported.ok,imported.error);
assert.deepEqual(imported.episode.world.cinematicCues,E.world.cinematicCues);
const pkg=await exportEpisodeZipPackage(C,ctx);
const opened=await stageAndValidateEpisodeZipImport(await pkg.blob.arrayBuffer(),[]);
assert.ok(opened.ok,opened.error);
assert.deepEqual(opened.staged.episode.world.cinematicCues,C.world.cinematicCues);
const pdf=await PDFDocument.create();
pdf.addPage();
await pdf.attach(new TextEncoder().encode(JSON.stringify(fixture('e-dunia-aneh'))),'kiboverse-storyboard.json',
  {mimeType:'application/json'});
const embedded=await extractStoryboardFromFile(new File([await pdf.save()],'cinematic.pdf',{type:'application/pdf'}));
assert.ok(embedded.ok&&embedded.sourceKind==='pdf_embedded_json');
const fromPdf=await load(JSON.parse(embedded.rawText));
assert.deepEqual(fromPdf.world.cinematicCues,E.world.cinematicCues);

function signature(episode,t){
  const frame=at(episode,t);
  const camera=evaluateProductionCamera(frame,{sampleFrame:ts=>at(episode,ts)});
  assert.ok(camera.ready && Object.values(camera.positionCm).every(Number.isFinite));
  return JSON.stringify({shot:frame.activeShot.shot.id,actors:frame.actors.map(a=>[a.positionCm,a.pose,a.ikResults]),
    camera,creatures:frame.world.creatureActors,props:frame.world.props.map(p=>[p.positionCm,p.state,p.worldMinCm,p.worldMaxCm]),fx:frame.world.fantasyFrames});
}
const cpu=[];
for(const episode of scenarios){
  const times=[.1,.5,1.01,2.13,episode.durationSec*.65,episode.durationSec-.02];
  const start=performance.now();
  const forwards=times.map(t=>signature(episode,t));
  cpu.push(Number(((performance.now()-start)/times.length).toFixed(3)));
  for(let i=times.length-1;i>=0;i--)assert.equal(signature(episode,times[i]),forwards[i]);
}
const expanded=await load(JSON.parse(readFileSync('docs/p2.5c1/test-a-perumahan-kota.json','utf8')));
const dense=structuredClone(expanded);
const location=dense.world.locations[0], denseShot=dense.scenes[0].shots[0];
const extra=Array.from({length:24},(_,index)=>({castId:dense.cast[0].castId,actorId:'stress__background_'+index,
  positionCm:v(-900+(index%6)*225,0,-450+Math.floor(index/6)*230),motionId:index%2?'walk_slow':'hold_phone'}));
denseShot.castPlacements.push(...extra);
const heapBefore=process.memoryUsage().heapUsed;
const denseTiming=[];
let denseFrame;
for(let i=0;i<25;i++){
  const start=performance.now();
  denseFrame=at(dense,.03+(i%10)*.14);
  denseTiming.push(performance.now()-start);
}
const denseMetrics={iterations:denseTiming.length,actors:denseFrame.actors.length,props:denseFrame.world.props.length,
  modules:location.modules.length,medianMs:Number(denseTiming.sort((a,b)=>a-b)[12].toFixed(2)),
  p95Ms:Number(denseTiming[23].toFixed(2)),heapBeforeMiB:Number((heapBefore/2**20).toFixed(2)),
  heapAfterMiB:Number((process.memoryUsage().heapUsed/2**20).toFixed(2))};
assert.ok(denseMetrics.actors>=24&&denseMetrics.props>15&&denseMetrics.modules>20);
console.log(JSON.stringify({scenarios:files,motions:MOTION_LIBRARY.length,library:WORLD_LIBRARY.length,
  vehicles:vehicles.length,phenomena:CINEMATIC_KINDS.length-2,familySamples,alarmResidualCm:armsError(inA.actors[0]),
  handoffResidualCm:afterHandoff.actors.map(armsError),vehicleDriverHandsCm:armsError(driver),
  deterministicSamples:30,jsonZipAndEmbeddedPdf:true,evaluatorMeanMsByScenario:cpu,denseMetrics},null,2));

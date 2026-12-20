import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Raycaster,Vector3} from 'three';
import {CREATURES,CREATURE_SCALE_PRESETS,MONSTER_EXPRESSIONS,sanitizeCreatureLook} from '../src/studio/creatureCatalog.ts';
import {createCreatureRig} from '../src/studio/creatureRig.ts';
import {creatureOriginalDimensions,interpolateCreatureSize,measureCreaturePose,resolveCreatureSize} from '../src/studio/creatureScale.ts';
import {inspectStoryboardPreflight,buildEpisodeFromStoryboardStaged} from '../src/studio/storyboardImportEngine.ts';
import {exportEpisodeJsonDocument,parseImportedEpisodeJsonText} from '../src/studio/episodeStorage.ts';
import {exportEpisodeZipPackage,stageAndValidateEpisodeZipImport} from '../src/studio/episodeZipBundle.ts';
import {evaluateWorldProductionFrame} from '../src/studio/ikCollisionEngine.ts';
import {evaluateProductionCamera} from '../src/studio/cameraEngine.ts';
import {monsterRefinementFixture} from './monster-refinement-fixture.ts';

const v=(x,y,z)=>({x,y,z});
const near=(a,b,delta=.02)=>assert.ok(Math.abs(a-b)<delta,`${a} vs ${b}`);
const one=v(1,1,1);
const monsterResults=[];
for(const spec of CREATURES.filter(asset=>asset.category==='monster')){
  const rig=createCreatureRig(spec);
  const signatures=new Set();
  const renderMeshes=[];
  for(const expression of MONSTER_EXPRESSIONS){
    const pose=measureCreaturePose(spec.id,one,0,.62,spec.naturalMotion,expression);
    signatures.add(JSON.stringify([pose.minCm,pose.maxCm,pose.anchors]));
  }
  assert.ok(signatures.size>=4,spec.id);
  rig.animate(.62,spec.naturalMotion,'threatening');
  rig.root.updateMatrixWorld(true);
  rig.root.traverseVisible(node=>{if(node.isMesh)renderMeshes.push(node);});
  assert.ok(renderMeshes.length>=17,spec.id);
  const original=creatureOriginalDimensions(spec.id);
  const max=Math.max(original.x,original.y,original.z);
  const contactY=rig.joints.get('head').position.y*.78;
  const ray=new Raycaster();
  const hitAngles=[];
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    const from=new Vector3(Math.sin(a)*max*2,contactY,Math.cos(a)*max*2);
    for(const y of [contactY,contactY*.70,contactY*1.1]){
      ray.set(from,new Vector3(0,y,0).sub(from).normalize());
      if(ray.intersectObjects(renderMeshes,false).length){hitAngles.push(i*30);break;}
    }
  }
  assert.equal(hitAngles.length,12,spec.id+' geometry around rig');
  if(spec.id==='giant-spider')assert.equal([...rig.joints.keys()].filter(key=>key.startsWith('knee_')).length,8);
  if(spec.id==='mimic'){
    const lid=rig.joints.get('head');
    rig.animate(0,'idle','neutral');
    near(lid.rotation.x,0);
    assert.equal(rig.joints.get('mouth_contents').visible,false);
    rig.animate(.62,'react','threatening');
    assert.ok(lid.rotation.x<-.35);
    assert.equal(rig.joints.get('tongue').visible,true);
  }
  rig.dispose();
  monsterResults.push({id:spec.id,meshes:renderMeshes.length,joints:rig.joints.size,viewAnglesDeg:hitAngles,distinctPoseBounds:signatures.size});
}

for(const spec of CREATURES){
  const original=creatureOriginalDimensions(spec.id);
  const look={assetId:spec.id};
  for(const [name,scale] of Object.entries(CREATURE_SCALE_PRESETS)){
    const current=resolveCreatureSize({...look,scale});
    near(current.dimensions.y,original.y*scale);
    assert.ok(current.dimensions.x>0&&current.dimensions.z>0,name+' '+spec.id);
  }
  const pose=measureCreaturePose(spec.id,v(.3,1.6,2.1),34,.65,'idle','neutral');
  near(pose.minCm.y,0);
  for(const foot of pose.feet)assert.ok(foot.y>=-1e-6,spec.id);
}
const shadow=sanitizeCreatureLook({assetId:'shadow-being',dimensionsCm:{y:2000},
  instanceSizes:{small:{dimensionsCm:{x:14,y:30,z:15}},giant:{dimensionsCm:{x:750,y:2000,z:960}}}});
near(resolveCreatureSize(shadow).dimensions.y,2000);
near(resolveCreatureSize(shadow,'small').dimensions.y,30);
near(resolveCreatureSize(shadow,'giant').dimensions.z,960);
near(resolveCreatureSize({assetId:'cat-tabby',dimensionsCm:{y:2000}}).dimensions.y,2000);
const proportional=resolveCreatureSize({assetId:'cat-tabby',dimensionsCm:{y:2000},proportionsLocked:true});
near(proportional.dimensions.y,2000);
near(proportional.scaleXYZ.x,proportional.scaleXYZ.y);
near(proportional.scaleXYZ.z,proportional.scaleXYZ.y);
near(resolveCreatureSize({assetId:'giant-spider',dimensionsCm:{x:0,y:90000}}).dimensions.y,20000);
near(resolveCreatureSize(sanitizeCreatureLook({assetId:'giant-spider',dimensionsCm:{x:0}})).dimensions.x,.5);
assert.deepEqual(interpolateCreatureSize(one,v(3,5,9),.5).scaleXYZ,v(2,3,5));
const ground=measureCreaturePose('cat-tabby',v(.8,1.6,1.2),11,.24,'walk','neutral');
const planted=ground.feet.find(foot=>foot.y===Math.min(...ground.feet.map(f=>f.y)));
const ikGoal=v(planted.x,planted.y+7-ground.offsetY,planted.z);
const grounded=measureCreaturePose('cat-tabby',v(.8,1.6,1.2),11,.24,'walk','neutral',undefined,{[planted.name]:ikGoal},ground.offsetY);
assert.ok(Object.keys(grounded.joints).length>=2);
const newFoot=grounded.feet.find(foot=>foot.name===planted.name);
assert.ok(newFoot.y>planted.y+1);
assert.deepEqual(measureCreaturePose('cat-tabby',v(.8,1.6,1.2),11,.24,'walk','neutral'),ground);

const raw=monsterRefinementFixture('scale').storyboard;
raw.cast=[{castId:'test-cat',name:'Kucing',kind:'npc',creature:{assetId:'cat-tabby',
  scale:1,instanceSizes:{mini:{scale:.25},giant:{dimensionsCm:v(120,210,140)}}}}];
raw.world.fantasyCues=[{id:'fx',presetId:'portal',locationId:raw.world.defaultLocationId,positionCm:v(0,2,0),
  attachment:{kind:'actor',id:'giant',anchor:'head'},startSec:0,durationSec:10}];
raw.world.locations[0].modules=[{id:'wall',kind:'box',role:'wall',material:'concrete',solid:true,colorHex:'#808070',
  centerCm:v(0,72,168),sizeCm:v(400,144,17)}];
const placements=[
  {castId:'test-cat',actorId:'mini',positionCm:v(-108,0,-150),creatureMotion:'walk',rootMode:'root_motion',yawDeg:0,
    pathWaypointsCm:[{...v(-108,0,-150),timeSec:0},{...v(-108,0,60),timeSec:1.8}]},
  {castId:'test-cat',actorId:'giant',positionCm:v(96,0,-100),creatureMotion:'walk',lookAtTargetCm:v(250,120,300),
    pathWaypointsCm:[{...v(96,0,-100),timeSec:0},{...v(96,0,285),timeSec:2.6}]},
];
const defaultShot=raw.scenes[0].shots[0];
raw.scenes=[{...raw.scenes[0],castIds:['test-cat'],shots:[
  {...defaultShot,id:'alpha',durationSec:3,castRefs:[],castPlacements:placements,
    cameraSpec:{shotType:'wide',moveType:'follow',positionCm:v(360,190,440),subjectRef:{kind:'actor',id:'giant'},followOffsetCm:v(300,105,270)}},
  {...defaultShot,id:'beta',durationSec:3,castRefs:[],castPlacements:[
    {castId:'test-cat',actorId:'mini',creatureMotion:'idle'},
    {castId:'test-cat',actorId:'giant',creatureMotion:'idle'},
  ]},
]}];
const ctx={presets:[],modularItems:[],storedHairs:[],bundledHairs:[],storedAccessories:[],modularBinaries:new Map()};
const checked=inspectStoryboardPreflight(JSON.stringify(raw),{sourceKind:'json',sourceFileName:'sizes.json'},ctx,[]);
assert.ok(checked.ok&&checked.report.canCommit,JSON.stringify(checked).slice(0,1000));
const built=await buildEpisodeFromStoryboardStaged(checked.report,{resolutionCtx:ctx,existingEpisodes:[]});
assert.ok(built.ok,built.error);
const episode=built.episode;
const at=t=>evaluateWorldProductionFrame(episode,t);
const firstFrame=at(.63);
const end=at(2.72);
const next=at(3.02);
const byId=(frame,id)=>frame.world.creatureActors.find(actor=>actor.actorId===id);
const giant=byId(firstFrame,'giant'),small=byId(firstFrame,'mini');
assert.ok(giant.targetYawRad>.1);
assert.equal(end.world.creatureActors.length,2);
assert.ok(byId(end,'giant').blocked);
assert.ok(byId(end,'giant').positionCm.z<168);
near(byId(end,'mini').positionCm.z,60);
assert.deepEqual(byId(next,'giant').scaleXYZ,giant.scaleXYZ);
assert.deepEqual(byId(next,'mini').scaleXYZ,small.scaleXYZ);
near(byId(next,'giant').positionCm.z,byId(end,'giant').positionCm.z,.1);
const effect=firstFrame.world.fantasyFrames[0];
near(effect.positionCm.y,giant.anchorsCm.head.y+2*giant.scaleXYZ.y);
const tracked=evaluateProductionCamera(firstFrame);
near(tracked.targetCm.y,(giant.boundsCm.min.y+giant.boundsCm.max.y)*.5);
assert.deepEqual(at(.63).world.creatureActors,firstFrame.world.creatureActors);

const input=exportEpisodeJsonDocument(episode);
const json=parseImportedEpisodeJsonText(input.jsonText,[]);
assert.ok(json.ok,json.error);
const zip=await exportEpisodeZipPackage(json.episode,ctx);
const restored=await stageAndValidateEpisodeZipImport(await zip.blob.arrayBuffer(),[]);
assert.ok(restored.ok,restored.error);
assert.deepEqual(restored.staged.episode.cast[0].creature,episode.cast[0].creature);
assert.deepEqual(evaluateWorldProductionFrame(restored.staged.episode,.63).world.creatureActors,firstFrame.world.creatureActors);
const rootPlacement=episode.scenes[0].shots[0].castPlacements.find(p=>p.actorId==='mini');
delete rootPlacement.pathWaypointsCm;
const moved=byId(at(1),'mini');
near(moved.positionCm.z-rootPlacement.positionCm.z,85*.25);

for(const [name,count] of [['neutral',10],['cinematic',10],['scale',8]]){
  const prefix='docs/p2.5b/monster-refinement/'+name;
  const proof=JSON.parse(readFileSync(prefix+'-renders.json','utf8'));
  assert.equal(proof.frames.length,count);
  assert.equal(readFileSync(prefix+'-sheet.webp').subarray(8,12).toString(),'WEBP');
}
console.log(JSON.stringify({monsterResults,scaledSpecies:30,rigOrientationSamples:120,
  sizes:[.5,30,2000,20000],groundIk:{before:planted.y,after:newFoot.y},
  blockedAtCm:byId(end,'giant').positionCm.z,rootMotionCm:moved.positionCm.z-rootPlacement.positionCm.z,
  independentActors:2,continuity:true,cameraTracking:true,roundTrips:['Storyboard JSON','Episode JSON','ZIP'],renderFrames:28},null,2));

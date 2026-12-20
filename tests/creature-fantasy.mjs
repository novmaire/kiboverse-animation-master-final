import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {Box3,Group,Vector3} from 'three';
import {CREATURES,ANIMAL_EXPRESSIONS,MONSTER_EXPRESSIONS,CREATURE_BY_ID} from '../src/studio/creatureCatalog.ts';
import {MOTION_LIBRARY} from '../src/studio/motionLibrary.ts';
import {createCreatureRig} from '../src/studio/creatureRig.ts';
import {FANTASY_CUES,SPECIAL_ENVIRONMENTS,evaluateFantasyCues,sanitizeFantasyCue} from '../src/studio/fantasyCatalog.ts';
import {FantasyStage} from '../src/studio/fantasyStage.ts';
import {WORLD_LIBRARY} from '../src/studio/worldLibrary.ts';
import {addSpecialEnvironment} from '../src/studio/specialEnvironment.ts';
import {buildLocationGroup} from '../src/studio/worldBuilder.ts';
import {findWorldRoute} from '../src/studio/smartWorldPlacement.ts';
import {createEmptyEpisodeWorldState,evaluateWorldState,sanitizeEpisodeWorldState,validateRawWorldInput} from '../src/studio/worldEngine.ts';
import {inspectStoryboardPreflight,buildEpisodeFromStoryboardStaged} from '../src/studio/storyboardImportEngine.ts';
import {exportEpisodeJsonDocument,parseImportedEpisodeJsonText,remapEpisodeIdentifiers} from '../src/studio/episodeStorage.ts';
import {exportEpisodeZipPackage,stageAndValidateEpisodeZipImport} from '../src/studio/episodeZipBundle.ts';
import {evaluateWorldProductionFrame} from '../src/studio/ikCollisionEngine.ts';
import {evaluateProductionCamera} from '../src/studio/cameraEngine.ts';
import profiles from '../src/studio/permanentCharacters.json' with {type:'json'};
import {fantasyFixture} from './creature-fantasy-fixture.ts';

const catalog=JSON.parse(readFileSync('public/assets/world/p2.5b/catalog.json','utf8'));
const newEntries=catalog.items.filter(item=>item.collection==='fantasy');
assert.equal(WORLD_LIBRARY.length,267);
assert.equal(catalog.total,267);
assert.equal(MOTION_LIBRARY.length,40);
assert.equal(catalog.items.length-newEntries.length,215);
assert.equal(new Set(catalog.items.map(item=>item.id)).size,267);
for(const [group,count] of Object.entries({animal:20,monster:10,'special-environment':6,weather:6,vfx:10})){
  const entries=newEntries.filter(item=>item.category===group);
  assert.equal(entries.length,count);
  const evidence=JSON.parse(readFileSync('docs/p2.5b/creature-fantasy/'+group+'-renders.json','utf8'));
  assert.equal(evidence.frames.length,count);
  assert.deepEqual(new Set(evidence.frames.map(f=>f.id)),new Set(entries.map(item=>item.id)));
  const file=readFileSync('docs/p2.5b/creature-fantasy/'+group+'-sheet.webp');
  assert.equal(file.subarray(8,12).toString(),'WEBP');
  for(const item of entries){
    const thumb=readFileSync('public/assets/world/p2.5b/'+item.thumbnail);
    assert.equal(thumb.subarray(1,4).toString(),'PNG');
    assert.equal(thumb.readUInt32BE(16),160);
    assert.equal(thumb.readUInt32BE(20),120);
  }
}
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const pose=rig=>{
  rig.root.updateMatrixWorld(true);
  return [...rig.joints].map(([name,node])=>[name,...node.matrixWorld.elements]);
};
const reps=['cat-tabby','chicken','bird-parrot','fish-koi'].map(id=>CREATURE_BY_ID.get(id));
const validateRig=spec=>{
  const rig=createCreatureRig(spec);
  let modelCount=0;
  rig.root.traverse(node=>{
    if(node.isMesh){
      modelCount++;
      assert.ok(node.material.isMeshStandardMaterial);
      assert.ok(node.geometry.attributes.position.count>=7);
      assert.ok(node.scale.toArray().every(scale=>scale>0&&Number.isFinite(scale)),spec.id);
    }
  });
  assert.ok(modelCount>=9,spec.id);
  assert.ok(rig.joints.has('torso')&&rig.joints.has('head'),spec.id);
  const bounds=new Box3().setFromObject(rig.root).getSize(new Vector3());
  assert.ok(bounds.toArray().every((extent,i)=>extent/spec.dimensionsCm[i]>.19&&extent/spec.dimensionsCm[i]<2.05),spec.id+': '+bounds.toArray());
  const sample=(time,expression='neutral')=>{
    rig.animate(time,spec.naturalMotion,expression);
    return pose(rig);
  };
  const start=sample(.17);
  assert.notEqual(digest(start),digest(sample(.59)),spec.id+' motion');
  assert.deepEqual(sample(.17),start,spec.id+' seek');
  const options=spec.category==='monster'?MONSTER_EXPRESSIONS:ANIMAL_EXPRESSIONS;
  const expressions=options.map(expr=>digest(sample(.17,expr)));
  assert.equal(new Set(expressions).size,options.length,spec.id+' expressions');
  const tinted=createCreatureRig(spec,'#D77135');
  assert.ok(tinted.root.getObjectsByProperty('isMesh',true).some(mesh=>mesh.material.color.getHexString()==='d77135'));
  tinted.dispose();
  rig.dispose();
  return {id:spec.id,family:spec.family,meshes:modelCount,joints:rig.joints.size};
};
const representativeResults=reps.map(validateRig);
assert.equal(new Set(representativeResults.map(r=>r.family)).size,4);
const creatures=CREATURES.map(validateRig);

let world=createEmptyEpisodeWorldState();
const locations=[];
for(const [id] of SPECIAL_ENVIRONMENTS){
  const result=addSpecialEnvironment(world,id);
  world=result.world;
  const loc=result.location;
  const clean=sanitizeEpisodeWorldState(world).locations.find(l=>l.locationId===loc.locationId);
  assert.ok(clean.modules.length>=15&&clean.walkableAreas.length&&clean.cameraAnchors.length>=2,id);
  assert.equal(clean.modules.length,loc.modules.length,id);
  const model=buildLocationGroup(clean);
  const size=new Box3().setFromObject(model).getSize(new Vector3());
  assert.ok(size.x>1&&size.y>1&&size.z>1,id);
  const evaluated=evaluateWorldState(world,loc.locationId,1,[]);
  assert.deepEqual(evaluated.missingAssets,[],id);
  const route=loc.productionRoutes[0].pointsCm;
  assert.ok(route.slice(1).every((point,i)=>findWorldRoute(world,loc,route[i],point)),id+' primary path');
  locations.push({id,modules:clean.modules.length,props:evaluated.props.length,route:true,anchors:clean.cameraAnchors.length});
}
assert.deepEqual(validateRawWorldInput(world).filter(issue=>issue.severity==='error'),[]);

const defaultPoint={x:0,y:0,z:0};
const cues=FANTASY_CUES.map(({id})=>sanitizeFantasyCue({id,locationId:'test',shotId:'shot',presetId:id,
  startSec:.25,durationSec:2,positionCm:defaultPoint,attachment:{kind:'actor',id:'test-actor'}}));
const getFrames=time=>evaluateFantasyCues(cues,'test','shot',2,time,()=>({positionCm:{x:12,y:7,z:32},yawDeg:90}));
assert.equal(getFrames(2.24).length,0);
assert.equal(getFrames(4.25).length,0);
assert.deepEqual(getFrames(2.62),getFrames(2.62));
assert.deepEqual(evaluateFantasyCues(cues,'test','other-shot',2,2.6,()=>undefined),[]);
const signature=(stageRoot)=>{
  const values=[];
  stageRoot.traverse(node=>{
    if(node.visible&&node.geometry){
      const data=node.geometry.getAttribute('position').array;
      const drawRange=node.geometry.drawRange;
      values.push([node.material.opacity,node.material.color.getHex(),node.position.toArray(),node.rotation.toArray(),
        Array.from(data.slice(0,Number.isFinite(drawRange.count)?drawRange.count*3:data.length))]);
    }
  });
  return digest(values);
};
const fx=FANTASY_CUES.map(({id})=>{
  const root=new Group(),stage=new FantasyStage(root);
  const show=t=>stage.update([],getFrames(t).filter(f=>f.id===id));
  show(2.79);
  assert.equal(root.children.length,1);
  assert.deepEqual(getFrames(2.92).find(f=>f.id===id).positionCm,{x:12,y:7,z:32});
  const snapshot=signature(root);
  show(3.29);
  assert.notEqual(signature(root),snapshot,id+' requires different rendered stage samples');
  show(2.79);
  assert.equal(signature(root),snapshot,id+' seek must reproduce GPU inputs');
  stage.dispose();
  assert.equal(root.children.length,0);
  return id;
});
assert.equal(fx.length,16);

const fixture=fantasyFixture('demo');
const ctx={presets:profiles.slice(0,2),modularItems:[],storedHairs:[],bundledHairs:[],storedAccessories:[],modularBinaries:new Map()};
const preflight=inspectStoryboardPreflight(JSON.stringify(fixture.storyboard),
  {sourceKind:'json',sourceFileName:'creature-fantasy.json'},ctx,[]);
assert.ok(preflight.ok&&preflight.report.canCommit,JSON.stringify(preflight));
const built=await buildEpisodeFromStoryboardStaged(preflight.report,{resolutionCtx:ctx,existingEpisodes:[]});
assert.ok(built.ok,built.error);
const episode=built.episode;
const active=t=>evaluateWorldProductionFrame(episode,t).world;
const first=active(.63),later=active(2.15);
assert.equal(first.creatureActors.length,3);
assert.equal(first.fantasyFrames.length,3);
assert.ok(episode.cast.filter(c=>c.creature).every(c=>c.validationStatus==='valid'&&!c.assetRefs.hairAssetId));
assert.equal(evaluateWorldProductionFrame(episode,.63).actors.filter(a=>a.member.creature).length,0);
assert.notDeepEqual(first.creatureActors[0].positionCm,later.creatureActors[0].positionCm);
assert.deepEqual(active(.63).fantasyFrames,first.fantasyFrames);
const attached=first.fantasyFrames.find(cue=>cue.presetId==='magic-particles');
const cat=first.creatureActors.find(actor=>actor.castId==='cat-tabby');
assert.equal(attached.positionCm.y,cat.positionCm.y+69);
assert.equal(attached.positionCm.x,cat.positionCm.x);
const targeted=evaluateWorldProductionFrame(episode,.63);
targeted.activeShot.shot.cameraSpec={...targeted.activeShot.shot.cameraSpec,subjectRef:{kind:'actor',id:'cat-tabby'},lookAtActorId:'cat-tabby'};
const trackingCamera=evaluateProductionCamera(targeted);
assert.ok(trackingCamera.ready);
assert.ok(Math.abs(trackingCamera.targetCm.x-(cat.boundsCm.min.x+cat.boundsCm.max.x)*.5)<.02);
assert.ok(Math.abs(trackingCamera.targetCm.z-(cat.boundsCm.min.z+cat.boundsCm.max.z)*.5)<.02);

const json=exportEpisodeJsonDocument(episode);
const imported=parseImportedEpisodeJsonText(json.jsonText,[]);
assert.ok(imported.ok,imported.error);
assert.deepEqual(imported.episode.cast,JSON.parse(JSON.stringify(episode.cast)));
assert.deepEqual(imported.episode.world.fantasyCues,episode.world.fantasyCues);
const copy=remapEpisodeIdentifiers(imported.episode,{copyAudioBinaries:false,targetEpisodeId:'fantasy-copy'});
assert.notEqual(copy.world.fantasyCues[0].shotId,episode.world.fantasyCues[0].shotId);
assert.equal(evaluateWorldProductionFrame(copy,.63).world.fantasyFrames.length,3);
const zip=await exportEpisodeZipPackage(episode,ctx);
const restored=await stageAndValidateEpisodeZipImport(await zip.blob.arrayBuffer(),[]);
assert.ok(restored.ok,restored.error);
assert.deepEqual(restored.staged.episode.world.fantasyCues,episode.world.fantasyCues);
assert.equal(evaluateWorldProductionFrame(restored.staged.episode,.63).world.creatureActors.length,3);
const demo=JSON.parse(readFileSync('docs/p2.5b/creature-fantasy/demo-renders.json','utf8'));
assert.equal(demo.frames.length,24);
assert.ok(demo.frames.every(frame=>frame.creatures.length===3&&frame.effects.length===3));
assert.equal(readFileSync('docs/p2.5b/creature-fantasy/demonstration.gif').subarray(0,6).toString(),'GIF89a');
console.log(JSON.stringify({catalog:catalog.total,representativeResults,creatures,locations,fx,roundTrips:['JSON','duplicate','ZIP'],demoFrames:24},null,2));

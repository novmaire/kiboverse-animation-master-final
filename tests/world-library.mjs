import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PerspectiveCamera,Vector3} from 'three';
import {WORLD_LIBRARY,addLibraryEnvironment,applyLibrarySky} from '../src/studio/worldLibrary.ts';
import {addLibraryBuilding} from '../src/studio/worldLibraryBuildings.ts';
import {createEmptyEpisodeWorldState,evaluateWorldState,getResolvedPropDef,sanitizeEpisodeWorldState,validateRawWorldInput} from '../src/studio/worldEngine.ts';
import {inspectStoryboardPreflight,buildEpisodeFromStoryboardStaged} from '../src/studio/storyboardImportEngine.ts';
import {evaluateWorldProductionFrame} from '../src/studio/ikCollisionEngine.ts';
import {evaluateProductionCamera} from '../src/studio/cameraEngine.ts';
import {buildParametricPropGroup} from '../src/studio/worldBuilder.ts';
import {findWorldRoute,fitWorldProp} from '../src/studio/smartWorldPlacement.ts';

const readJson=path=>JSON.parse(readFileSync(path,'utf8'));
const catalogPath='public/assets/world/p2.5b/';
const combined=readJson(catalogPath+'catalog.json');
const items=combined.items.filter(item=>!item.extension&&!item.collection);
const categoryCounts=Object.fromEntries([...new Set(items.map(item=>item.category))]
  .map(category=>[category,items.filter(item=>item.category===category).length]));
const catalog={items,total:items.length,categoryCounts};
assert.equal(catalog.total,164);
assert.equal(WORLD_LIBRARY.filter(item=>!item.extension&&!item.collection).length,catalog.total);
assert.equal(new Set(catalog.items.map(entry=>entry.id)).size,catalog.total);
assert.deepEqual(Object.values(catalog.categoryCounts).sort((a,b)=>a-b),[10,10,10,14,20,20,20,25,35]);
const empty=createEmptyEpisodeWorldState();
const {world:sampleWorld,location:sampleLocation}=addLibraryEnvironment(empty,'city-park');
const sampleProps=catalog.items.filter(entry=>entry.source==='procedural-3d');
const sampleInstances=sampleProps.map(({reference,id},i)=>({instanceId:id,propId:reference,locationId:sampleLocation.locationId,
  positionCm:{x:(i%10)*300,y:0,z:Math.floor(i/10)*300}}));
const evaluatedProps=evaluateWorldState({...sampleWorld,propInstances:sampleInstances},sampleLocation.locationId,0).props;
assert.equal(evaluatedProps.length,110);
for(const prop of evaluatedProps){
  assert.equal(prop.isMissingAsset,false,prop.instanceId);
  const group=buildParametricPropGroup(prop);
  let meshes=0;
  const materials=new Set();
  group.traverse(child=>{
    if(!child.isMesh)return;
    assert.ok(child.geometry.getAttribute('position').count>0,prop.instanceId);
    meshes++;
    child.geometry.dispose();
    for(const material of Array.isArray(child.material)?child.material:[child.material])materials.add(material);
  });
  for(const material of materials)material.dispose();
  assert.ok(meshes>0,prop.instanceId);
}
for(const [i,entry] of catalog.items.entries()){
  assert.equal(WORLD_LIBRARY[i].id,entry.id);
  assert.equal(readFileSync(catalogPath+entry.thumbnail).subarray(0,8).toString('hex'),'89504e470d0a1a0a',entry.id);
  if(entry.source==='procedural-3d'){
    const def=getResolvedPropDef(empty,entry.reference);
    assert.ok(def,entry.id);
    assert.ok(Object.values(def.dimensionsCm).every(v=>v>0),entry.id);
    if(!entry.reused)assert.ok(def.parts.length>=2,entry.id);
  }else if(entry.category==='building'||entry.category==='environment'){
    const added=entry.category==='building'?addLibraryBuilding(empty,entry.id):addLibraryEnvironment(empty,entry.id);
    assert.deepEqual(validateRawWorldInput(added.world).filter(issue=>issue.severity==='error'),[],entry.id);
    const [loc]=sanitizeEpisodeWorldState(added.world).locations;
    assert.equal(loc.modules.length,entry.modules,entry.id);
    assert.ok(added.world.propInstances.every(instance=>getResolvedPropDef(added.world,instance.propId)),entry.id);
    const duplicate=entry.category==='building'?addLibraryBuilding(added.world,entry.id):addLibraryEnvironment(added.world,entry.id);
    assert.notEqual(duplicate.location.locationId,loc.locationId,entry.id);
    assert.ok(loc.modules.length>0&&(loc.cameraAnchors?.length??0)>0,entry.id);
    if(entry.category==='building'){
      assert.ok(loc.modules.some(m=>m.role==='window'&&m.material==='glass'),entry.id);
      assert.ok(added.world.propInstances.length>1,entry.id);
    }
  }else if(entry.category==='sky'){
    const loc=applyLibrarySky(addLibraryEnvironment(empty,'city-park').location,entry.id);
    assert.deepEqual(loc.palette,entry.palette,entry.id);
  }else {
    assert.ok(entry.lighting,entry.id);
  }
}
const doorRoutes=[];
for(const id of ['modern-house','school','hospital']){
  const {world,location}=addLibraryBuilding(empty,id);
  const front=location.cameraAnchors[0].targetCm.z;
  const route=findWorldRoute(world,location,{x:0,y:0,z:front+220},{x:0,y:0,z:front-320});
  assert.ok(route?.length,id);
  doorRoutes.push(id);
}
const planterDef=getResolvedPropDef(sampleWorld,'p25b_planter');
const preferred={instanceId:'test_planter',propId:planterDef.propId,locationId:sampleLocation.locationId,positionCm:{x:503,y:67,z:207}};
const first=fitWorldProp(sampleWorld,sampleLocation,planterDef,preferred,{gridCm:20,relocate:true});
assert.ok(first.ok);
assert.equal(first.instance.positionCm.y,0);
assert.equal(first.instance.positionCm.x%20,0);
const updated={...sampleWorld,propInstances:[...sampleWorld.propInstances,first.instance]};
const second=fitWorldProp(updated,sampleLocation,planterDef,{...preferred,instanceId:'test_duplicate'},{gridCm:20,relocate:true});
assert.ok(second.ok);
assert.notDeepEqual(second.instance.positionCm,first.instance.positionCm);

const payload=readJson('docs/p2.5b/storyboard-review.json');
const ctx={presets:readJson('src/studio/permanentCharacters.json').slice(0,2),
  modularItems:[],storedHairs:[],bundledHairs:[],storedAccessories:[],modularBinaries:new Map()};
const preflight=inspectStoryboardPreflight(JSON.stringify(payload),{sourceKind:'json',sourceFileName:'storyboard-review.json'},ctx,[]);
assert.ok(preflight.ok,JSON.stringify(preflight));
assert.ok(preflight.report.canCommit,JSON.stringify(preflight.report.fatalErrors));
const built=await buildEpisodeFromStoryboardStaged(preflight.report,{resolutionCtx:ctx,existingEpisodes:[]});
assert.ok(built.ok,JSON.stringify(built));
const aspect=9/16;
const framing=[];
for(const time of [1,4,7,10,13,16]){
  const frame=evaluateWorldProductionFrame(built.episode,time);
  const evaluated=evaluateProductionCamera(frame,{aspectOverride:aspect});
  const camera=new PerspectiveCamera(evaluated.verticalFovDeg,aspect,1,50000);
  const {x,y,z}=evaluated.positionCm;
  camera.position.set(x,y,z);
  const target=evaluated.targetCm;
  camera.lookAt(target.x,target.y,target.z);
  camera.updateMatrixWorld();
  const actors=frame.actors.filter(actor=>actor.visible);
  assert.equal(actors.length,2);
  const margins=actors.map(actor=>{
    const {x,y,z}=actor.positionCm;
    const viewRight=new Vector3(1,0,0).applyQuaternion(camera.quaternion);
    const extent=actor.metricsCm.capsuleRadiusCm*1.58;
    let edge=0;
    for(const height of [0,actor.metricsCm.heightCm+9]){
      for(const side of [-1,1]){
        const p=new Vector3(x,y+height,z).addScaledVector(viewRight,side*extent).project(camera);
        edge=Math.max(edge,Math.abs(p.x),Math.abs(p.y));
      }
    }
    return 1-edge;
  });
  framing.push({time,position:evaluated.positionCm,target:evaluated.targetCm,margins:margins.map(m=>Number(m.toFixed(3))),cameraAdjusted:evaluated.collisionAdjusted});
}
console.log(JSON.stringify({total:catalog.total,byCategory:catalog.categoryCounts,propsWithMeshes:evaluatedProps.length,reusedProps:catalog.items.filter(item=>item.reused).length,doorRoutes,framing},null,2));
assert.ok(framing.every(frame=>frame.margins.every(margin=>margin>0.03)));

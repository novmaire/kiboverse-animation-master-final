import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PDFDocument} from 'pdf-lib';
import profiles from '../src/studio/permanentCharacters.json' with {type:'json'};
import {inspectStoryboardPreflight,buildEpisodeFromStoryboardStaged,extractStoryboardFromFile} from '../src/studio/storyboardImportEngine.ts';
import {exportEpisodeJsonDocument,parseImportedEpisodeJsonText,remapEpisodeIdentifiers} from '../src/studio/episodeStorage.ts';
import {exportEpisodeZipPackage,stageAndValidateEpisodeZipImport} from '../src/studio/episodeZipBundle.ts';
import {evaluateWorldProductionFrame} from '../src/studio/ikCollisionEngine.ts';
import {evaluateProductionCamera} from '../src/studio/cameraEngine.ts';
import {findWorldRoute} from '../src/studio/smartWorldPlacement.ts';
import {evaluateWorldState,getResolvedPropDef,sampleEvaluatedGroundCm} from '../src/studio/worldEngine.ts';
import {resolveCreatureSize} from '../src/studio/creatureScale.ts';
import {resolveSmartAsset} from '../src/studio/smartAssetResolution.ts';
import {BLOCK_LENGTH_CM,expandWorldLocation} from '../src/studio/worldAutoExpansion.ts';

const v=(x,y,z)=>({x,y,z});
const ctx={presets:profiles.slice(0,2),modularItems:[],storedHairs:[],bundledHairs:[],storedAccessories:[],modularBinaries:new Map()};
const fileIds=['test-a-perumahan-kota','test-b-aktivitas-interior','test-c-dunia-anomali'];
const fixtures=fileIds.map(id=>JSON.parse(readFileSync('docs/p2.5c1/'+id+'.json','utf8')));
const preflight=(raw,episodes=[])=>inspectStoryboardPreflight(JSON.stringify(raw),{sourceKind:'json',sourceFileName:'fixture.json'},ctx,episodes);
async function importFixture(raw,extra={}){
  const check=preflight(raw,extra.existingEpisodes);
  assert.ok(check.ok,JSON.stringify(check).slice(0,1400));
  const report=check.report;
  assert.ok(report.canCommit&&report.productionReady,JSON.stringify({errors:report.fatalErrors,missing:report.missingAssets}));
  const built=await buildEpisodeFromStoryboardStaged(report,{resolutionCtx:ctx,existingEpisodes:[],...extra});
  assert.ok(built.ok,built.error);
  return {report,episode:built.episode};
}
const [A,B,C]=await Promise.all(fixtures.map(raw=>importFixture(raw)));
assert.equal(A.episode.world.locations.length,2);
assert.equal(A.episode.scenes[0].locationId,A.episode.scenes[2].locationId);
assert.equal(A.report.assembly.environmentNpc,2);
assert.equal(A.episode.durationSec,17);
assert.equal(B.report.summary.schemaVersion,1);
assert.equal(B.episode.cast.find(c=>c.castId==='nara').validationStatus,'valid');
assert.equal(B.episode.world.propInstances.filter(p=>p.instanceId==='ponsel-kibo').length,1);
assert.equal(C.report.assembly.animals,1);
assert.equal(C.report.assembly.monsters,1);
assert.equal(resolveCreatureSize(C.episode.cast.find(c=>c.castId==='bayangan').creature).dimensions.y,2000);
assert.ok(C.episode.world.fantasyCues.some(c=>c.attachment?.id==='bayangan'));

const seedAgain=await importFixture(fixtures[0]);
assert.deepEqual(seedAgain.episode.world,A.episode.world);
const p=A.episode.world.locations.find(l=>l.locationId==='perumahan');
const stats=A.report.assembly.locations.find(l=>l.locationId==='perumahan');
assert.equal(stats.tiles,2);
assert.ok(stats.modules>stats.beforeModules+300);
const asphalt=p.modules.filter(m=>m.role==='floor'&&m.material==='asphalt');
const roadEnds=asphalt.filter(m=>m.id.endsWith('__main')).sort((a,b)=>a.centerCm.z-b.centerCm.z);
assert.equal(roadEnds.length,2);
assert.ok(Math.abs(roadEnds[0].centerCm.z+roadEnds[0].sizeCm.z*.5-(roadEnds[1].centerCm.z-roadEnds[1].sizeCm.z*.5))<1);
const main=asphalt.find(m=>m.id===p.locationId+'_set_0');
assert.ok(main&&roadEnds[0].centerCm.z-roadEnds[0].sizeCm.z*.5<=main.centerCm.z+main.sizeCm.z*.5);
const expansionPed=p.productionRoutes.find(r=>r.id.includes('_north_ped_')&&r.pointsCm[0].x>0);
assert.ok(expansionPed?.pointsCm.length===3);
const routes=expansionPed.pointsCm;
const worldState=evaluateWorldState(A.episode.world,'perumahan',0,[]);
const levels=routes.map((point,i)=>sampleEvaluatedGroundCm(p,worldState.colliders,point.x,point.z,point.y));
assert.ok(Math.max(...levels)-Math.min(...levels)<8);
for(let i=1;i<routes.length;i++)assert.ok(findWorldRoute(A.episode.world,p,routes[i-1],routes[i]));
const seam=p.assembly.seams.north;
const routeProps=A.episode.world.propInstances.filter(prop=>prop.instanceId.includes('__auto_cell_north')&&
  /__(tree|car|street)_/.test(prop.instanceId));
assert.ok(routeProps.length>5&&routeProps.every(prop=>Math.abs(prop.positionCm.x-seam.axis)>=260));
assert.ok(routeProps.every(prop=>getResolvedPropDef(A.episode.world,prop.propId)));

const a1=evaluateWorldProductionFrame(A.episode,3.1);
const a2=evaluateWorldProductionFrame(A.episode,5.9);
const kiboAt=frame=>frame.actors.find(a=>a.castMemberId==='kibo');
assert.ok(kiboAt(a2).positionCm.z>kiboAt(a1).positionCm.z+950);
assert.ok(evaluateProductionCamera(evaluateWorldProductionFrame(A.episode,8)).ready);
const bFrame1=evaluateWorldProductionFrame(B.episode,4.7);
const bFrame2=evaluateWorldProductionFrame(B.episode,12);
const accessFrame=evaluateWorldProductionFrame(B.episode,6.82);
assert.ok(accessFrame.actors.find(actor=>actor.castMemberId==='lumi').positionCm.x < -35);
assert.equal(bFrame1.world.location.locationId,bFrame2.world.location.locationId);
assert.deepEqual(bFrame1.world.propsById['ponsel-kibo'].positionCm,bFrame2.world.propsById['ponsel-kibo'].positionCm);
assert.ok((bFrame2.world.propsById['ponsel-kibo'].state.custom?.openRatio??0)>.4);
const cFrame=evaluateWorldProductionFrame(C.episode,6.3);
assert.equal(cFrame.world.creatureActors.length,2);
assert.equal(cFrame.world.fantasyFrames.length,3);
assert.ok(evaluateProductionCamera(cFrame,{aspectOverride:4/3}).ready);
const giant=cFrame.world.creatureActors.find(a=>a.castId==='bayangan');
assert.ok(giant.boundsCm.max.y-giant.boundsCm.min.y>1800);
assert.ok(C.episode.world.locations[0].productionRoutes.some(route=>route.id.includes('__auto_cell')));

const saved=exportEpisodeJsonDocument(A.episode);
const recovered=parseImportedEpisodeJsonText(saved.jsonText,[]);
assert.ok(recovered.ok,recovered.error);
assert.deepEqual(recovered.episode.world.locations,A.episode.world.locations);
const packageData=await exportEpisodeZipPackage(C.episode,ctx);
const reopened=await stageAndValidateEpisodeZipImport(await packageData.blob.arrayBuffer(),[]);
assert.ok(reopened.ok,reopened.error);
assert.deepEqual(reopened.staged.episode.world,C.episode.world);
const duplicate=remapEpisodeIdentifiers(A.episode,{copyAudioBinaries:false,targetEpisodeId:'auto-copy'});
assert.equal(duplicate.world.locations[0].assembly.tiles.north,2);
assert.deepEqual(expandWorldLocation(duplicate.world,'perumahan','north',2).world,duplicate.world);

const lockedWorld=structuredClone(A.episode.world);
const lockedLocation=lockedWorld.locations.find(l=>l.locationId==='perumahan');
const lockedProp=lockedWorld.propInstances.find(prop=>prop.instanceId.includes('__auto_cell_north_0__tree'));
lockedProp.positionCm.x+=121;
lockedLocation.assembly.lockedIds.push(lockedProp.instanceId);
const regenerated=expandWorldLocation(lockedWorld,'perumahan','north',2,{vegetation:'sepi'},true);
assert.ok(regenerated);
assert.deepEqual(regenerated.world.propInstances.find(p=>p.instanceId===lockedProp.instanceId),lockedProp);
assert.deepEqual(regenerated.world.locations.find(l=>l.locationId==='pusat-kota'),lockedWorld.locations.find(l=>l.locationId==='pusat-kota'));
assert.ok(regenerated.world.propInstances.length<lockedWorld.propInstances.length);
lockedLocation.assembly.locked=true;
assert.equal(expandWorldLocation(lockedWorld,'perumahan','north',4).world,lockedWorld);

const pdf=await PDFDocument.create();
pdf.addPage();
await pdf.attach(new TextEncoder().encode(JSON.stringify(fixtures[1])),'kiboverse-storyboard.json',{mimeType:'application/json'});
const bytes=await pdf.save();
const extracted=await extractStoryboardFromFile(new File([bytes],'test-b.pdf',{type:'application/pdf'}));
assert.ok(extracted.ok&&extracted.sourceKind==='pdf_embedded_json');
const pdfCheck=inspectStoryboardPreflight(extracted.rawText,extracted,ctx,[]);
assert.ok(pdfCheck.ok&&pdfCheck.report.productionReady);
assert.deepEqual(pdfCheck.report.assembly,B.report.assembly);

assert.equal(resolveSmartAsset('ponsel',['story']).resolution.match,'alias');
assert.equal(resolveSmartAsset({id:'not-an-asset',name:'Smartphone'},['story']).resolution.match,'missing');
assert.equal(resolveSmartAsset({id:'not-an-asset',name:'Smartphone',allowAlternative:true},['story']).resolution.match,'compatible');
assert.equal(resolveSmartAsset({name:'Smartphone',maxSizeCm:{x:1}},['story']).resolution.match,'missing');
const assetError=structuredClone(fixtures[0]);
assetError.world.autoBuild.locations[0].asset={id:'tidak-ada',name:'housing'};
const failure=preflight(assetError);
assert.ok(failure.ok&&!failure.report.canCommit&&!failure.report.productionReady);
assert.ok(failure.report.missingAssets.some(i=>i.code==='assembly_missing_asset'));

const buildMetrics=[A,B,C].map(({report,episode},i)=>({file:fileIds[i]+'.json',productionReady:report.productionReady,
  locations:episode.world.locations.length,scenes:report.summary.sceneCount,shots:report.summary.shotCount,
  narrationCues:report.summary.cueCount,cast:episode.cast.length,warnings:report.warnings.map(w=>w.code),
  plan:report.assembly.locations,assetResolutions:report.assembly.resolutions.length}));
console.log(JSON.stringify({fixtures:buildMetrics,deterministic:true,jsonZip:true,pdfEmbeddedJson:true,
  collisionRoute:{groundsCm:levels,kiboMovedCm:Math.round(kiboAt(a2).positionCm.z-kiboAt(a1).positionCm.z)},
  doorCrossed:true,locks:true,blockLengthCm:BLOCK_LENGTH_CM,giantCm:2000},null,2));

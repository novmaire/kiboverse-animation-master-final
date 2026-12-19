// Geometry, catalog and persistence checks, runnable after npm ci.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from 'three';
import { HEAD_SHAPE_PRESETS, createHeadGeometry, getHeadMetrics } from '../../src/studio/headEngine.ts';
import { CHARACTER_TYPE_OPTIONS } from '../../src/studio/bodyProfile.ts';
import { HAIR_COLLECTION, fitCollectionHair, getCollectionHair, HAIR_COLOR_PRESETS } from '../../src/studio/hairCollection.ts';
import { loadExternalHairFromBuffer, applyExternalHairTransform, sanitizeExternalHairConfig } from '../../src/studio/gltfHairLoader.ts';
import { resolveNpcCastInput } from '../../src/studio/episodeCastIntegration.ts';
import heroProfiles from '../../src/studio/permanentCharacters.json' with {type:'json'};

const root='public/assets/hair/p2.4b/';
const manifest=JSON.parse(readFileSync(root+'manifest.json','utf8'));
const metrics=[];
const getBytes=id=>readFileSync(root+id+'.glb');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const asBuffer=bytes=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
assert.equal(HAIR_COLLECTION.length,20);
assert.equal(new Set(HAIR_COLLECTION.map(h=>h.id)).size,20);
assert.equal(new Set(HAIR_COLLECTION.map(h=>h.sha256)).size,20);
assert.equal(new Set(HAIR_COLOR_PRESETS.map(([,color])=>color)).size,12);
assert.equal(hash(JSON.stringify(heroProfiles.slice(0,2))),'e1865377635f42dfc7785d74f75e61466762653d22a7eac6d4c4fbb707658c96');
const fixtures=HEAD_SHAPE_PRESETS.map(({config})=>{
  const geometry=createHeadGeometry(config);
  const shell=new T.Mesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide}));
  shell.position.y=getHeadMetrics(config).centerY;
  shell.updateMatrixWorld(true);
  return {config,shell};
});

const ray=new T.Raycaster();
for (const item of HAIR_COLLECTION) {
  const bytes=getBytes(item.id);
  assert.equal(bytes.length,item.bytes);
  assert.equal(hash(bytes),item.sha256);
  assert.equal(bytes.toString('ascii',0,4),'glTF');
  const asset=await loadExternalHairFromBuffer(asBuffer(bytes),item.file);
  assert.ok(asset.meshEntries.length>=1 && asset.meshEntries.length<=2);
  for(const {mesh} of asset.meshEntries) {
    assert.ok(mesh.geometry.index.count>0);
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
    assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite));
  }
  for(const {config:head,shell} of fixtures){
    const fit=fitCollectionHair(item,head);
    assert.deepEqual(sanitizeExternalHairConfig(JSON.parse(JSON.stringify(fit))),fit);
    applyExternalHairTransform(asset,fit,head);
    asset.rootGroup.updateMatrixWorld(true);
    const m=getHeadMetrics(head);
    let missing=0, protrusion=0, samples=0;
    for(const elevation of [.70,.96,1.18,1.40]) for(let step=0;step<16;step++){
      const az=2*Math.PI*step/16;
      if(item.intentionalScalp && Math.cos(az)>.12)continue;
      if(!item.intentionalScalp && elevation<.83 && Math.cos(az)>.30)continue;
      if(item.flow==='back' && elevation<1.15 && Math.cos(az)>.30)continue;
      const direction=new T.Vector3(Math.sin(az)*Math.cos(elevation),Math.sin(elevation),Math.cos(az)*Math.cos(elevation));
      ray.set(new T.Vector3(0,m.centerY,0).addScaledVector(direction,2),direction.negate());
      const skin=ray.intersectObject(shell)[0], hair=ray.intersectObject(asset.rootGroup,true)[0];
      if(!skin)continue;
      samples++;
      if(!hair)missing++;
      else protrusion=Math.max(protrusion,hair.distance-skin.distance);
    }
    let blockedEyes=0;
    for(const x of [-.14,-.09,.09,.14]){
      ray.set(new T.Vector3(x*head.width/.82,m.centerY+.035,2),new T.Vector3(0,0,-1));
      const skin=ray.intersectObject(shell)[0], hair=ray.intersectObject(asset.rootGroup,true)[0];
      if(skin && hair && hair.distance<skin.distance-.006)blockedEyes++;
    }
    metrics.push({id:item.id,head:head.shape,samples,missing,protrusion:+protrusion.toFixed(4),blockedEyes});
  }
  asset.dispose();
  if(process.env.HAIR_QA_PROGRESS)console.error(item.id, metrics.slice(-fixtures.length).map(({head,missing,protrusion,blockedEyes})=>[head,missing,protrusion,blockedEyes]));
}

const ctx={modularItems:[],storedHairs:[],bundledHairs:[],presets:[]};
for(const {id} of CHARACTER_TYPE_OPTIONS){
  const input={name:'NPC',castId:'test_'+id,smartNpc:true,characterType:id};
  const member=resolveNpcCastInput(input,'episode','draft',ctx);
  assert.equal(member.validationStatus,'valid');
  assert.ok(getCollectionHair(member.assetRefs.hairAssetId));
  assert.deepEqual(member.snapshotConfig,resolveNpcCastInput({...input,name:'Renamed'},'episode','draft',ctx).snapshotConfig);
}
const selected=resolveNpcCastInput({name:'NPC',castId:'numeric',smartNpc:true,characterType:'male_adult',
  profession:'office_worker',environment:'office'},'ep','draft',ctx);
assert.equal(selected.assetRefs.hairAssetId,'hm06');
for(const item of HAIR_COLLECTION){
  const result=resolveNpcCastInput({name:'NPC',smartNpc:true,hairId:item.code,hairColor:'#C5A36B',headShape:'wide_boxy'},'ep','draft',ctx);
  assert.equal(result.assetRefs.hairAssetId,item.id);
  assert.equal(result.snapshotConfig.externalConfig.materialMode,'override');
  assert.equal(result.snapshotConfig.externalConfig.fitVersion,4);
  assert.equal(result.snapshotConfig.head.shape,'wide_boxy');
}
const worst=metrics.filter(r=>r.missing>0||r.protrusion>.015||r.blockedEyes>0);
console.log(JSON.stringify({totalGlbBytes:manifest.assets.reduce((sum,h)=>sum+h.bytes,0),
  models:HAIR_COLLECTION.length,bodyTypes:CHARACTER_TYPE_OPTIONS.length,headShapeChecks:metrics.length,
  raySamples:metrics.reduce((sum,r)=>sum+r.samples,0),worst},null,2));

assert.equal(worst.length,0,'Crown coverage or eye clearance regressed');

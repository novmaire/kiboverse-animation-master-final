import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {CHARACTER_TYPE_OPTIONS} from '../src/studio/bodyProfile.ts';
import {parseStructuredStoryboardJson,resolveNpcCastInput} from '../src/studio/episodeCastIntegration.ts';
import {inspectStoryboardPreflight,buildEpisodeFromStoryboardStaged} from '../src/studio/storyboardImportEngine.ts';
import {sanitizeEpisodeRecord} from '../src/studio/episodeStorage.ts';
import {inferSmartBody, SMART_HAIR_IDS} from '../src/studio/smartNpc.ts';
import {applyShotPlacementAppearanceOverride} from '../src/studio/productionStageEngine.ts';
const ctx={modularItems:[],storedHairs:[],bundledHairs:[],presets:[]};

for(const {id} of CHARACTER_TYPE_OPTIONS){
  const input={castId:'test_'+id,name:id,smartNpc:true,characterType:id,hairId:'npc-swept'};
  const member=resolveNpcCastInput(input,'episode','draft',ctx);
  assert.equal(member.snapshotConfig.characterType,id);
  assert.equal(member.snapshotConfig.head.shape,'classic_rounded');
  assert.equal(member.snapshotConfig.externalConfig.fitVersion,3);
  assert.ok(SMART_HAIR_IDS.includes(member.assetRefs.hairAssetId));
  assert.ok(member.snapshotConfig.smartWardrobe);
  assert.ok(Object.keys(member.snapshotConfig.smartWardrobe.fitV2Map).length);
  assert.deepEqual(member.snapshotConfig,resolveNpcCastInput(input,'episode','draft',ctx).snapshotConfig);
  assert.deepEqual(member.snapshotConfig,resolveNpcCastInput({...input,name:'Rename'},'episode','draft',ctx).snapshotConfig);
  const legacy=resolveNpcCastInput({name:id,characterType:id},'episode','draft',ctx);
  assert.equal(legacy.snapshotConfig.externalConfig.enabled,false);
}
assert.equal(inferSmartBody('8','perempuan',0),'girl_child');
assert.equal(inferSmartBody('68','laki-laki',0),'elder_male');
assert.equal(inferSmartBody('16','female',0),'female_standard');
assert.equal(inferSmartBody('32','netral',0),'neutral_adult');
for(const missing of [{profession:'pilot interplanet'}, {faceStyle:'abc_xyz'}, {hairId:'absent'}, {accessoryId:'absent'}, {outfitStyle:'absent'}, {headShape:'soft_round',hairId:'npc-swept'}]){
  const member=resolveNpcCastInput({name:'uji',smartNpc:true,...missing},'episode','draft',ctx);
  assert.equal(member.validationStatus,'missing_asset',JSON.stringify(missing));
}
const withAccessory=resolveNpcCastInput({name:'Uji',smartNpc:true,characterType:'male_adult',
  accessoryId:'male_m02_accessory'},'episode','draft',ctx);
assert.equal(withAccessory.snapshotConfig.smartWardrobe.composition.slots.neck_accessory,'male_m02_accessory');
const office=resolveNpcCastInput({name:'Uji Kantor',smartNpc:true,characterType:'male_adult',
  profession:'office_worker',environment:'office'},'episode','draft',ctx);
assert.equal(office.snapshotConfig.smartWardrobe.composition.slots.neck_accessory,'male_m02_accessory');
const raw=readFileSync('docs/p2.4/storyboard-example.json','utf8');
const parsed=parseStructuredStoryboardJson(raw);
assert.ok(parsed.ok);
assert.equal(parsed.data.cast.length,4);
const numericAge=JSON.parse(raw);
numericAge.cast[1].age=8;
const numericParsed=parseStructuredStoryboardJson(JSON.stringify(numericAge));
assert.ok(numericParsed.ok);
assert.equal(numericParsed.data.cast[1].age,'8');
assert.equal(parsed.data.scenes[1].shots[0].castRefs.length,4);
const badGroup=JSON.parse(raw);
badGroup.cast[1].count=25;
assert.equal(parseStructuredStoryboardJson(JSON.stringify(badGroup)).ok,false);
const anchored=JSON.parse(raw);
anchored.scenes[0].shots[0].castPlacements=[{castId:'students',positionCm:{x:0,y:0,z:0}}];
const spread=parseStructuredStoryboardJson(JSON.stringify(anchored));
assert.ok(spread.ok);
assert.equal(new Set(spread.data.scenes[0].shots[0].castPlacements.map(x=>x.positionCm.x+':'+x.positionCm.z)).size,3);
const pre=inspectStoryboardPreflight(raw,{sourceKind:'json',sourceFileName:'storyboard-example.json'},ctx,[]);
assert.ok(pre.ok);
assert.ok(pre.report.canCommit,JSON.stringify(pre.report.fatalErrors));
const built=await buildEpisodeFromStoryboardStaged(pre.report,{resolutionCtx:ctx,existingEpisodes:[]});
assert.ok(built.ok,JSON.stringify(built));
assert.equal(built.episode.cast.length,4);
const restored=sanitizeEpisodeRecord(JSON.parse(JSON.stringify(built.episode)));
assert.deepEqual(restored.cast.map(m=>m.snapshotConfig),built.episode.cast.map(m=>m.snapshotConfig));
assert.equal(new Set(restored.cast.map(m=>m.castId)).size,4);
assert.ok(restored.cast.every(m=>m.shotRefs.length===2));
const explicit=applyShotPlacementAppearanceOverride(restored.cast[0],{outfitStyleOverride:'vintage_plaid_streetwear'});
assert.equal(explicit.snapshotConfig.smartWardrobe,undefined);
assert.ok(restored.cast[0].snapshotConfig.smartWardrobe);
const templates=JSON.parse(readFileSync('src/studio/permanentCharacters.json'));
const before=templates.slice(0,2);
assert.equal(createHash('sha256').update(JSON.stringify(before)).digest('hex'),'e1865377635f42dfc7785d74f75e61466762653d22a7eac6d4c4fbb707658c96');
assert.equal(templates.length,before.length+4);
for(const entry of templates.slice(before.length)){
  assert.ok(entry.locked);
  assert.ok(SMART_HAIR_IDS.includes(entry.externalConfig.activeId));
  for(const key of ['characterJsonPath','manifestJsonPath','thumbnailUrl','materialConfigPath','clothingSpecPath','accessorySpecPath','r15RigSpecPath','glbAssetUrl'])
    assert.ok(readFileSync('public'+entry[key]).byteLength,key);
}
console.log('9 tipe tubuh, missing_asset, 4 identitas × 2 adegan, pemulihan JSON, override shot, 4 preset dan perlindungan Kibo/Lumi: lulus');

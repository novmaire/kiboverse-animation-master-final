import {readFileSync,writeFileSync} from 'node:fs';
import {MOTION_LIBRARY} from '../src/studio/motionLibrary.ts';
import {WORLD_PRESETS} from '../src/studio/smartWorldPresets.ts';
import {NPC_ROLE_OPTIONS,OUTFIT_CONTEXT_OPTIONS} from '../src/studio/clothingCatalog.ts';
import {CREATURES,CREATURE_MOTIONS,ANIMAL_EXPRESSIONS,MONSTER_EXPRESSIONS} from '../src/studio/creatureCatalog.ts';
import {FANTASY_CUES} from '../src/studio/fantasyCatalog.ts';
import {POPULATION_LEVELS} from '../src/studio/smartAssemblyTypes.ts';

const load=path=>readFileSync(path,'utf8');
const directory='docs/p2.5c1/';
const cameras=load('src/studio/cameraEngine.ts');
const options=name=>[...cameras.match(new RegExp('const '+name+' = new Set<[^>]+>\\(\\[([\\s\\S]*?)\\]\\)'))[1]
  .matchAll(/'([^']+)'/g)].map(m=>m[1]);
const readJson=path=>JSON.parse(load(path));
const worldPath='public/assets/world/p2.5b/catalog.json';
const charactersPath='src/studio/permanentCharacters.json';
const libraryPath='src/studio/permanentLibrary.json';
const world=readJson(worldPath);
const catalog={
  storyboardSchemas:['kiboverse-structured-storyboard-v1','kiboverse-structured-storyboard-v2','kiboverse-episode-json-v2'],
  schemaVersions:[1,2],worldUnit:'cm',axes:{right:'+X',up:'+Y',forward:'+Z'},defaultAspect:9/16,
  time:{unit:'second',display:'MM:SS.mmm',contactFramesPerSecond:30},
  worldCatalog:worldPath,worldEntries:world.total,categoryCounts:world.categoryCounts,
  characterManifest:charactersPath,permanentLibrary:libraryPath,
  profiles:readJson(charactersPath).map(c=>({id:c.id,name:c.name,characterType:c.characterType,locked:c.locked===true})),
  permanentLibraryIds:readJson(libraryPath).map(c=>({id:c.id,name:c.name,category:c.category})),
  worldTemplates:WORLD_PRESETS.map(([id,name])=>({id,name})),
  npcRoles:NPC_ROLE_OPTIONS,npcContexts:OUTFIT_CONTEXT_OPTIONS,populationLevels:POPULATION_LEVELS,
  creatures:CREATURES.map(c=>({id:c.id,name:c.name,category:c.category,family:c.family,defaultMotion:c.naturalMotion})),
  creatureMotions:CREATURE_MOTIONS,animalExpressions:ANIMAL_EXPRESSIONS,monsterExpressions:MONSTER_EXPRESSIONS,
  weatherAndEffects:FANTASY_CUES,shots:options('VALID_SHOT_TYPES'),cameraMoves:options('VALID_MOVE_TYPES'),
  humanMotions:MOTION_LIBRARY.map(m=>({id:m.id,name:m.name,category:m.category,defaultDurationSec:m.defaultDurationSec,
    defaultLoop:m.defaultLoop,defaultRootMode:m.defaultRootMode,layer:m.defaultLayer})),
};
writeFileSync(directory+'production-catalog.json',JSON.stringify(catalog,null,2)+'\n');

const snippets=[
  ['Kontrak impor','src/studio/episodeCastIntegration.ts',/^export interface StructuredCastInput[\s\S]*?(?=^export interface StoryboardResolutionContext)/m],
  ['Resep perluasan','src/studio/smartAssemblyTypes.ts',/^[\s\S]*?(?=^export const MAX_EXPANSION_TILES)/m],
  ['Ukuran dan tampilan makhluk','src/studio/creatureCatalog.ts',/^export interface CreatureSize[\s\S]*?(?=^const animal=)/m],
  ['Cue cuaca dan VFX','src/studio/fantasyCatalog.ts',/^export interface FantasyCue[\s\S]*?(?=^const number=)/m],
  ['Jenis data produksi','src/types/productionLayout.ts'],
];
const fence='\x60'.repeat(3);
const reference=['# Referensi field storyboard','',
  'Deklarasi berikut diambil dari source aplikasi. Tanda ? berarti opsional. Field record internal memiliki konteks penyimpanan dan tidak wajib ditulis dalam storyboard. Lihat Master Storyboard untuk aturan impor, default, dan contoh.', ''];
for(const [title,path,selector] of snippets){
  const source=load(path);
  const content=selector?source.match(selector)?.[0]:source;
  if(!content)throw Error('Deklarasi tidak ditemukan: '+title);
  reference.push('## '+title,'','['+path+'](../../'+path+')','',fence+'ts',content.trim(),fence,'');
}
writeFileSync(directory+'field-reference.md',reference.join('\n')+'\n');

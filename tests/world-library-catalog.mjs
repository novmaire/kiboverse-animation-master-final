import {creatureOriginalDimensions} from '../src/studio/creatureScale.ts';
import {CREATURE_BY_ID,ANIMAL_EXPRESSIONS,MONSTER_EXPRESSIONS,CREATURE_MOTIONS} from '../src/studio/creatureCatalog.ts';
import {FANTASY_CUE_BY_ID,sanitizeFantasyCue} from '../src/studio/fantasyCatalog.ts';
import {addSpecialEnvironment} from '../src/studio/specialEnvironment.ts';
import {writeFileSync} from 'node:fs';
import {WORLD_LIBRARY,WORLD_LIBRARY_CATEGORIES,addLibraryEnvironment,applyLibrarySky,LIGHT_LIBRARY,addCatalogBuilding} from '../src/studio/worldLibrary.ts';
import {EXTENSION_BUILDINGS} from '../src/studio/worldExtensionBuildings.ts';
import {WORLD_PROP_REGISTRY_BY_ID,createEmptyEpisodeWorldState} from '../src/studio/worldEngine.ts';

const categoryCounts=Object.fromEntries(WORLD_LIBRARY_CATEGORIES.map(([id])=>[id,WORLD_LIBRARY.filter(item=>item.category===id).length]));
const items=[];
const thumbs=[];
for(const asset of WORLD_LIBRARY){
  const {id,label,category,propId}=asset;
  const metadata={id,label,category,thumbnail:'thumbs/'+id+'.png',...(asset.extension?{extension:true}:{}),...(asset.collection?{collection:asset.collection}:{})};
  let parts=[];
  if(category==='animal'||category==='monster'){
    const creature=CREATURE_BY_ID.get(id);
    const [x,y,z]=creature.dimensionsCm;
    Object.assign(metadata,{source:'anatomical-3d-rig',reference:id,dimensionsCm:category==='monster'?creatureOriginalDimensions(id):{x,y,z},
      family:creature.family,anatomy:creature.anatomy,materials:creature.colors,pivot:'ground-center',
      defaultMotion:creature.naturalMotion,motions:CREATURE_MOTIONS,expressions:category==='monster'?MONSTER_EXPRESSIONS:ANIMAL_EXPRESSIONS});
  }else if(category==='weather'||category==='vfx'){
    const {id:_id,...preset}=FANTASY_CUE_BY_ID.get(id);
    const {id:_cueId,locationId,...defaults}=sanitizeFantasyCue({id,locationId:'example',presetId:id});
    Object.assign(metadata,{source:'deterministic-3d-cue',reference:id,preset,defaults,
      parameters:Object.keys(defaults).filter(key=>key!=='presetId').concat('attachment')});
  }else if(propId){
    const def=WORLD_PROP_REGISTRY_BY_ID.get(propId);
    if(!def)throw Error('Undefined prop '+propId);
    Object.assign(metadata,{source:'procedural-3d',reference:propId,dimensionsCm:def.dimensionsCm,pivot:def.pivot,collider:def.collider,
      materials:[...new Set([def.material?.textureKind,...(def.parts??[]).map(part=>part.material?.textureKind)].filter(Boolean))],
      reused:asset.extension?Boolean(asset.reused):!propId.startsWith('p25b_')});
    if(asset.extension)Object.assign(metadata,{storyFunction:def.storyFunction??'Pagar modular untuk batas halaman dan jalur',
      interactionAnchors:def.interactionAnchors??[],variants:def.variants??[],
      controls:[...new Set((def.parts??[]).flatMap(part=>part.motion?[part.motion.channel]:[]))]});
    parts=def.parts?.map(p=>({kind:p.shape,c:p.positionCm,d:p.sizeCm,color:p.colorHex}))??[
      {kind:def.category==='tree'?'ellipsoid':'box',c:{x:0,y:def.dimensionsCm.y/2,z:0},d:def.dimensionsCm,color:def.colorHex},
    ];
  }else if(category==='building'||category==='environment'||category==='special-environment'||category==='sky'){
    const empty=createEmptyEpisodeWorldState();
    const loc=category==='building'?addCatalogBuilding(empty,id).location:category==='environment'?
      addLibraryEnvironment(empty,id).location:category==='special-environment'?addSpecialEnvironment(empty,id).location:applyLibrarySky(addLibraryEnvironment(empty,'city-park').location,id);
    Object.assign(metadata,{source:category==='sky'?'sky-preset':'modular-world',reference:id,
      dimensionsCm:loc.sizeCm,modules:loc.modules.length,materials:[...new Set(loc.modules.map(module=>module.material))],anchors:loc.cameraAnchors?.map(a=>a.label)??[]});
    if(category==='sky')metadata.palette=loc.palette;
    if(asset.extension){
      const spec=EXTENSION_BUILDINGS.find(building=>building[0]===id);
      if(spec)Object.assign(metadata,{storyFunction:spec[8],footprintCm:{width:spec[2],depth:spec[3]},
        floors:spec[4],storeyHeightCm:spec[5]});
    }
    if(id==='skyscraper')metadata.configuration={floors:[6,16],storeyHeightCm:[305,420],facades:['glass','stone','bronze']};
    parts=loc.modules.filter(p=>category!=='sky'||p.id.includes('_sky_')).map(p=>({kind:p.kind,c:p.centerCm,d:p.sizeCm,color:p.colorHex}));
  }else{
    Object.assign(metadata,{source:'lighting-preset',reference:id,lighting:LIGHT_LIBRARY.find(item=>item[0]===id)[2]});
  }
  items.push(metadata);thumbs.push({...metadata,parts});
}
writeFileSync('public/assets/world/p2.5b/catalog.json',JSON.stringify({schemaVersion:1,unit:'cm',categoryCounts,total:items.length,items},null,2)+'\n');
process.stdout.write(JSON.stringify(thumbs));

import {writeFileSync} from 'node:fs';
import {WORLD_LIBRARY,WORLD_LIBRARY_CATEGORIES,addLibraryEnvironment,applyLibrarySky,LIGHT_LIBRARY} from '../src/studio/worldLibrary.ts';
import {addLibraryBuilding} from '../src/studio/worldLibraryBuildings.ts';
import {WORLD_PROP_REGISTRY_BY_ID,createEmptyEpisodeWorldState} from '../src/studio/worldEngine.ts';

const categoryCounts=Object.fromEntries(WORLD_LIBRARY_CATEGORIES.map(([id])=>[id,WORLD_LIBRARY.filter(item=>item.category===id).length]));
const items=[];
const thumbs=[];
for(const asset of WORLD_LIBRARY){
  const {id,label,category,propId}=asset;
  const metadata={id,label,category,thumbnail:'thumbs/'+id+'.png'};
  let parts=[];
  if(propId){
    const def=WORLD_PROP_REGISTRY_BY_ID.get(propId);
    if(!def)throw Error('Undefined prop '+propId);
    Object.assign(metadata,{source:'procedural-3d',reference:propId,dimensionsCm:def.dimensionsCm,pivot:def.pivot,collider:def.collider,
      materials:[...new Set([def.material?.textureKind,...(def.parts??[]).map(part=>part.material?.textureKind)].filter(Boolean))],
      reused:!propId.startsWith('p25b_')});
    parts=def.parts?.map(p=>({kind:p.shape,c:p.positionCm,d:p.sizeCm,color:p.colorHex}))??[
      {kind:def.category==='tree'?'ellipsoid':'box',c:{x:0,y:def.dimensionsCm.y/2,z:0},d:def.dimensionsCm,color:def.colorHex},
    ];
  }else if(category==='building'||category==='environment'||category==='sky'){
    const empty=createEmptyEpisodeWorldState();
    const loc=category==='building'?addLibraryBuilding(empty,id).location:category==='environment'?
      addLibraryEnvironment(empty,id).location:applyLibrarySky(addLibraryEnvironment(empty,'city-park').location,id);
    Object.assign(metadata,{source:category==='sky'?'sky-preset':'modular-world',reference:id,
      dimensionsCm:loc.sizeCm,modules:loc.modules.length,materials:[...new Set(loc.modules.map(module=>module.material))],anchors:loc.cameraAnchors?.map(a=>a.label)??[]});
    if(category==='sky')metadata.palette=loc.palette;
    parts=loc.modules.filter(p=>category!=='sky'||p.id.includes('_sky_')).map(p=>({kind:p.kind,c:p.centerCm,d:p.sizeCm,color:p.colorHex}));
  }else{
    Object.assign(metadata,{source:'lighting-preset',reference:id,lighting:LIGHT_LIBRARY.find(item=>item[0]===id)[2]});
  }
  items.push(metadata);thumbs.push({...metadata,parts});
}
writeFileSync('public/assets/world/p2.5b/catalog.json',JSON.stringify({schemaVersion:1,unit:'cm',categoryCounts,total:items.length,items},null,2)+'\n');
process.stdout.write(JSON.stringify(thumbs));

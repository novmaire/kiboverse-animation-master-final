import manifest from '../../public/assets/hair/p2.4b/manifest.json';
import { getHeadMetrics, type HeadConfig } from './headEngine';
import { DEFAULT_EXTERNAL_HAIR_CONFIG, sanitizeExternalHairConfig, type ExternalHairConfig } from './gltfHairLoader';
import type { CharacterTypeId } from './bodyProfile';
import type { StoredGlbHairRecord } from './externalHairStorage';

export const HAIR_COLLECTION_URL = '/assets/hair/p2.4b/';
export const HAIR_COLLECTION = manifest.assets;
export type CollectionHair = typeof HAIR_COLLECTION[number];
export const HAIR_COLOR_PRESETS = [
  ['Jet Black','#17171B'],['Natural Black','#252329'],['Midnight Blue','#303849'],
  ['Dark Brown','#493B36'],['Chocolate Brown','#654638'],['Chestnut Brown','#80553E'],
  ['Light Brown','#AA805B'],['Ash Brown','#82766D'],['Golden Blonde','#C5A36B'],
  ['Auburn','#874B39'],['Silver Gray','#B8B9C3'],['White Gray','#DEDEE3'],
] as const;

const byId = new Map(HAIR_COLLECTION.map(item => [item.id,item]));
export const getCollectionHair = (id: unknown) => typeof id === 'string' ? byId.get(id.toLowerCase()) : undefined;

export function fitCollectionHair(item: CollectionHair, head: HeadConfig, current?: ExternalHairConfig) {
  const metrics = getHeadMetrics(head);
  const source = item.fitting;
  const [cx,cy,cz] = source.clearance;
  const canonical = manifest.canonicalHead;
  const sameShape = head.shape === canonical.shape && head.topCurve === canonical.topCurve &&
    head.cornerRadius === canonical.cornerRadius;
  const sx = (metrics.halfW*2 + (sameShape?0:cx*2))/source.width;
  const sy = (metrics.crownTopY-metrics.chinY+(sameShape?0:cy))/(getHeadMetrics(canonical as HeadConfig).crownTopY-.04);
  const sz = (metrics.halfD*2 +(sameShape?0:cz*2))/source.depth;
  return sanitizeExternalHairConfig({
    ...DEFAULT_EXTERNAL_HAIR_CONFIG,
    enabled:true, activeId:item.id, fileName:item.file, fitVersion:4,
    posY:metrics.centerY-source.centerY*sy,
    scaleX:sx, scaleY:sy, scaleZ:sz, lockAspectRatio:false,
    materialMode:current?.materialMode??'original',color:current?.color??item.color,roughness:.58,metalness:0,
  });
}

const pending = new Map<string,Promise<StoredGlbHairRecord>>();
export function loadCollectionHair(item: CollectionHair): Promise<StoredGlbHairRecord> {
  let request = pending.get(item.id);
  if (!request) {
    request = (async()=>{
      const assetUrl=HAIR_COLLECTION_URL+item.file;
      const response=await fetch(assetUrl);
      if(!response.ok) throw new Error('Rambut '+item.code+' tidak tersedia (HTTP '+response.status+').');
      const buffer=await response.arrayBuffer();
      if(buffer.byteLength!==item.bytes || new DataView(buffer).getUint32(0,true)!==0x46546c67)
        throw new Error('File GLB '+item.code+' tidak valid.');
      return {id:item.id,name:item.code+' · '+item.name,fileName:item.file,buffer,
        mimeType:'model/gltf-binary',assetUrl,thumbnail:HAIR_COLLECTION_URL+item.thumbnail,
        isBundled:true,isPermanentSource:true,createdAt:1,updatedAt:1,
        config:fitCollectionHair(item,manifest.canonicalHead as HeadConfig)};
    })().finally(()=>pending.delete(item.id));
    pending.set(item.id,request);
  }
  return request;
}

export function pickCollectionHair(type: CharacterTypeId, seed: number, preferences: (string | undefined)[]) {
  const age = type.endsWith('_child') ? 'child' : type.startsWith('elder_') ? 'senior' : 'adult';
  const gender = type==='neutral_adult' ? null : type.includes('female') || type==='girl_child' ? 'female' : 'male';
  const eligible = HAIR_COLLECTION.filter(item => item.age===age && (!gender || item.gender===gender));
  const tags = preferences.flatMap(value=>value ? value.toLowerCase().trim().replace(/[ -]/g,'_').split(/[,;]+/) : []);
  const matched = eligible.filter(item=>tags.some(tag=>item.roles.includes(tag) || item.flow===tag || item.id===tag));
  const pool = matched.length ? matched : eligible;
  return pool[seed % pool.length];
}

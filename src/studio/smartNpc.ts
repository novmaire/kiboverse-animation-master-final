import { faces, skins } from '../../prototypes/p2.3a/presets';
import type { CharacterTypeId } from './bodyProfile';
import {
  buildUnifiedClothingCatalog, computeBodyAdaptiveSmartFitV2, createEmptyComposition,
  generateSmartMixMatchOutfit, isAssetCompatibleWithBodyType, makeSmartFitV2Key, applyAssetToComposition,
  NPC_ROLE_OPTIONS, OUTFIT_CONTEXT_OPTIONS, smartFitV2ToLegacyOutfitFitting,
  SMART_MIX_MATCH_STYLES,
} from './clothingCatalog';
import { sanitizeOutfitId } from './clothingEngine';

export const SMART_NPC_CATALOG = buildUnifiedClothingCatalog([]);
export const SMART_NPC_ASSETS = '/assets/prototypes/p2.3a/';
export const SMART_HAIR_IDS = ['npc-swept','npc-layered'] as const;
export type SmartHairId = typeof SMART_HAIR_IDS[number];
export function isSmartHairId(id: unknown): id is SmartHairId {
  return SMART_HAIR_IDS.some(item=>item===id);
}
const normalize=(input:unknown)=>typeof input==='string'?input.toLowerCase().trim().replace(/[\s-]+/g,'_'):'';

export function inferSmartBody(age:unknown,gender:unknown,seed:number):CharacterTypeId {
  const ag=normalize(age), g=normalize(gender);
  const years=/^\d{1,3}(?:_tahun)?$/.test(ag)?Number.parseInt(ag):null;
  const female=['female','perempuan','wanita','girl'].includes(g);
  const male=['male','laki_laki','pria','boy'].includes(g);
  const neutral=['neutral','netral','nonbinary'].includes(g);
  const woman=female||(!male&&!neutral&&seed%2!==0);
  if (['anak','child','kid'].includes(ag)||(years!==null&&years<13))return woman?'girl_child':'boy_child';
  if (['lansia','elder','senior'].includes(ag)||(years!==null&&years>=60))return woman?'elder_female':'elder_male';
  if (['remaja','teen','standard','standar'].includes(ag)||(years!==null&&years<18))return woman?'female_standard':'male_standard';
  if(neutral)return 'neutral_adult';
  return woman?'female_adult':'male_adult';
}

export function smartFaceAndHair(type:CharacterTypeId,seed:number){
  const female=type.startsWith('female')||type.endsWith('female')||type==='girl_child';
  const child=type==='boy_child'||type==='girl_child';
  const face=faces[child?(female?3:2):(female?1:0)];
  return {face,skin:skins[(seed>>>3)%skins.length][1]};
}
export function selectSmartWardrobe(
  type:CharacterTypeId,seed:number,input:{role?:string;profession?:string;environment?:string;style?:string;shoeStyle?:string;accessoryId?:string},
){
  const roleKey=normalize(input.profession??input.role);
  const envKey=normalize(input.environment);
  const role=NPC_ROLE_OPTIONS.find(o=>o.id===roleKey||normalize(o.label)===roleKey)?.id??'any';
  const context=OUTFIT_CONTEXT_OPTIONS.find(o=>o.id===envKey||normalize(o.label)===envKey)?.id??'any';
  const style=SMART_MIX_MATCH_STYLES.find(o=>o.id===normalize(input.style))?.id??'auto';
  const missing:string[]=[];
  if (input.profession && role==='any') missing.push('profesi:'+input.profession);
  if (envKey && context==='any') missing.push('lingkungan:'+input.environment);
  if (input.style && style==='auto' && normalize(input.style)!=='auto')missing.push('gaya:'+input.style);
  const full=SMART_NPC_CATALOG.filter(o=>o.clothingSlot==='full_outfit'&&
    o.id!=='lumi_pastel_default'&&isAssetCompatibleWithBodyType(o,type));
  const suitable=full.filter(o=>(role==='any'||o.roles.includes(role))&&(context==='any'||o.contexts.includes(context)));
  const pool=suitable.length?suitable:full;
  const base=pool[seed%Math.max(1,pool.length)];
  const baseId=sanitizeOutfitId(base?.id??'vintage_plaid_streetwear');
  const result=generateSmartMixMatchOutfit({bodyType:type,style,colorHarmony:'auto',role,context,
    seed,currentComposition:createEmptyComposition(baseId)}, SMART_NPC_CATALOG.filter(o=>o.originOutfitId!=='lumi_pastel_default'));
  let composition=result.ok && result.missingSlots.length===0
    ? result.composition : createEmptyComposition(baseId);
  if (input.shoeStyle) {
    const shoe = SMART_NPC_CATALOG.find(o=>o.clothingSlot==='footwear' &&
      (o.id===input.shoeStyle || normalize(o.name)===normalize(input.shoeStyle)));
    const selected = shoe ? applyAssetToComposition(composition,shoe,type) : null;
    if(selected?.ok)composition=selected.composition;
    else missing.push('sepatu:'+input.shoeStyle);
  }
  const accessory = input.accessoryId
    ? SMART_NPC_CATALOG.find(item => item.componentType === 'accessory' &&
        item.clothingSlot !== 'socks' && item.id === input.accessoryId)
    : composition.mode === 'mix_match' && role !== 'any' && context !== 'any'
      ? SMART_NPC_CATALOG.find(item => item.clothingSlot === 'neck_accessory' &&
          item.roles.includes(role) && item.contexts.includes(context) &&
          isAssetCompatibleWithBodyType(item,type))
      : undefined;
  if (accessory) {
    const selected = applyAssetToComposition(composition,accessory,type);
    if (selected.ok) composition = selected.composition;
    else if (input.accessoryId) missing.push('aksesori:'+input.accessoryId);
  } else if (input.accessoryId) {
    missing.push('aksesori:'+input.accessoryId);
  }
  if(!suitable.length && (!result.ok||result.missingSlots.length))
    missing.push(...(result.missingSlots.length?result.missingSlots:['pakaian sesuai kebutuhan']));
  const fitV2Map=Object.fromEntries([base?.id,...Object.values(composition.slots)].flatMap(id=>{
    const asset=SMART_NPC_CATALOG.find(o=>o.id===id);
    return asset?[[makeSmartFitV2Key(asset.id,type),{...computeBodyAdaptiveSmartFitV2(asset,type),updatedAt:1}]]:[];
  }));
  return {baseId,composition,fitV2Map,missing,
    legacyFit:base?smartFitV2ToLegacyOutfitFitting(computeBodyAdaptiveSmartFitV2(base,type)):undefined};
}

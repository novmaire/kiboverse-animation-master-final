import catalog from '../../public/assets/world/p2.5b/catalog.json';
import type {AssetRequest,AssetSelector} from './smartAssemblyTypes';

type Entry=typeof catalog.items[number];
const aliases:Record<string,string[]>={
  housing:['perumahan','residential district','housing estate','kompleks rumah'],downtown:['pusat kota','city centre','city center','cbd'],
  urban:['kota','city'],woodland:['hutan','forest'],cave:['gua','cave'],underworld:['bawah tanah','underground'],
  'anomaly-world':['anomali','dunia anomali','anomaly dimension'], 'cloud-world':['pulau melayang','floating islands'],
  'cat-tabby':['kucing','cat','tabby'], 'shadow-being':['shadow monster','bayangan','makhluk bayangan'],
  'bed-double':['double bed','ranjang ganda'], bedside:['side table'], smartphone:['ponsel','telepon genggam','handphone'],
  rain:['hujan','rain'], 'magic-particles':['sihir','magic'], portal:['gerbang magis','portal'],
};
const norm=(value:string)=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const tokens=(value:string)=>norm(value).split(' ').filter(token=>token.length>1);
export type ResolutionMatch='id'|'name'|'alias'|'compatible'|'missing';
export interface AssetResolution {
  request:string;
  category:string;
  match:ResolutionMatch;
  assetId?:string;
  alternatives:string[];
  required:boolean;
}
const registry=catalog.items.map(item=>{
  const metadata=[item.id,item.label,item.category,'storyFunction' in item?item.storyFunction:'',
    'family' in item?item.family:'','anatomy' in item?item.anatomy:'',
    'reference' in item?item.reference:'',...(aliases[item.id]??[])].filter(Boolean).join(' ');
  return {item,words:new Set(tokens(metadata)),names:(aliases[item.id]??[]).map(norm)};
});
const byId=new Map(registry.map(({item})=>[item.id,item]));
const key=(r:AssetRequest)=>r.id??r.name??r.tags?.join(' ')??'';

export function resolveSmartAsset(selector:AssetSelector,allowed:readonly string[]):{resolution:AssetResolution;item?:Entry}{
  const r:AssetRequest=typeof selector==='string'?{name:selector}:selector??{};
  const query=key(r),lower=norm(query);
  const categories=r.category?[r.category].filter(c=>allowed.includes(c)):allowed;
  const fits=(i:Entry)=>categories.includes(i.category)&&(!r.maxSizeCm||!i.dimensionsCm||
    (['x','y','z'] as const).every(a=>!Number.isFinite(r.maxSizeCm?.[a])||i.dimensionsCm![a]<=r.maxSizeCm![a]!));
  const explicit=byId.get(r.id??query);
  const candidates=registry.filter(({item})=>fits(item));
  const terms=tokens([r.name??query,...(r.tags??[])].join(' '));
  const matches=candidates.map(({item,words})=>({item,score:terms.reduce((n,term)=>n+(words.has(term)?1:0),0)}))
    .filter(v=>v.score>0).sort((a,b)=>b.score-a.score||a.item.id.localeCompare(b.item.id,'en'));
  const exact=candidates.filter(({item})=>norm(item.label)===lower);
  const alias=candidates.filter(entry=>entry.names.includes(lower)||norm(entry.item.reference??'')===lower);
  const alternatives=[...new Set([...exact.map(x=>x.item.id),...alias.map(x=>x.item.id),...matches.map(x=>x.item.id)])].slice(0,6);
  const result=(match:ResolutionMatch,item?:Entry)=>({item,resolution:{request:query,category:categories.join('/'),
    match,assetId:item?.id,alternatives:alternatives.filter(id=>id!==item?.id),required:r.required!==false}});
  if(explicit&&fits(explicit))return result('id',explicit);
  // An explicitly requested ID can only be replaced when the storyboard author opts in.
  if(!r.id){
    if(exact.length===1)return result('name',exact[0].item);
    if(alias.length===1)return result('alias',alias[0].item);
    if(exact.length===0&&alias.length===0&&terms.length>0&&matches[0]?.score===terms.length&&matches[1]?.score!==terms.length)
      return result('alias',matches[0].item);
  }
  if(r.allowAlternative&&alternatives.length)return result('compatible',byId.get(alternatives[0]));
  return result('missing');
}

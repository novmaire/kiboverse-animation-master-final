export const POPULATION_LEVELS={sepi:0,rendah:.35,normal:.65,ramai:.85,'sangat-ramai':1} as const;
export type PopulationLevel=keyof typeof POPULATION_LEVELS;
export const POPULATION_KEYS=['npc','vehicles','vegetation','buildings','props'] as const;
export type PopulationKey=typeof POPULATION_KEYS[number];
export type Population=Partial<Record<PopulationKey,PopulationLevel|number>>;
export const WORLD_DIRECTIONS=['north','south','east','west'] as const;
export type WorldDirection=typeof WORLD_DIRECTIONS[number];

export interface AssetRequest {
  id?:string;
  name?:string;
  category?:string;
  tags?:string[];
  maxSizeCm?:Partial<import('../types/productionLayout').Vec3Cm>;
  allowAlternative?:boolean;
  required?:boolean;
}
export type AssetSelector=string|AssetRequest;

export interface ExpansionOptions {
  blocks?:number;
  extentCm?:number;
  direction?:WorldDirection;
  population?:Population;
  viewDistanceCm?:number;
}
export interface LocationAssembly {
  seed:string;
  assetId:string;
  tiles:Partial<Record<WorldDirection,number>>;
  seams:Partial<Record<WorldDirection,{edge:number;axis:number;y:number}>>;
  population:Population;
  locked?:boolean;
  lockedIds:string[];
}
export interface AutoLocationInput {
  locationId:string;
  name?:string;
  asset:AssetSelector;
  seed?:string;
  sky?:AssetSelector;
  lighting?:AssetSelector;
  expansion?:ExpansionOptions|true;
  population?:Population;
  props?:Array<{
    instanceId:string;
    asset:AssetSelector;
    positionCm?:import('../types/productionLayout').Vec3Cm;
    rotationDeg?:import('../types/productionLayout').Vec3Cm;
    surfaceId?:string;
    relocate?:boolean;
  }>;
  effects?:Array<Partial<import('./fantasyCatalog').FantasyCue> & {asset:AssetSelector}>;
}
export interface WorldAutoBuild {
  locations:AutoLocationInput[];
  autoCamera?:boolean;
}

export const MAX_EXPANSION_TILES=8;
export function sanitizePopulation(raw:unknown):Population{
  if(!raw||typeof raw!=='object')return {};
  const p=raw as Population;
  return Object.fromEntries(POPULATION_KEYS.flatMap<[PopulationKey,PopulationLevel|number]>(key=>{
    const value=p[key];
    if(typeof value==='number'&&Number.isFinite(value))return [[key,Math.max(0,Math.min(1,value))]];
    return typeof value==='string'&&Object.hasOwn(POPULATION_LEVELS,value)?[[key,value]]:[];
  }));
}
export function density(population:Population,key:PopulationKey){
  const value=population[key]??'normal';
  return typeof value==='number'?value:POPULATION_LEVELS[value];
}
export function sanitizeLocationAssembly(raw:unknown):LocationAssembly|undefined{
  if(!raw||typeof raw!=='object')return;
  const a=raw as Partial<LocationAssembly>;
  if(typeof a.seed!=='string'||typeof a.assetId!=='string')return;
  const tiles:LocationAssembly['tiles']={},seams:LocationAssembly['seams']={};
  for(const dir of WORLD_DIRECTIONS){
    const count=a.tiles?.[dir],seam=a.seams?.[dir];
    if(typeof count==='number'&&Number.isFinite(count))tiles[dir]=Math.min(MAX_EXPANSION_TILES,Math.max(0,Math.floor(count)));
    if(seam&&[seam.edge,seam.axis,seam.y].every(Number.isFinite))seams[dir]=seam;
  }
  return {seed:a.seed.slice(0,120),assetId:a.assetId.slice(0,120),tiles,seams,population:sanitizePopulation(a.population),
    locked:a.locked===true,lockedIds:Array.isArray(a.lockedIds)?a.lockedIds.filter((id):id is string=>typeof id==='string').slice(0,3000):[]};
}

export const expansionCell=(id:string)=>id.match(/__auto_cell_(?:north|south|east|west)_\d+__/)?.[0];

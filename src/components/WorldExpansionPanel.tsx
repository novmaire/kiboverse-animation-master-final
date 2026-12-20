import {sanitizeEpisodeWorldState} from '../studio/worldEngine';
import {useState} from 'react';
import type {EpisodeWorldState,WorldLocationDef} from '../types/productionLayout';
import {POPULATION_KEYS,POPULATION_LEVELS,WORLD_DIRECTIONS,type Population,type PopulationLevel,type WorldDirection} from '../studio/smartAssemblyTypes';
import {expandWorldLocation,type ExpansionResult} from '../studio/worldAutoExpansion';

const label={npc:'NPC',vehicles:'Kendaraan',vegetation:'Vegetasi',buildings:'Bangunan',props:'Properti'};
const sides={north:'Utara (+Z)',south:'Selatan (-Z)',east:'Timur (+X)',west:'Barat (-X)'};
const selectClass='rounded border border-[#383640] bg-[#101015] p-1';
const button='rounded border border-[#5f5040] px-2 py-1 disabled:opacity-40';
const locationState=(world:EpisodeWorldState,id:string)=>{
  const normalized=sanitizeEpisodeWorldState({...world,
    locations:world.locations.filter(l=>l.locationId===id),
    propInstances:world.propInstances.filter(p=>p.locationId===id),
  });
  return JSON.stringify([normalized.locations,normalized.propInstances]);
};
function ExpansionMap({location}:{location:WorldLocationDef}){
  const scaleX=100/Math.max(1,location.sizeCm.x),scaleZ=100/Math.max(1,location.sizeCm.z);
  const modules=(location.modules??[]).filter(m=>m.material==='asphalt'||m.role==='foundation'||
    (m.role==='floor'&&m.id.includes('__auto_cell_'))).slice(0,220);
  return <div role="img" aria-label="Denah pratinjau perluasan" className="relative h-36 w-full overflow-hidden rounded bg-[#202922]">
    {modules.map(m=>{
      const turn=Math.round((m.rotationDeg?.y??0)/90)%2;
      const width=turn?m.sizeCm.z:m.sizeCm.x,depth=turn?m.sizeCm.x:m.sizeCm.z;
      return <div key={m.id} title={m.material==='asphalt'?'Jalan':m.role==='foundation'?'Bangunan':'Jalur'}
        className="absolute" style={{left:(m.centerCm.x-location.originCm.x-width*.5)*scaleX+'%',
          top:(m.centerCm.z-location.originCm.z-depth*.5)*scaleZ+'%',width:width*scaleX+'%',height:depth*scaleZ+'%',
          background:m.id.includes('__auto_cell_')?'#d5ad62':m.material==='asphalt'?'#6c7582':'#a29b84'}}/>;
    })}
  </div>;
}
function replaceLocation(world:EpisodeWorldState,source:EpisodeWorldState,id:string){
  return {...world,locations:world.locations.map(l=>l.locationId===id?source.locations.find(s=>s.locationId===id)??l:l),
    propInstances:[...world.propInstances.filter(p=>p.locationId!==id),...source.propInstances.filter(p=>p.locationId===id)]};
}

export function WorldExpansionPanel({world,location,commit}:{world:EpisodeWorldState;location:WorldLocationDef;
  commit:(world:EpisodeWorldState)=>void}){
  const [direction,setDirection]=useState<WorldDirection>('north');
  const [extra,setExtra]=useState(1);
  const [population,setPopulation]=useState<Population>({});
  const [object,setObject]=useState('');
  const [proposal,setProposal]=useState<{result:ExpansionResult;before:string}>();
  const [undo,setUndo]=useState<{before:EpisodeWorldState;after:string}>();
  const [notice,setNotice]=useState('');
  const current=locationState(world,location.locationId);
  const assembly=location.assembly;
  const locked=assembly?.locked??false;
  const entries=[...(location.modules??[]).filter(m=>m.id.includes('__auto_cell_')).map(m=>[m.id,m.label??m.id]),
    ...world.propInstances.filter(p=>p.locationId===location.locationId).map(p=>[p.instanceId,p.name??p.propId])];
  const patchLock=(locationLocked:boolean,entity?:string)=>{
    const old=assembly??{seed:location.locationId,assetId:location.environment?.theme??location.kind,tiles:{},seams:{},population:{},lockedIds:[]};
    const ids=new Set(old.lockedIds);
    if(entity){if(ids.has(entity))ids.delete(entity);else ids.add(entity);}
    commit({...world,locations:world.locations.map(loc=>loc.locationId===location.locationId?
      {...loc,assembly:{...old,locked:locationLocked,lockedIds:[...ids]}}:loc)});
    setProposal(undefined);
  };
  const propose=(regenerate:boolean)=>{
    const count=(assembly?.tiles[direction]??0)+(regenerate?0:extra);
    const result=expandWorldLocation(world,location.locationId,direction,count,population,regenerate);
    if(result){setProposal({result,before:current});setNotice('');}
  };
  return <details className="rounded border border-[#34323b] p-2 space-y-2">
    <summary className="cursor-pointer text-[#E5B454]">World Auto Expansion</summary>
    <label className="block"><input type="checkbox" checked={locked} onChange={e=>patchLock(e.target.checked)}/> Kunci lokasi</label>
    <div className="flex flex-wrap gap-2">
      <select aria-label="Objek untuk dikunci" className={selectClass} value={object} onChange={e=>setObject(e.target.value)}>
        <option value="">Pilih objek atau modul</option>
        {entries.map(([id,name])=><option key={id} value={id}>{assembly?.lockedIds.includes(id)?'🔒 ':''}{name} · {id}</option>)}
      </select>
      <button className={button} type="button" disabled={!object} onClick={()=>patchLock(locked,object)}>
        {assembly?.lockedIds.includes(object)?'Buka kunci objek':'Kunci objek'}
      </button>
    </div>
    <div className="flex flex-wrap gap-2">
      <label>Arah <select className={selectClass} value={direction} onChange={e=>{setDirection(e.target.value as WorldDirection);setProposal(undefined);}}>
        {WORLD_DIRECTIONS.map(dir=><option key={dir} value={dir}>{sides[dir]}</option>)}
      </select></label>
      <label>Blok tambahan <input className={selectClass+' w-14'} type="number" min="1" max="8" value={extra}
        onChange={e=>setExtra(Math.max(1,Math.min(8,Math.floor(Number(e.target.value)))))}/></label>
      {POPULATION_KEYS.filter(key=>key!=='npc').map(key=>{
        const value=population[key]??assembly?.population[key]??'normal';
        return <label key={key}>{label[key]} <select className={selectClass} value={typeof value==='number'?'custom':value}
          onChange={e=>setPopulation({...population,[key]:e.target.value==='custom'?.65:e.target.value as PopulationLevel})}>
          {Object.keys(POPULATION_LEVELS).map(level=><option key={level}>{level}</option>)}
          <option value="custom">Custom</option>
        </select>
        {typeof value==='number'&&<input aria-label={label[key]+' custom'} className={selectClass+' w-16'}
          type="number" min="0" max="1" step=".05" value={value}
          onChange={e=>setPopulation({...population,[key]:Math.min(1,Math.max(0,Number(e.target.value)))})}/>}</label>;
      })}
    </div>
    <p className="text-[#aaa5a0]">Kepadatan NPC latar diatur per shot melalui kontrol lokasi atau melalui storyboard JSON.</p>
    <div className="flex flex-wrap gap-2">
      <button className={button} type="button" disabled={locked||location.kind==='interior'} onClick={()=>propose(false)}>Pratinjau perluasan</button>
      <button className={button} type="button" disabled={locked||!(assembly?.tiles[direction])} onClick={()=>propose(true)}>Pratinjau regenerasi arah ini</button>
      <button className={button} type="button" disabled={!undo||undo.after!==current} onClick={()=>{
        if(!undo||undo.after!==current)return;
        commit(replaceLocation(world,undo.before,location.locationId));setUndo(undefined);
        setNotice('Perubahan lokasi dikembalikan.');
      }}>Undo lokasi</button>
    </div>
    {proposal&&<div role="status" className="rounded border border-[#69543b] p-2">
      <ExpansionMap location={proposal.result.location}/>
      <p>{proposal.result.tiles} blok arah {sides[direction]} · {proposal.result.location.modules?.length??0} modul total
        {' · '}{proposal.result.addedProps} properti dari proses ini{proposal.result.limit?' · batas kapasitas tercapai':''}</p>
      {proposal.before!==current&&<p>Lokasi berubah. Buat ulang pratinjau sebelum menerapkan.</p>}
      <button className={button} type="button" disabled={proposal.before!==current||locked} onClick={()=>{
        const next=replaceLocation(world,proposal.result.world,location.locationId);
        setUndo({before:world,after:locationState(next,location.locationId)});
        commit(next);setProposal(undefined);setNotice('Perubahan diterapkan pada lokasi ini.');
      }}>Terapkan perubahan</button>
    </div>}
    {notice&&<p role="status">{notice}</p>}
  </details>;
}

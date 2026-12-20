import type {TowerOptions} from '../studio/worldExtensionBuildings';
import {useMemo,useState} from 'react';
import {WORLD_LIBRARY,WORLD_LIBRARY_CATEGORIES,WORLD_LIBRARY_URL,type LibraryEntry} from '../studio/worldLibrary';

const pageSize=12;
export function WorldLibraryPanel({onUse,hasLocation}:{onUse:(entry:LibraryEntry,tower?:TowerOptions)=>void;hasLocation:boolean}){
  const [open,setOpen]=useState(false);
  const [category,setCategory]=useState<LibraryEntry['category']>('building');
  const [query,setQuery]=useState('');
  const [offset,setOffset]=useState(0);
  const [tower,setTower]=useState<TowerOptions>({floors:10,storeyHeightCm:332,facade:'glass'});
  const entries=useMemo(()=>WORLD_LIBRARY.filter(item=>item.category===category&&
    `${item.label} ${item.id}`.toLowerCase().includes(query.trim().toLowerCase())),[category,query]);
  return <details onToggle={e=>setOpen(e.currentTarget.open)} className="rounded border border-[#302B25] bg-[#17171C] p-2 space-y-2">
    <summary className="cursor-pointer font-semibold text-[#E5B454]">Permanent Environment &amp; 3D Asset Library</summary>
    {open&&<>
      <div className="flex flex-wrap gap-2">
        <select aria-label="Kategori aset dunia" value={category} className="min-h-8 rounded bg-[#101015] px-2"
          onChange={e=>{setCategory(e.target.value as LibraryEntry['category']);setOffset(0);}}>
          {WORLD_LIBRARY_CATEGORIES.map(([id,name])=><option key={id} value={id}>{name}</option>)}
        </select>
        <input aria-label="Cari aset dunia" value={query} placeholder="Cari aset…" className="min-w-28 min-h-8 rounded bg-[#101015] px-2"
          onChange={e=>{setQuery(e.target.value);setOffset(0);}}/>
      </div>
      {entries.slice(offset,offset+pageSize).some(item=>item.id==='skyscraper')&&
        <fieldset className="flex flex-wrap gap-2 rounded border border-[#323039] p-2">
          <legend>Pencakar langit</legend>
          <label>Lantai <input type="number" min="6" max="16" value={tower.floors} className="w-12 bg-[#101015]"
            onChange={e=>setTower({...tower,floors:Number(e.target.value)})}/></label>
          <label>Tinggi lantai (cm) <input type="number" min="305" max="420" value={tower.storeyHeightCm}
            className="w-16 bg-[#101015]" onChange={e=>setTower({...tower,storeyHeightCm:Number(e.target.value)})}/></label>
          <label>Fasad <select value={tower.facade} className="bg-[#101015]"
            onChange={e=>setTower({...tower,facade:e.target.value as TowerOptions['facade']})}>
              <option value="glass">Kaca</option><option value="stone">Batu</option><option value="bronze">Perunggu</option>
            </select></label>
        </fieldset>}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {entries.slice(offset,offset+pageSize).map(item=>{
          const canUse=hasLocation||item.category==='building'||item.category==='environment'||item.category==='special-environment';
          return <button key={item.id} type="button" disabled={!canUse} onClick={()=>onUse(item,item.id==='skyscraper'?tower:undefined)}
            className="min-w-0 rounded border border-[#323039] bg-[#101015] p-1.5 text-left disabled:opacity-50 hover:border-[#E5B454]">
            <img src={WORLD_LIBRARY_URL+'thumbs/'+item.id+'.png'} width="108" height="80" alt=""
              loading="lazy" decoding="async" className="w-full aspect-[4/3] object-cover rounded" />
            <span className="block pt-1">{item.label}</span>
          </button>;
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-[#AAA5A0]">{entries.length} tersedia</span>
        {offset>0&&<button type="button" onClick={()=>setOffset(offset-pageSize)}>Sebelumnya</button>}
        {offset+pageSize<entries.length&&<button type="button" onClick={()=>setOffset(offset+pageSize)}>Berikutnya</button>}
      </div>
    </>}
  </details>;
}

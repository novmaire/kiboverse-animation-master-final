import {CreatureSizeControls} from './CreatureSizeControls';
import type {EpisodeCastMember,ShotCastPlacement3D,StoryboardShotSkeleton,WorldPropInstance} from '../types/productionLayout';
import {CREATURE_BY_ID,ANIMAL_EXPRESSIONS,MONSTER_EXPRESSIONS,CREATURE_MOTIONS,type CreatureLook} from '../studio/creatureCatalog';
import {FANTASY_CUE_BY_ID,type FantasyCue} from '../studio/fantasyCatalog';

interface Props {
  shot:StoryboardShotSkeleton;
  cast:EpisodeCastMember[];
  cues:FantasyCue[];
  props:WorldPropInstance[];
  onLook:(castId:string,look:CreatureLook)=>void;
  onPlacement:(placement:ShotCastPlacement3D)=>void;
  onCue:(id:string,next?:FantasyCue)=>void;
}
const field='rounded bg-[#101015] px-2 py-1';
const axes=['x','y','z'] as const;
const expressionLabels={neutral:'Netral',happy:'Senang',alert:'Waspada',sleepy:'Mengantuk',
  angry:'Marah',threatening:'Mengancam',startled:'Terkejut',reactive:'Bereaksi'};

export function FantasyShotControls({shot,cast,cues,props,onLook,onPlacement,onCue}:Props){
  const placed=shot.castPlacements??[];
  const actors=placed.flatMap(p=>{
    const member=cast.find(m=>m.castId===p.castId);
    const spec=member?.creature && CREATURE_BY_ID.get(member.creature.assetId);
    return spec&&member?.creature?[{p,member,spec,look:member.creature}]:[];
  });
  if(!actors.length&&!cues.length)return null;
  return <details className="rounded border border-[#302B25] p-2 space-y-2">
    <summary className="cursor-pointer text-[#E5B454]">Makhluk, cuaca &amp; VFX · {shot.title}</summary>
    {actors.map(({p,member,spec,look})=><fieldset key={p.actorId??p.castId}
      className="rounded border border-[#323039] flex flex-wrap gap-2 p-2 items-center">
      <legend>{member.name}</legend>
      <label>Gerak <select className={field} value={p.creatureMotion??spec.naturalMotion}
        onChange={e=>onPlacement({...p,creatureMotion:e.target.value as typeof p.creatureMotion})}>
        {CREATURE_MOTIONS.map(m=><option key={m}>{m}</option>)}
      </select></label>
      <label>Pergerakan posisi <select className={field} value={p.rootMode??'in_place'}
        onChange={e=>onPlacement({...p,rootMode:e.target.value as typeof p.rootMode})}>
        <option value="in_place">Di tempat</option><option value="root_motion">Root motion</option>
      </select></label>
      <label>Ekspresi <select className={field} value={p.creatureExpression??'neutral'}
        onChange={e=>onPlacement({...p,creatureExpression:e.target.value as typeof p.creatureExpression})}>
        {(spec.category==='monster'?MONSTER_EXPRESSIONS:ANIMAL_EXPRESSIONS).map(m=><option key={m} value={m}>{expressionLabels[m]}</option>)}
      </select></label>
      <label>Warna <input type="color" value={look.color??spec.colors[0]} onChange={e=>onLook(member.castId,{...look,color:e.target.value})}/></label>
      <CreatureSizeControls look={look} castId={member.castId} actorId={p.actorId??p.castId}
        onLook={next=>onLook(member.castId,next)}/>
      {axes.map(a=><label key={a}>{a.toUpperCase()} cm <input type="number" className={field+' w-20'}
        value={p.positionCm?.[a]??0} onChange={e=>onPlacement({...p,positionCm:{x:0,y:0,z:0,...p.positionCm,[a]:Number(e.target.value)}})}/></label>)}
    </fieldset>)}
    {cues.map(cue=><fieldset key={cue.id} className="rounded border border-[#323039] flex flex-wrap gap-2 p-2 items-center">
      <legend>{FANTASY_CUE_BY_ID.get(cue.presetId)?.title}</legend>
      {([['startSec','Awal (s)',.05],['durationSec','Durasi (s)',.05],['intensity','Intensitas',.05],
        ['speedCmSec','Laju (cm/s)',1],['density','Kepadatan',1],['sizeCm','Ukuran (cm)',1]] as const).map(([key,label,step])=>
        <label key={key}>{label} <input type="number" className={field+' w-20'} min="0" step={step} value={cue[key]}
          onChange={e=>onCue(cue.id,{...cue,[key]:Number(e.target.value)})}/></label>)}
      {(['positionCm','direction'] as const).flatMap(key=>axes.map(axis=><label key={key+axis}>
        {key==='positionCm'?'Posisi':'Arah'} {axis.toUpperCase()} <input type="number" className={field+' w-20'}
          step={key==='direction'?.05:1} value={cue[key][axis]}
          onChange={e=>onCue(cue.id,{...cue,[key]:{...cue[key],[axis]:Number(e.target.value)}})}/></label>))}
      <label>Warna <input type="color" value={cue.color} onChange={e=>onCue(cue.id,{...cue,color:e.target.value})}/></label>
      <label>Waktu <select className={field} value={cue.shotId?'shot':'episode'}
        onChange={e=>onCue(cue.id,{...cue,shotId:e.target.value==='shot'?shot.id:undefined})}>
        <option value="shot">Relatif terhadap shot</option><option value="episode">Relatif terhadap episode</option>
      </select></label>
      <label>Attachment <select className={field} value={cue.attachment?cue.attachment.kind+':'+cue.attachment.id:''}
        onChange={e=>{
          const [kind,id]=e.target.value.split(/:(.*)/);
          onCue(cue.id,{...cue,attachment:id?{kind:kind==='prop'?'prop':'actor',id}:undefined});
        }}>
        <option value="">Dunia</option>
        {placed.map(p=><option key={p.actorId??p.castId} value={'actor:'+(p.actorId??p.castId)}>
          {cast.find(m=>m.castId===p.castId)?.name??p.castId}</option>)}
        {props.map(p=><option key={p.instanceId} value={'prop:'+p.instanceId}>{p.name??p.propId}</option>)}
      </select></label>
      {cue.attachment?.kind==='actor'&&<label>Titik attachment <select className={field} value={cue.attachment.anchor??''}
        onChange={e=>onCue(cue.id,{...cue,attachment:{...cue.attachment!,anchor:e.target.value||undefined}})}>
        <option value="">Akar</option><option value="head">Kepala</option><option value="eyes">Mata</option>
        <option value="jaw">Rahang</option><option value="hand_-1">Tangan kiri</option><option value="hand_1">Tangan kanan</option>
      </select></label>}
      <button type="button" onClick={()=>onCue(cue.id)} className="rounded border border-[#67504B] px-2 py-1">Hapus cue</button>
    </fieldset>)}
  </details>;
}

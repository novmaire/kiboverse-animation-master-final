import {CreatureScalePreview} from './CreatureScalePreview';
import {useEffect,useState} from 'react';
import {CREATURE_AXIS,CREATURE_SCALE_PRESETS,creatureSizeForActor,sanitizeCreatureSize,type CreatureLook,type CreatureSize} from '../studio/creatureCatalog';
import {CREATURE_MAX_CM,CREATURE_MIN_CM,creatureOriginalDimensions,resolveCreatureSize} from '../studio/creatureScale';

const inputClass='w-24 rounded bg-[#101015] px-2 py-1';
const labels={x:'Lebar',y:'Tinggi',z:'Kedalaman'};
const pretty=(n:number)=>String(Number(n.toFixed(3)));

function NumericSize({label,value,min,max,onValue}:{label:string;value:number;min:number;max:number;onValue:(v:number)=>void}){
  const [text,setText]=useState(pretty(value));
  const [editing,setEditing]=useState(false);
  useEffect(()=>{if(!editing)setText(pretty(value));},[value,editing]);
  const number=Number(text);
  const outOfRange=text!==''&&Number.isFinite(number)&&(number<min||number>max);
  return <label className="flex flex-col">{label}
    <input type="number" className={inputClass} min={min} max={max} step="any" value={text}
      aria-invalid={outOfRange} onFocus={()=>setEditing(true)} onBlur={()=>setEditing(false)}
      onChange={e=>{
        const raw=e.target.value,n=Number(raw);
        setText(raw);
        if(raw!==''&&Number.isFinite(n)&&n>=min&&n<=max)onValue(n);
      }} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}/>
  </label>;
}

export function CreatureSizeControls({look,actorId,castId,onLook}:{
  look:CreatureLook;actorId:string;castId:string;onLook:(look:CreatureLook)=>void;
}){
  const [preview,setPreview]=useState(false);
  const size=creatureSizeForActor(look,actorId);
  const bounds=resolveCreatureSize(look,actorId);
  const original=creatureOriginalDimensions(look.assetId);
  const locked=size.proportionsLocked??!size.scaleXYZ;
  const update=(change:CreatureSize)=>{
    const next=sanitizeCreatureSize(change);
    if(actorId!==castId){
      onLook({...look,instanceSizes:{...look.instanceSizes,[actorId]:next}});
      return;
    }
    const {scale:_s,scaleXYZ:_v,dimensionsCm:_cm,proportionsLocked:_lock,...rest}=look;
    onLook({...rest,...next});
  };
  const uniform=(scale:number)=>update({scale,proportionsLocked:locked});
  const changeAxis=(axis:keyof typeof labels,value:number)=>{
    if(locked)uniform(value);
    else update({scaleXYZ:{...bounds.scaleXYZ,[axis]:value},proportionsLocked:false});
  };
  const setLock=(lock:boolean)=>lock?update({scale:bounds.scaleXYZ.y,proportionsLocked:true}):
    update({scaleXYZ:bounds.scaleXYZ,proportionsLocked:false});
  return <fieldset className="w-full rounded border border-[#464246] p-2">
    <legend>Ukuran makhluk</legend>
    <div className="flex flex-wrap gap-2 items-center">
      {Object.entries(CREATURE_SCALE_PRESETS).map(([name,scale])=><button type="button" key={name}
        className="rounded border border-[#67504B] px-2 py-1" onClick={()=>uniform(scale)}>{name}</button>)}
      <button type="button" className="rounded border border-[#67504B] px-2 py-1" onClick={()=>update({scale:1,proportionsLocked:true})}>
        Reset ukuran asli
      </button>
      <button type="button" className="rounded border border-[#67504B] px-2 py-1" aria-expanded={preview}
        onClick={()=>setPreview(open=>!open)}>{preview?'Tutup pratinjau ukuran':'Pratinjau ukuran'}</button>
      <label><input type="checkbox" checked={locked} onChange={e=>setLock(e.target.checked)}/> Kunci proporsi</label>
    </div>
    <div className="flex flex-wrap gap-2 mt-2">
      <NumericSize label="Skala" value={bounds.scaleXYZ.y} min={.00001} max={2500} onValue={uniform}/>
      {CREATURE_AXIS.map(axis=><NumericSize key={'cm'+axis} label={labels[axis]+' (cm)'}
        value={bounds.dimensions[axis]} min={CREATURE_MIN_CM} max={CREATURE_MAX_CM}
        onValue={n=>changeAxis(axis,n/original[axis])}/>)}
      {!locked&&CREATURE_AXIS.map(axis=><NumericSize key={axis} label={'Skala '+axis.toUpperCase()}
        value={bounds.scaleXYZ[axis]} min={CREATURE_MIN_CM/original[axis]} max={CREATURE_MAX_CM/original[axis]}
        onValue={n=>changeAxis(axis,n)}/>)}
    </div>
    {preview&&<CreatureScalePreview look={look} actorId={actorId}/>}
  </fieldset>;
}

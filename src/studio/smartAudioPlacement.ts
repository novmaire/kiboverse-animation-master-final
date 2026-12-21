import type {EpisodeAudioStudioState,KiboverseEpisodeRecord} from '../types/productionLayout';
import {permanentAudioMeta} from './audioCatalog';
import {MOTION_LIBRARY_BY_ID,resolveMotionId} from './motionLibrary';
import {collectAllNormalizedMotionCues,flattenEpisodeShots} from './motionEngine';

export function addStoryboardSoundCues(
  episode:Pick<KiboverseEpisodeRecord,'scenes'|'world'|'motionCues'|'expressionCues'|'durationSec'>,
  studio:EpisodeAudioStudioState,
):EpisodeAudioStudioState{
  const shots=flattenEpisodeShots(episode.scenes);
  const starts=new Map(shots.map(shot=>[shot.shot.id,shot.startSec]));
  const ends=new Map(shots.map(shot=>[shot.shot.id,shot.endSec]));
  const props=new Map(episode.world?.propInstances.map(prop=>[prop.instanceId,prop]));
  const cues=[...studio.sfxCues],mediaAssets={...studio.mediaAssets};
  const ids=new Set(cues.map(cue=>cue.id));
  const add=(source:string,catalogId:string,time:number,duration?:number)=>{
    const id='auto_sfx_'+source;
    if(ids.has(id)||!Number.isFinite(time)||time<0||time>=episode.durationSec||
      cues.some(cue=>cue.catalogId===catalogId&&Math.abs(cue.startSec-time)<.21))return;
    const meta=permanentAudioMeta(catalogId);
    if(!meta)return;
    const span=Math.min(duration??meta.durationSec,episode.durationSec-time,meta.durationSec);
    if(span<.03)return;
    mediaAssets[meta.mediaId]=meta;
    ids.add(id);
    cues.push({id,catalogId,label:meta.fileName.replace(/\.wav$/,''),mediaId:meta.mediaId,startSec:Number(time.toFixed(3)),
      durationSec:span,gain:.48,pan:0,muted:false,fadeInSec:.005,fadeOutSec:.035});
  };
  for(const cue of episode.world?.propCues??[]){
    const offset=cue.shotId&&cue.timeBase==='shot'?starts.get(cue.shotId)??0:0;
    const contact=offset+(cue.contactTimeSec??(cue.contactFrame!=null?cue.contactFrame/30:(cue.startSec+cue.endSec)/2));
    const prop=props.get(cue.targetInstanceId);
    if(cue.operation==='open')add(cue.cueId,'sfx_pintu_dibuka',contact);
    if(cue.operation==='close')add(cue.cueId,'sfx_pintu_ditutup',contact);
    if(cue.operation==='attach')add(cue.cueId,'sfx_ambil_benda',contact);
    if(cue.operation==='detach')add(cue.cueId,'sfx_meletakkan_barang',contact);
    if(cue.operation==='press'&&prop?.propId.includes('alarm'))add(cue.cueId,'sfx_alarm',Math.max(offset,contact-1.4),Math.min(1.4,contact-offset));
  }
  for(const cue of episode.world?.cinematicCues??[]){
    const time=cue.startSec+(cue.shotId?starts.get(cue.shotId)??0:0);
    if(cue.kind==='travel')add(cue.id,'sfx_kendaraan_melintas',time);
    if(cue.kind==='teleport')add(cue.id,'sfx_teleport',time+(cue.endSec-cue.startSec)/2);
    if(cue.kind==='scale')add(cue.id,'sfx_scale',time);
  }
  for(const cue of episode.world?.fantasyCues??[]){
    const at=cue.startSec+(cue.shotId?starts.get(cue.shotId)??0:0);
    if(cue.presetId==='portal'||cue.presetId==='teleport')add(cue.id,'sfx_'+cue.presetId,at);
    if(cue.presetId==='lightning'||cue.presetId==='thunderstorm')add(cue.id,'sfx_petir',at);
  }
  const footfalls=(id:string,motionId:string,start:number,end:number,speed:number,loop:boolean)=>{
    const motion=resolveMotionId(motionId,true);
    const spec=motion&&MOTION_LIBRARY_BY_ID.get(motion);
    if(!spec)return;
    const cycle=loop?spec.defaultDurationSec/Math.max(.1,speed):end-start;
    if(cycle<=0)return;
    const markers=spec.eventMarkers.filter(marker=>marker.name.includes('foot_contact'));
    if(!markers.length)return;
    for(let offset=0,iteration=0;start+offset<end&&iteration<300;offset+=cycle,iteration++){
      for(const marker of markers){
        const time=start+offset+marker.normalizedTime*cycle;
        if(time<end)add(id+'_'+iteration+'_'+marker.name,'sfx_langkah_kaki',time);
      }
    }
  };
  const motions=collectAllNormalizedMotionCues(episode,shots);
  for(const cue of motions){
    if(cue.layer==='base'&&cue.motionId)footfalls(cue.cueId,cue.motionId,cue.startSec,cue.endSec,cue.speed,cue.loop);
  }
  for(const {shot,startSec,endSec} of shots)for(const placement of shot.castPlacements??[]){
    const actorId=placement.actorId??placement.castId;
    if(placement.motionId&&placement.pathWaypointsCm?.length&&
      !motions.some(cue=>cue.actorId===actorId&&cue.layer==='base'&&cue.startSec<(ends.get(shot.id)??endSec)&&cue.endSec>startSec)){
      footfalls(shot.id+'_'+actorId,placement.motionId,startSec,endSec,1,true);
    }
  }
  return {...studio,mediaAssets,sfxCues:cues.sort((a,b)=>a.startSec-b.startSec)};
}

import type {CharacterPreset} from '../src/components/HairCustomizerPanel';
import type {KiboverseEpisodeRecord} from '../src/types/productionLayout';
import profiles from '../src/studio/permanentCharacters.json';
import {inspectStoryboardPreflight,buildEpisodeFromStoryboardStaged} from '../src/studio/storyboardImportEngine';
import {EpisodeAudioPlayerController,ingestLocalAudioFile,buildEpisodeAudioSchedule,evaluateDeterministicLipSyncForActors} from '../src/studio/audioStudioEngine';
import {commitStagedEpisodeZipBundle,exportEpisodeZipPackage,stageAndValidateEpisodeZipImport} from '../src/studio/episodeZipBundle';
import {runDeterministicMp4Export,probeMp4ExportCapabilities,runMp4ExportPreflight} from '../src/studio/mp4ExportEngine';
import {loadExternalHairFromBuffer} from '../src/studio/gltfHairLoader';
import {resolveActiveSubtitleCueAndChunk} from '../src/studio/subtitleEngine';
import {getEpisodeMediaBinary,recomputeEpisodeTimeline} from '../src/studio/episodeStorage';

const context={presets:profiles.slice(0,2) as unknown as CharacterPreset[],modularItems:[],storedHairs:[],bundledHairs:[],
  storedAccessories:[],modularBinaries:new Map()};
type Voices=Record<string,{fileName:string;encoded:string}>;

async function verifyPreviewAudio(episode:KiboverseEpisodeRecord){
  const player=new EpisodeAudioPlayerController();
  const startButton=document.createElement('button');
  startButton.textContent='Aktifkan audio pengujian';
  document.body.prepend(startButton);
  try{
    const state=await new Promise<AudioContextState|'unavailable'>(resolve=>{
      startButton.addEventListener('click',()=>{void player.unlockOnUserGesture().then(resolve);},{once:true});
    });
    if(state!=='running')throw Error(`Preview AudioContext: ${state}`);
    const samples=[];
    for(const start of [.9,6.35,11.7,.9]){
      player.resetTimelinePlayback();
      player.syncTimeline(episode,start,true);
      let peak=0;
      let activeSources=0;
      let clock=start;
      for(let i=0;i<25;i++){
        await new Promise(resolve=>setTimeout(resolve,70));
        clock=player.getSynchronizedTimeSec()??start;
        player.syncTimeline(episode,clock,true);
        const meter=player.getLiveMeterSnapshot();
        activeSources=Math.max(activeSources,meter.activeSourceCount);
        peak=Math.max(peak,meter.peakLeftLinear,meter.peakRightLinear);
        if(i>=3&&activeSources>=2&&peak>.01&&clock>start+.20)break;
      }
      if(clock<=start+.20||activeSources<2||peak<=.01)throw Error(`Sound or clock missing at ${start}`);
      player.syncTimeline(episode,clock,false);
      if(player.getSynchronizedTimeSec()!==null||player.getLiveMeterSnapshot().activeSourceCount!==0){
        throw Error('Audio did not stop when paused');
      }
      samples.push({start,elapsed:Math.round((clock-start)*1000)/1000,activeSources,peak});
    }
    return {contextState:state,samples,pauseReleasedSources:true,seekAndReplay:true};
  }finally{
    startButton.remove();
    player.stopAndReleaseAll();
  }
}

async function runFinalProduction(raw:string,voices:Voices,exportVideo=true,sceneScale:1|.5=1){
  const checked=inspectStoryboardPreflight(raw,{sourceKind:'json',sourceFileName:'storyboard.json'},context,[]);
  if(!checked.ok||!checked.report.canCommit)throw Error(JSON.stringify(checked));
  const staged=await buildEpisodeFromStoryboardStaged(checked.report,{resolutionCtx:context,existingEpisodes:[]});
  if(!staged.ok)throw Error(staged.error);
  const episode:KiboverseEpisodeRecord=staged.episode;
  const bins=new Map<string,ReturnType<typeof ingestLocalAudioFile>>();
  for (const cue of episode.cues){
    const voice=voices[cue.id];
    if(!voice)throw Error('Fixture missing '+cue.id);
    let pending=bins.get(voice.fileName);
    if(!pending){
      const bytes=Uint8Array.from(atob(voice.encoded),char=>char.charCodeAt(0));
      pending=ingestLocalAudioFile(new File([bytes],voice.fileName,{type:'audio/wav'}),'vo',episode.episodeId);
      bins.set(voice.fileName,pending);
    }
    const imported=await pending;
    if(!imported.ok)throw Error(imported.error);
    const meta=imported.meta;
    if(meta.durationSec<=0||!meta.waveformPeaks?.length||!meta.envelopePeaks?.length)throw Error('No decoded VO analysis');
    episode.audioStudio.mediaAssets[meta.mediaId]=meta;
    episode.audioStudio.cueVoMap[cue.id]=meta.mediaId;
    cue.voStatus='ready';
    cue.timingSource='estimated_local';
  }
  const timeline=recomputeEpisodeTimeline(episode.scenes,episode.cues,episode.audioStudio,episode.motionCues);
  episode.durationSec=timeline.durationSec;episode.scenes=timeline.scenes;episode.cues=timeline.cues;
  if(episode.subtitleConfig.mode!=='character-by-character')throw Error('Missing character subtitles');
  const zip=await exportEpisodeZipPackage(episode,context);
  const restored=await stageAndValidateEpisodeZipImport(await zip.blob.arrayBuffer(),[]);
  if(!restored.ok)throw Error(restored.error);
  if(restored.staged.warnings.some(w=>w.includes('Media audio')))throw Error(restored.staged.warnings.join('\n'));
  const schedule=buildEpisodeAudioSchedule(episode);
  const measured=schedule.events.filter(event=>event.layer==='vo').map(event=>({
    start:event.episodeStartSec,end:event.episodeEndSec,sourceStart:event.sourceStartSec,
    text:resolveActiveSubtitleCueAndChunk(episode.cues,event.episodeStartSec,episode.subtitleConfig).displayText,
    mouth:[...evaluateDeterministicLipSyncForActors(episode,event.episodeStartSec+.52)],
  }));
  if(measured.length!==episode.cues.length)throw Error('VO schedule count did not match cues');
  const mediaCounts={zipAssets:zip.assetCount,audioFiles:Object.keys(episode.audioStudio.mediaAssets).length};
  if(!exportVideo){
    const committed=await commitStagedEpisodeZipBundle(restored.staged,'create_new');
    const restoredEpisode=committed.episode;
    const restoredSchedule=buildEpisodeAudioSchedule(restoredEpisode);
    const restoredCueTimes=restoredEpisode.cues.map(cue=>[cue.startSec,cue.endSec,cue.timingSource]);
    const originalCueTimes=episode.cues.map(cue=>[cue.startSec,cue.endSec,cue.timingSource]);
    if(restoredEpisode.episodeId===episode.episodeId||
       restoredEpisode.subtitleConfig.mode!==episode.subtitleConfig.mode||
       JSON.stringify(restoredCueTimes)!==JSON.stringify(originalCueTimes)||
       restoredSchedule.missingReferences.length||restoredSchedule.events.length!==schedule.events.length){
      throw Error('Restored project changed the timeline, captions or audio schedule');
    }
    let verifiedRestoredVo=0;
    for(const cue of restoredEpisode.cues){
      const id=restoredEpisode.audioStudio.cueVoMap[cue.id];
      const binary=id?await getEpisodeMediaBinary(id):null;
      if(!binary?.buffer.byteLength)throw Error('Restored VO binary missing after ZIP commit');
      verifiedRestoredVo++;
    }
    const previewAudio=await verifyPreviewAudio(restoredEpisode);
    return {measured,mediaCounts,cues:episode.cues.length,restoredMediaCount:committed.restoredMediaCount,
      verifiedRestoredVo,restoredScheduleCount:restoredSchedule.events.length,restoredCueTimes,
      restoredSubtitleMode:restoredEpisode.subtitleConfig.mode,previewAudio};
  }
  const caps=await probeMp4ExportCapabilities();
  const report=runMp4ExportPreflight(episode,caps,{bitrateMbps:10,confirmHardwareFallback:true});
  if(!report.canStartExport)throw Error(JSON.stringify(report.issues));
  const hairs=new Map<string,ReturnType<typeof loadExternalHairFromBuffer>>();
  const resolvers={
    resolveHairAsset:async (member:KiboverseEpisodeRecord['cast'][number])=>{
      const path=member.assetRefs.hairAssetUrl;
      if(!path)return {asset:null,record:null};
      let request=hairs.get(path);
      if(!request){
        request=fetch(path).then(async response=>{
          if(!response.ok)throw Error(path);
          return loadExternalHairFromBuffer(await response.arrayBuffer(),member.assetRefs.hairFileName??'hair.glb');
        });
        hairs.set(path,request);
      }
      return {asset:await request,record:null};
    },
    resolveClothingAsset:async()=>null,
    resolveAccessoryAsset:async()=>({asset:null,record:null}),
  };
  try{
    const result=await runDeterministicMp4Export({episode,resolvers,encoderPath:'server_ffmpeg',bitrateMbps:10,
      softwareRasterScale:sceneScale,overlayOptions:{includeWatermark:false,includeStoryTitleOverlay:false},confirmSilentExport:false,confirmHardwareFallback:true,
      signal:new AbortController().signal,onProgress:progress=>{
        if(progress.currentFrame<=4||progress.currentFrame%120===0)console.log('export',progress.stage,progress.currentFrame,progress.totalFrames);
      }});
    return {result,measured,mediaCounts,sceneScale};
  }finally{
    for(const hair of hairs.values())(await hair).dispose();
  }
}
Object.assign(window,{runFinalProduction});

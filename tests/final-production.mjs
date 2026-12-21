import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import profiles from '../src/studio/permanentCharacters.json' with {type:'json'};
import {PERMANENT_SUBTITLE_STANDARD} from '../src/types/productionLayout.ts';
import {PERMANENT_AUDIO_CATALOG} from '../src/studio/audioCatalog.ts';
import {groupSubtitleCharacters,resolveActiveSubtitleCueAndChunk,splitSubtitleGraphemes,exportSubtitleCaptions} from '../src/studio/subtitleEngine.ts';
import {inspectStoryboardPreflight,buildEpisodeFromStoryboardStaged} from '../src/studio/storyboardImportEngine.ts';
import {buildEpisodeAudioSchedule,decodeWavBufferToPcm,extractWaveformAndEnvelopeFromPcm,evaluateDeterministicLipSyncForActors} from '../src/studio/audioStudioEngine.ts';
import {addStoryboardSoundCues} from '../src/studio/smartAudioPlacement.ts';
import {EXPORT_MAX_DURATION_SEC} from '../src/studio/videoExportLimits.ts';
import {evaluateWorldProductionFrame} from '../src/studio/ikCollisionEngine.ts';
import {validateEpisodeCameras} from '../src/studio/cameraEngine.ts';
import {flattenEpisodeShots} from '../src/studio/motionEngine.ts';

const words='Aku e\u0301 👨‍👩‍👧‍👦 siap!';
const grouped=groupSubtitleCharacters(words);
assert.equal(grouped.join(''),words);
assert.ok(grouped.every(group=>splitSubtitleGraphemes(group).filter(c=>!/^\s+$/u.test(c)).length>=2));
assert.ok(splitSubtitleGraphemes(words).includes('👨‍👩‍👧‍👦'));
assert.ok(splitSubtitleGraphemes(words).includes('e\u0301'));
const cue={id:'caption',kind:'narration',speakerId:'narrator',speakerName:'Narator',text:'Sabar!',startSec:2,endSec:4,
  wordTimestamps:[{word:'Sabar',startSec:2.25,endSec:3.9}],
  graphemeTimestamps:[{index:0,startSec:2.5,endSec:2.6}]};
const sub={...PERMANENT_SUBTITLE_STANDARD,uppercase:false};
assert.equal(resolveActiveSubtitleCueAndChunk([cue],2.49,sub).displayText,'');
assert.equal(resolveActiveSubtitleCueAndChunk([cue],2.50,sub).displayText,'Sa');
assert.equal(resolveActiveSubtitleCueAndChunk([cue],3.99,sub).displayText,'Sabar!');
const override={...cue,subtitleSegments:[{id:'1',text:'Halo',startSec:2,endSec:3},{id:'2',text:'Lagi',startSec:3,endSec:4}]};
assert.ok(exportSubtitleCaptions([override],sub,'srt').includes('00:00:03,000 --> 00:00:04,000\nLagi'));

const counts={bgm:0,sfx:0,ambience:0};
for(const asset of Object.values(PERMANENT_AUDIO_CATALOG)){
  const bytes=readFileSync('public/assets/audio/'+asset.fileName);
  assert.equal(bytes.byteLength,asset.byteLength);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),asset.sha256);
  const pcm=decodeWavBufferToPcm(Uint8Array.from(bytes).buffer);
  assert.ok(pcm);
  assert.equal(pcm.sampleRate,asset.sampleRate);
  assert.ok(pcm.channelData[0].some(sample=>Math.abs(sample)>.07),asset.id);
  assert.equal(asset.license,'CC0-1.0');
  counts[asset.kind]++;
}
assert.deepEqual(counts,{bgm:13,sfx:52,ambience:15});
const context={presets:profiles.slice(0,2),modularItems:[],storedHairs:[],bundledHairs:[],storedAccessories:[],modularBinaries:new Map()};
async function fromStoryboard(fileName){
  const raw=readFileSync('docs/p2.5c3/'+fileName,'utf8');
  const preflight=inspectStoryboardPreflight(raw,{sourceKind:'json',sourceFileName:fileName},context,[]);
  assert.ok(preflight.ok&&preflight.report.canCommit);
  const staged=await buildEpisodeFromStoryboardStaged(preflight.report,{resolutionCtx:context,existingEpisodes:[]});
  assert.ok(staged.ok,staged.error);
  return staged.episode;
}
const story=await fromStoryboard('storyboard-produksi.json');
assert.equal(story.subtitleConfig.mode,'character-by-character');
const cameras=validateEpisodeCameras(story,flattenEpisodeShots(story.scenes));
assert.equal(cameras.readyCount,3);
assert.equal(cameras.blockedCount,0);
assert.deepEqual(cameras.warnings,[]);
for(const [time,owner,hand] of [[5.31,'kibo','left'],[7.56,'kibo','left'],[7.65,'lumi','right']]){
  const frame=evaluateWorldProductionFrame(story,time);
  const prop=frame.world.propsById.phone;
  assert.equal(prop.state.ownerActorId,owner);
  const actor=frame.actors.find(item=>item.actorId===owner);
  const palm=hand==='left'?actor.fk.palmLCm:actor.fk.palmRCm;
  const grip=prop.anchorsWorld[`grip_${hand}`].positionCm;
  assert.ok(Math.hypot(palm.x-grip.x,palm.y-grip.y,palm.z-grip.z)<1);
}
const schedule=buildEpisodeAudioSchedule(story);
assert.ok(schedule.events.some(event=>event.subChannel==='ambience'));
assert.ok(schedule.events.some(event=>event.subChannel==='bgm'));
assert.ok(schedule.events.some(event=>event.subChannel==='sfx'));
const automatic=addStoryboardSoundCues(story,story.audioStudio);
assert.ok(automatic.sfxCues.length>story.audioStudio.sfxCues.length);
assert.deepEqual(addStoryboardSoundCues(story,automatic),automatic);
const info=story.cues.find(cue=>cue.speakerId==='kibo');
const pcm=decodeWavBufferToPcm(Uint8Array.from(readFileSync('docs/p2.5c3/vo-kibo.wav')).buffer);
const peaks=extractWaveformAndEnvelopeFromPcm(pcm);
story.audioStudio.cueVoMap[info.id]='voice-kibo';
story.audioStudio.mediaAssets['voice-kibo']={role:'vo',mediaId:'voice-kibo',durationSec:pcm.length/pcm.sampleRate,
  envelopePeaks:peaks.envelopePeaks,fileName:'vo-kibo.wav',mimeType:'audio/wav',byteLength:100,createdAt:0};
assert.ok(Array.from({length:18},(_,i)=>evaluateDeterministicLipSyncForActors(story,info.startSec+i*.14))
  .some(frame=>frame.get('kibo')?.mouthOpen>.1&&frame.get('lumi')?.mouthOpen===0));
assert.equal(evaluateDeterministicLipSyncForActors(story,1).get('kibo').mouthOpen,0);
const long=await fromStoryboard('storyboard-120-detik.json');
assert.equal(long.durationSec,120);
assert.ok(EXPORT_MAX_DURATION_SEC>=120);
console.log(JSON.stringify({counts,unicode:true,subtitleEditing:true,automaticAudio:true,mouthIsolation:true,
  longDuration:120,readyCameras:cameras.readyCount,blockedCameras:cameras.blockedCount,verifiedPhoneContacts:3}));

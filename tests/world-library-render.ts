import raw from '../docs/p2.5b/storyboard-review.json';
import profiles from '../src/studio/permanentCharacters.json';
import type {CharacterPreset} from '../src/components/HairCustomizerPanel';
import {inspectStoryboardPreflight,buildEpisodeFromStoryboardStaged} from '../src/studio/storyboardImportEngine';
import {createMp4ExportStageSession} from '../src/studio/productionStageEngine';
import {loadExternalHairFromBuffer} from '../src/studio/gltfHairLoader';
import {evaluateWorldProductionFrame} from '../src/studio/ikCollisionEngine';
import {evaluateProductionCamera} from '../src/studio/cameraEngine';

const ctx={presets:profiles.slice(0,2) as unknown as CharacterPreset[],modularItems:[],storedHairs:[],bundledHairs:[],
  storedAccessories:[],modularBinaries:new Map()};
export async function captureWorldStoryboard(storyboard:unknown,shots:ReadonlyArray<readonly [string,number]>,selected:string[]=[],stillPreviewSize?:{width:number;height:number},expectedActors=2){
  const preflight=inspectStoryboardPreflight(JSON.stringify(storyboard),{sourceKind:'json',sourceFileName:'storyboard-review.json'},ctx,[]);
  if(!preflight.ok)throw Error(preflight.fatalError);
  if(!preflight.report.canCommit)throw Error(JSON.stringify(preflight.report.fatalErrors));
  const built=await buildEpisodeFromStoryboardStaged(preflight.report,{resolutionCtx:ctx,existingEpisodes:[]});
  if(!built.ok)throw Error(built.error);
  const episode=built.episode;
  const assets=new Map<string,ReturnType<typeof loadExternalHairFromBuffer>>();
  const stage=createMp4ExportStageSession(episode,{
    resolveHairAsset:async member=>{
      const refs=member.assetRefs;
      if(!refs.hairAssetUrl)throw Error('No permanent hair URL for '+member.castId);
      let request=assets.get(refs.hairAssetUrl);
      if(!request){
        request=fetch(refs.hairAssetUrl).then(async response=>{
          if(!response.ok)throw Error('Missing '+refs.hairAssetUrl);
          return loadExternalHairFromBuffer(await response.arrayBuffer(),refs.hairFileName??'hair.glb');
        });
        assets.set(refs.hairAssetUrl,request);
      }
      return {asset:await request,record:null};
    },
    resolveClothingAsset:async()=>null,
    resolveAccessoryAsset:async()=>({asset:null,record:null}),
  },{allowSoftwareFallback:!stillPreviewSize,stillPreviewSize});
  try{
    const preload=await stage.preloadAllAssets(120000);
    if(preload.missingActorAssets.length||preload.actorCount!==expectedActors)throw Error(JSON.stringify(preload));
    const frames=[];
    for(const [id,time] of shots){
      if(selected.length && !selected.includes(id))continue;
      const worldFrame=evaluateWorldProductionFrame(episode,time);
      const camera=evaluateProductionCamera(worldFrame,{aspectOverride:stage.canvas.width/stage.canvas.height});
      const started=performance.now();
      await stage.renderFrameAtTimecode(time,120000);
      if(stage.isContextLost())throw Error('WebGL context lost at '+id);
      const evidence=stage.canvas.toDataURL('image/webp',.94);
      frames.push({id,time,location:worldFrame.world.location?.name,camera:camera.positionCm,
        cameraAdjusted:camera.collisionAdjusted, warnings:camera.framingWarnings.map(w=>w.code),
        actors:worldFrame.actors.filter(actor=>actor.visible).map(actor=>actor.member.sourceCharacterId),
        creatures:worldFrame.world.creatureActors?.map(actor=>({id:actor.actorId,assetId:actor.look.assetId,motion:actor.motion,positionCm:actor.positionCm})),
        effects:worldFrame.world.fantasyFrames?.map(effect=>({id:effect.presetId,ageSec:effect.ageSec,positionCm:effect.positionCm})),
        modules:worldFrame.world.location?.modules?.length, milliseconds:Math.round(performance.now()-started),evidence});
      console.log('captured',id);
    }
    return {size:[stage.canvas.width,stage.canvas.height],assets:preload.actorCount,frames};
  }finally{
    stage.dispose();
    for(const request of assets.values())(await request).dispose();
  }
}
    const shots=[
      ['modern-house',1],['school',4],['hospital',7],
      ['patient-room',10],['city',13],['woodland',16],
    ] as const;
if(typeof window!=='undefined')Object.assign(window,{captureWorld:(selected:string[])=>captureWorldStoryboard(raw,shots,selected)});

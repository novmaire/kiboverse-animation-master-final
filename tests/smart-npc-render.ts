import raw from '../docs/p2.4/storyboard-example.json';
import { inspectStoryboardPreflight, buildEpisodeFromStoryboardStaged } from '../src/studio/storyboardImportEngine';
import { createMp4ExportStageSession } from '../src/studio/productionStageEngine';
import { loadExternalHairFromBuffer } from '../src/studio/gltfHairLoader';
import { createEmptyEpisodeWorldState } from '../src/studio/worldEngine';
import { evaluateWorldProductionFrame } from '../src/studio/ikCollisionEngine';
import type { WorldLocationDef } from '../src/types/productionLayout';

const ctx={modularItems:[],storedHairs:[],bundledHairs:[],presets:[],storedAccessories:[],modularBinaries:new Map()};
async function review(){
  const report=inspectStoryboardPreflight(JSON.stringify(raw),{sourceKind:'json',sourceFileName:'storyboard-example.json'},ctx,[]);
  if(!report.ok)throw Error(report.fatalError);
  const built=await buildEpisodeFromStoryboardStaged(report.report,{resolutionCtx:ctx,existingEpisodes:[]});
  if(!built.ok)throw Error(built.error);
  const episode=built.episode;
  const locations:WorldLocationDef[] = [{
    locationId:'review',name:'Halaman uji',kind:'exterior', originCm:{x:-600,y:0,z:-600},
    sizeCm:{x:1200,y:400,z:1200},axes:{right:'+X',up:'+Y',forward:'+Z'},facingDeg:0,
    bounds:{minCm:{x:-600,y:0,z:-600},maxCm:{x:600,y:400,z:600}},
    floorLevelCm:0,wallThicknessCm:0,floorTextureKind:'concrete',
  }];
  episode.world={...createEmptyEpisodeWorldState(),locations,defaultLocationId:'review'};
  const positions=[[-97,35],[85,30],[-45,-175],[35,-195]];
  for(const scene of episode.scenes){
    scene.locationId='review';
    for(const shot of scene.shots){
      shot.cameraSpec={
        shotId:shot.id,shotType:'wide',moveType:'static',durationSec:shot.durationSec,
        positionCm:{x:37,y:157,z:660},targetCm:{x:0,y:85,z:-20},
        verticalFovDeg:42,aspect:9/16,
      };
      shot.castPlacements=episode.cast.map((m,index)=>({
        castId:m.castId, positionCm:{x:positions[index][0],y:0,z:positions[index][1]},
        visible:true,motionId:scene.id==='opening'&&index===0?'wave':'idle',
        expression:index===0?'berbicara':'senyum',
      }));
    }
  }
  const loaded=new Map<string,ReturnType<typeof loadExternalHairFromBuffer>>();
  const session=createMp4ExportStageSession(episode,{
    resolveHairAsset:async member=>{
      const ref=member.assetRefs;
      if(!ref.hairAssetUrl)return {asset:null,record:null};
      let request=loaded.get(ref.hairAssetUrl);
      if(!request){
        request=fetch(ref.hairAssetUrl).then(async response=>{
          if(!response.ok)throw Error('missing_asset: '+ref.hairAssetUrl);
          return loadExternalHairFromBuffer(await response.arrayBuffer(),ref.hairFileName??'hair.glb');
        });
        loaded.set(ref.hairAssetUrl,request);
      }
      return {asset:await request,record:null};
    },
    resolveClothingAsset:async()=>null,
    resolveAccessoryAsset:async()=>({asset:null,record:null}),
  },{allowSoftwareFallback:true});
  try{
    const assets=await session.preloadAllAssets(120000);
    const frames:Record<string,string>={};
    const identity=episode.cast.map(m=>({id:m.castId,face:m.snapshotConfig.faceStyle,hair:m.assetRefs.hairAssetId,status:m.validationStatus,
      anchor:m.snapshotConfig.externalConfig.fitVersion,mode:m.snapshotConfig.smartWardrobe?.composition.mode}));
    const visible=[];
    for(const [label,time] of [['group',.9],['continuity',3.4]] as const){
      visible.push(evaluateWorldProductionFrame(episode,time).actors.filter(a=>a.visible).map(a=>a.actorId));
      await session.renderFrameAtTimecode(time,120000);
      frames[label]=session.canvas.toDataURL('image/png');
    }
    return {frames,identity,visible,actors:assets.actorCount,missing:assets.missingActorAssets,contextLost:session.isContextLost(),loads:loaded.size};
  }finally{
    session.dispose();
    for(const asset of loaded.values())(await asset).dispose();
  }
}
Object.assign(window,{reviewSmartNpc:review});

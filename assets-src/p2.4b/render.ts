import * as T from 'three';
import { DEFAULT_EYE_CUSTOM_CONFIG } from '../../src/studio/faceEngine';
import { createStudioKit } from '../../src/studio/engine';
import { createLumiRig } from '../../src/studio/lumi';
import { loadExternalHairFromBuffer } from '../../src/studio/gltfHairLoader';
import { createProductionVisualRig, queryGpuCapabilityInfo } from '../../src/studio/productionStageEngine';
import { resolveEffectiveVisualState, resolveActualPreviewCapabilities, DEFAULT_PREVIEW_QUALITY } from '../../src/studio/visualPresetEngine';
import { CHARACTER_TYPE_OPTIONS, CHARACTER_TYPE_SPECS, type CharacterTypeId } from '../../src/studio/bodyProfile';
import { HEAD_SHAPE_PRESETS } from '../../src/studio/headEngine';
import { EMPTY_ACCESSORY_CONFIG } from '../../src/studio/accessoriesEngine';
import { HAIR_COLLECTION, HAIR_COLLECTION_URL, fitCollectionHair } from '../../src/studio/hairCollection';

const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.shadowMap.enabled=true;
const gpu={...queryGpuCapabilityInfo(renderer,false),devicePixelRatio:1};
const scene=new T.Scene();
const visual=createProductionVisualRig(scene,renderer,gpu);
const location={kind:'interior',locationId:'hair-review',name:'Hair Review',axes:{right:'+X',up:'+Y',forward:'+Z'},facingDeg:0,
  bounds:{minCm:{x:-250,y:0,z:-200},maxCm:{x:250,y:340,z:400}},originCm:{x:-250,y:0,z:-200},sizeCm:{x:500,y:340,z:600},
  floorLevelCm:0,wallThicknessCm:12,openings:[]} as const;
const room={...location,openings:[]};
const state=resolveEffectiveVisualState({episode:null,scene:null,shot:null,location:room,timeSec:0});
visual.applyVisual(room,state,resolveActualPreviewCapabilities(DEFAULT_PREVIEW_QUALITY,state.shadows,gpu));
scene.background=new T.Color('#343643');
scene.fog=null;
const camera=new T.PerspectiveCamera(30,1,.02,100);
const kit=createStudioKit(renderer);
const rig=createLumiRig(kit);
rig.setOutline(false);
rig.setAutoBlink?.(false);
scene.add(rig.root);
let loaded:Awaited<ReturnType<typeof loadExternalHairFromBuffer>>|undefined;
let currentId:string|undefined;

interface CaptureOptions {angles?:number[];size?:number;colors?:string[];shape?:string;pose?:boolean;body?:CharacterTypeId}
async function capture(id:string, options:CaptureOptions={}) {
  const item=HAIR_COLLECTION.find(h=>h.id===id);
  if(!item)throw Error('Unknown hair '+id);
  if(currentId!==id || !loaded){
    const response=await fetch(HAIR_COLLECTION_URL+item.file);
    if(!response.ok)throw Error('HTTP '+response.status+' '+item.id);
    const next=await loadExternalHairFromBuffer(await response.arrayBuffer(),item.file);
    loaded?.rootGroup.removeFromParent();loaded?.dispose();
    loaded=next;currentId=id;
  }
  const shape=HEAD_SHAPE_PRESETS.find(h=>h.id===(options.shape??'classic_rounded'))!.config;
  const type=item.age==='child'?(item.gender==='female'?'girl_child':'boy_child'):
    item.age==='senior'?(item.gender==='female'?'elder_female':'elder_male'):
    item.gender==='female'?'female_adult':'male_adult';
  const body=CHARACTER_TYPE_SPECS[options.body??type];
  rig.setBodyProfile?.(body.defaultBodyProfile);
  rig.setBodyScale?.(body.defaultBodyScale);
  rig.setOutfit?.(item.gender==='female'?'navy_hoodie_soft_wide_pants':'vintage_plaid_streetwear');
  rig.setSkinColor?.('#DDB99A');
  rig.setFaceConfig?.(item.gender==='female'?'adult-female':'adult-male', DEFAULT_EYE_CUSTOM_CONFIG);
  rig.pose(options.pose?{hy:.40,hx:-.16,hz:.08,aLz:.24,aRz:.24}:{});
  const size=options.size??240;
  renderer.setSize(size,size,false);
  const target=rig.head.getObjectByName('HeadMesh')!.getWorldPosition(new T.Vector3());
  target.y-=.22;
  const frames=[];
  const started=performance.now();
  for(const color of options.colors??['']){
    const config=fitCollectionHair(item,shape);
    if(color)Object.assign(config,{color,materialMode:'override'});
    rig.setAppearance?.(shape,EMPTY_ACCESSORY_CONFIG,{asset:loaded,config});
    rig.root.updateMatrixWorld(true);
    if(loaded.rootGroup.parent?.name!=='HairAnchor')throw Error('Hair detached from R15 head');
    for(const angle of options.angles??[0,180,270,90,45]){
      const yaw=T.MathUtils.degToRad(angle);
      camera.position.copy(target).add(new T.Vector3(Math.sin(yaw)*3.38,.06,Math.cos(yaw)*3.38));
      camera.lookAt(target);renderer.render(scene,camera);
      frames.push(renderer.domElement.toDataURL('image/webp',.94));
    }
  }
  return {frames,milliseconds:performance.now()-started,drawCalls:renderer.info.render.calls,contextLost:renderer.getContext().isContextLost()};
}
async function checkHeadMotion() {
  const results=[];
  const world=new T.Matrix4();
  for(const item of HAIR_COLLECTION){
    for(const spec of CHARACTER_TYPE_OPTIONS){
      await capture(item.id,{angles:[],size:24,body:spec.id});
      const anchor=loaded!.rootGroup.parent!;
      const fitted=loaded!.rootGroup.matrix.clone();
      const current=rig.head.matrixWorld.clone();
      for(const progress of [.25,.5,.75,1]){
        rig.pose({hy:.42*progress,hx:-.19*progress,hz:.12*progress,aLz:.34*progress,aRz:.28*progress});
        rig.root.updateMatrixWorld(true);
        world.multiplyMatrices(anchor.matrixWorld,fitted);
        const follows=world.elements.every((value,i)=>Math.abs(value-loaded!.rootGroup.matrixWorld.elements[i])<1e-7);
        const moved=current.elements.some((value,i)=>Math.abs(value-rig.head.matrixWorld.elements[i])>.001);
        if(!follows||!moved||anchor.name!=='HairAnchor')throw Error(item.id+' / '+spec.id+' lost its R15 head anchor');
      }
    }
    results.push({id:item.id,bodyTypes:CHARACTER_TYPE_OPTIONS.length,framesPerBody:4,pose:'yaw .42, pitch -.19, roll .12'});
  }
  return results;
}
Object.assign(window,{captureHair:capture,checkHeadMotion});

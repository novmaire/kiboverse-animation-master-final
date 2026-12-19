import * as T from 'three';
import { createStudioKit } from '../../src/studio/engine';
import { createLumiRig } from '../../src/studio/lumi';
import { loadExternalHairFromBuffer, type ExternalHairConfig } from '../../src/studio/gltfHairLoader';
import { createProductionVisualRig, createSharedContactShadowResources, queryGpuCapabilityInfo } from '../../src/studio/productionStageEngine';
import { resolveEffectiveVisualState, resolveActualPreviewCapabilities, DEFAULT_PREVIEW_QUALITY } from '../../src/studio/visualPresetEngine';
import { CHARACTER_TYPE_SPECS } from '../../src/studio/bodyProfile';
import { getExpressionPreset, sanitizeEyeCustomConfig, type ExpressionKey, type FaceStyleId } from '../../src/studio/faceEngine';
import { AUDIT_ASSETS, type Frame } from './review';
import { head, skins, faces } from './presets';
import { paintFace } from './face';
import { DEFAULT_ACCESSORY_CONFIG, type AccessoryConfig } from '../../src/studio/accessoriesEngine';
import type { HeadConfig } from '../../src/studio/headEngine';
import type { OutfitId, OutfitFittingConfig } from '../../src/studio/clothingEngine';
import type { BodyProfileId } from '../../src/studio/bodyProfile';
import profiles from '../../src/studio/permanentCharacters.json';

const renderer = new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.shadowMap.type = T.PCFShadowMap;
renderer.shadowMap.enabled = true;
const gpu = {...queryGpuCapabilityInfo(renderer,false),devicePixelRatio:1};
const scene = new T.Scene();
const stage = createProductionVisualRig(scene,renderer,gpu);
const camera=new T.PerspectiveCamera(31,1,.02,100);
const loaded=new Map<string,ReturnType<typeof loadExternalHairFromBuffer>>();
const assetBase='/assets/prototypes/p2.3a/';
const baseColor=new T.Color('#333742');
const floor = new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:'#494047',roughness:.91}));
floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const contact=createSharedContactShadowResources();
const disc=new T.Mesh(contact.geometry,contact.material);
disc.rotation.x=-Math.PI/2;scene.add(disc);
function hairAt(url:string) {
  let promise=loaded.get(url);
  if(!promise){
    promise=fetch(url).then(async response=>{
      if(!response.ok)throw Error(`GLB tidak tersedia (${response.status})`);
      return loadExternalHairFromBuffer(await response.arrayBuffer(),url);
    }).catch(err=>{loaded.delete(url);throw err;});
    loaded.set(url,promise);
  }
  return promise;
}

async function render(frame:Frame, width=420, height=420) {
  const npc=faces.find(x=>x.id===frame.id);
  const permanent=profiles.find(x=>x.name.startsWith(frame.id==='kibo'?'Kibo':'Lumi'));
  const safePermanent=npc?null:permanent;
  if(!npc&&!safePermanent)throw Error('Profil tidak tersedia');
  const draft=npc?CHARACTER_TYPE_SPECS[npc.body]:null;
  const hairUrl = npc
    ? (frame.original ? null : assetBase+npc.hair+'.glb')
    : (frame.original ? safePermanent!.glbAssetUrl : assetBase+frame.id+'-strand.glb');
  const hair=hairUrl?await hairAt(hairUrl):null;
  const kit=createStudioKit(renderer);
  const rig=createLumiRig(kit,npc?(g,a,skin)=>paintFace(g,npc.id,a,skin):undefined);
  try {
    if(draft){
      rig.setBodyProfile?.(draft.defaultBodyProfile);
      rig.setBodyScale?.(draft.defaultBodyScale);
      rig.setSkinColor?.(frame.skin??skins[2][1]);
      // Use existing outfits, without adding scoped copies or writing preset state.
      rig.setOutfit?.(npc?.id==='girl'||npc?.id==='adult-female'?'navy_hoodie_soft_wide_pants':'vintage_plaid_streetwear');
      rig.setAppearance?.(head,DEFAULT_ACCESSORY_CONFIG);
      if(hair)rig.head.getObjectByName('HairAnchor')!.add(hair.modelNode);
    }else if(safePermanent){
      const p=safePermanent;
      rig.setBodyProfile?.(p.bodyProfile as BodyProfileId);
      rig.setBodyScale?.(p.bodyScale);
      rig.setSkinColor?.(p.skinColor);
      rig.setOutfit?.(p.outfitStyle as OutfitId,p.outfitFitting as OutfitFittingConfig,p.bodyProfile as BodyProfileId);
      rig.setFaceConfig?.(p.faceStyle as FaceStyleId,sanitizeEyeCustomConfig(p.eyeConfig as Parameters<typeof sanitizeEyeCustomConfig>[0]));
      rig.setGaze?.(p.gaze.x,p.gaze.y);
      rig.setAppearance?.(p.head as HeadConfig,p.accessories as AccessoryConfig,
        hair?{asset:hair,config:p.externalConfig as ExternalHairConfig}:undefined);
    }
    hair?.modelNode.traverse(object => {
      if (object instanceof T.Mesh) object.receiveShadow=false;
    });
    rig.setAutoBlink?.(false);
    rig.setExpressionPreset?.(frame.expression??(safePermanent?.expression as ExpressionKey | undefined)??'netral',true);
    if(frame.lips!==undefined){
      rig.setLipSyncState?.({active:true,mouthOpen:frame.lips,mouthO:frame.lips*.5,mouthSmile:.35});
    }
    rig.pose(frame.pose ? {aLz:.22,aRz:-.22, hy:.12} : undefined);
    scene.add(rig.root);
    const location={kind:frame.light??'interior',locationId:'prototype',name:'Prototype',axes:{right:'+X',up:'+Y',forward:'+Z'},facingDeg:0,bounds:{minCm:{x:-250,y:0,z:-200},maxCm:{x:250,y:340,z:400}},originCm:{x:-250,y:0,z:-200},sizeCm:{x:500,y:340,z:600},
      floorLevelCm:0,wallThicknessCm:12,openings:[]} as const;
    const v=resolveEffectiveVisualState({episode:null,scene:null,shot:null,timeSec:0,location:{...location,openings:[]}});
    stage.applyVisual({...location,openings:[]},v,resolveActualPreviewCapabilities(DEFAULT_PREVIEW_QUALITY,v.shadows,gpu));
    scene.background=baseColor;
    scene.fog=null;
    const target=rig.head.getObjectByName('HeadMesh')!.getWorldPosition(new T.Vector3());
    const feet=rig.feet.map(f=>f.getWorldPosition(new T.Vector3()).y);
    floor.position.y=Math.min(...feet)-.16;
    disc.position.y=floor.position.y+.006;
    disc.visible=frame.body??false;
    disc.material.opacity=v.contactShadowOpacity;
    floor.visible=disc.visible;
    const aspect=width/height;
    camera.aspect=aspect;
    camera.updateProjectionMatrix();
    if(frame.body)target.y=(target.y+floor.position.y)*.5+.17;
    // Keep extra room around the ponytail, including its rear silhouette.
    if(!frame.body && npc?.hair==='npc-layered' && !frame.original)target.y-=.13;
    let closeDistance=frame.id==='kibo'?2.95:
      npc?.hair==='npc-layered'&&!frame.original?3.25:2.50;
    if (!frame.body && frame.id==='lumi' && hair) {
      // Original and prototype have identical bounds. Use the full ponytail,
      // including its ends, to set a common turntable radius and center.
      const box=new T.Box3().setFromObject(hair.rootGroup);
      const sphere=box.getBoundingSphere(new T.Sphere());
      target.copy(sphere.center);
      closeDistance=sphere.radius / Math.sin(T.MathUtils.degToRad(camera.fov/2)) * 1.04;
    }
    const distance=frame.body?(aspect<.8?7.8:7.1):closeDistance;
    const yaw=T.MathUtils.degToRad(frame.angle??0);
    camera.position.copy(target).add(new T.Vector3(Math.sin(yaw)*distance,frame.body?.26:.06,Math.cos(yaw)*distance));
    camera.lookAt(target);
    renderer.setSize(width,height,false);
    renderer.render(scene,camera);
    return renderer.domElement.toDataURL('image/png');
  } finally {
    if(npc&&hair){
      hair.rootGroup.add(hair.modelNode);
    }else if(hair){
      hair.rootGroup.removeFromParent();
    }
    scene.remove(rig.root);rig.dispose();kit.dispose();
  }
}

async function evidence(ids?: string[]) {
  const selected=(id:string)=>!ids?.length||ids.includes(id);
  const output:Record<string,string>={};
  for(const [id,plan] of Object.entries(AUDIT_ASSETS)){
    if(!selected(id))continue;
    const c=document.createElement('canvas');
    c.width=plan.columns*320;c.height=64+Math.ceil(plan.frames.length/plan.columns)*352;
    const g=c.getContext('2d')!;
    g.fillStyle='#131216';g.fillRect(0,0,c.width,c.height);
    g.fillStyle='#e5b454';g.font='bold 24px system-ui';g.fillText(plan.title,14,38);
    for(const [i,frame] of plan.frames.entries()){
      const src=await render(frame,320,320);
      const bitmap=await createImageBitmap(await (await fetch(src)).blob());
      const x=i%plan.columns*320,y=64+Math.floor(i/plan.columns)*352;
      g.drawImage(bitmap,x,y);bitmap.close();
      g.fillStyle='#f5eee3';g.font='16px system-ui';g.fillText(frame.label??frame.id,x+9,y+342);
    }
    output[id]=c.toDataURL();
  }
  for(const f of faces){
    if(!selected(f.id))continue;
    const c=document.createElement('canvas');c.width=c.height=1024;
    paintFace(c.getContext('2d')!,f.id,getExpressionPreset('netral').target);
    output[f.id]=c.toDataURL();
  }
  if(selected('full-hd'))output['full-hd']=await render({id:'adult-female',body:true,angle:24,light:'exterior'},1080,1920);
  return output;
}
Object.assign(window,{renderPrototype:render,prototypeEvidence:evidence});
const controls=document.querySelector('form')!;
const status=document.querySelector('#status')!;
const viewport=document.querySelector('#viewport')!;
const options=(name:string,values:readonly (readonly [string,string])[])=>{
  const select=controls.elements.namedItem(name) as HTMLSelectElement;
  for(const [value,text] of values)select.add(new Option(text,value));
};
options('character',[...faces.map(f=>[f.id,f.name] as const),['kibo','Kibo'],['lumi','Lumi']]);
options('skin',skins.map(([label,color])=>[color,label]));
options('angle',[['0','Depan'],['45','45°'],['90','Samping kanan'],['180','Belakang'],['270','Samping kiri']]);
options('expression',(['netral','senyum','tertawa','marah','sedih','terkejut','berbicara','berkedip'] as const).map(k=>[k,getExpressionPreset(k).label]));
let revision=0;
async function refresh(){
  const seq=++revision;
  const data=new FormData(controls);
  const value=(key:string)=>String(data.get(key));
  status.textContent='Memuat…';
  try{
    const src=await render({id:value('character'),skin:value('skin'),angle:Number(value('angle')),
      expression:value('expression') as ExpressionKey,original:value('hair')==='original',
      body:value('framing')==='body',light:value('light') as Frame['light'],
      ...(value('expression')==='berbicara'?{lips:.7}:{})},640,640);
    if(seq===revision){
      const image=new Image(640,640);
      image.style.cssText='display:block;margin:auto;max-width:100%;height:auto;border-radius:8px';
      image.alt='Hasil render prototipe';image.src=src;viewport.replaceChildren(image);
      status.textContent='Render siap';
    }
  }catch(error){if(seq===revision)status.textContent=String(error);}
}
controls.addEventListener('change',()=>void refresh());
if(!new URLSearchParams(location.search).has('capture'))void refresh();

import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {createProductionVisualRig,createSharedContactShadowResources} from './src/studio/productionStageEngine'
import {resolveEffectiveVisualState,resolveActualPreviewCapabilities,DEFAULT_PREVIEW_QUALITY} from './src/studio/visualPresetEngine'
import {buildLocationGroup,buildParametricPropGroup} from './src/studio/worldBuilder'
import {WORLD_PROP_REGISTRY} from './src/studio/worldEngine'
import {cmToRig as cm} from './src/studio/motionEngine'
window.renderTest=async(kind,width)=>{
 const scene=new T.Scene(), cam=new T.PerspectiveCamera(43,9/16,.05,200)
 cam.position.set(cm(32),cm(135),cm(328));cam.lookAt(0,cm(96),0)
 const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
 r.setSize(width,width*16/9);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
 const gpu={maxTextureSize:4096,devicePixelRatio:1,maxAnisotropy:8,contextAntialias:true,isSoftwareGl:false}
 const stage=createProductionVisualRig(scene,r,gpu)
 const loc={kind,locationId:kind,originCm:{x:-300,y:0,z:-240},sizeCm:{x:600,y:300,z:660},floorLevelCm:0,wallThicknessCm:12,openings:[],defaultLightingProfileId:kind==='interior'?'interior_siang':'siang_outdoor'}
 const v=resolveEffectiveVisualState({location:loc,timeSec:0})
 stage.applyVisual(loc,v,resolveActualPreviewCapabilities(DEFAULT_PREVIEW_QUALITY,v.shadows,gpu))
 scene.add(buildLocationGroup(loc))
 const props=kind==='interior'?[['desk',-68,-108],['chair',55,-82],['book',-64,-105,75],['cup',-36,-108,75]]:[['tree',-100,-130],['tree',138,-210],['fence',28,-190],['lamp',73,-100]]
 for(const [category,x,z,y=0] of props){
 const def=WORLD_PROP_REGISTRY.find(d=>d.category===category)
 const o=buildParametricPropGroup({...def,def,state:{}})
 o.position.set(cm(x),cm(y),cm(z));scene.add(o)}
 const id=kind==='interior'?'char-1797480322252-b4imh':'builtin-lumi-standar-utama'
 const model=(await new GLTFLoader().loadAsync('/assets/catalog/character/'+id+'/assets/model/character-rig.glb')).scene
 model.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
 model.position.y=-new T.Box3().setFromObject(model,true).min.y;scene.add(model)
 const c=createSharedContactShadowResources(),s=new T.Mesh(c.geometry,c.material)
 s.rotation.x=-Math.PI/2;s.position.y=.006;s.material.opacity=v.contactShadowOpacity;scene.add(s)
 r.render(scene,cam)
 return r.domElement.toDataURL()
}

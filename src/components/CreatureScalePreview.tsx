import {useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {CREATURE_BY_ID,type CreatureLook} from '../studio/creatureCatalog';
import {createCreatureRig} from '../studio/creatureRig';
import {measureCreaturePose,resolveCreatureSize} from '../studio/creatureScale';

export function CreatureScalePreview({look,actorId}:{look:CreatureLook;actorId:string}){
  const host=useRef<HTMLDivElement>(null);
  const draw=useRef<(look:CreatureLook,actorId:string)=>void>(null);
  const [unavailable,setUnavailable]=useState(false);
  useEffect(()=>{
    const node=host.current;
    const spec=CREATURE_BY_ID.get(look.assetId);
    if(!node||!spec)return;
    let renderer:THREE.WebGLRenderer;
    try{renderer=new THREE.WebGLRenderer({antialias:true});}
    catch {setUnavailable(true);return;}
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));
    renderer.setClearColor('#1b202a');
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    node.append(renderer.domElement);
    const scene=new THREE.Scene();
    const camera=new THREE.PerspectiveCamera(44,1.8,.1,90000);
    const key=new THREE.DirectionalLight('#fff0d6',2.15);
    key.position.set(100,180,90);
    scene.add(key,new THREE.HemisphereLight('#d9e6ff','#727484',1.9));
    const rig=createCreatureRig(spec,look.color);
    scene.add(rig.root);
    const referenceMaterial=new THREE.LineBasicMaterial({color:'#d8b579'});
    const ruler=new THREE.LineSegments(new THREE.BufferGeometry(),referenceMaterial);
    scene.add(ruler);
    let currentLook=look,currentActor=actorId;
    const show=()=>{
      const {scaleXYZ:scale,dimensions:size}=resolveCreatureSize(currentLook,currentActor);
      const ratio=Math.max(185,size.y,Math.max(size.x,size.z)*.68);
      const pose=measureCreaturePose(spec.id,scale,0,0,'idle','alert');
      rig.root.scale.set(scale.x,scale.y,scale.z);
      rig.root.position.y=pose.offsetY;
      rig.animate(0,'idle','alert');
      const side=-size.x*.60-10;
      ruler.geometry.setFromPoints([
        new THREE.Vector3(side,0,0),new THREE.Vector3(side,170,0),
        new THREE.Vector3(side-8,0,0),new THREE.Vector3(side+8,0,0),
        new THREE.Vector3(side-8,170,0),new THREE.Vector3(side+8,170,0),
      ]);
      renderer.setSize(Math.max(node.clientWidth,160),160);
      camera.aspect=Math.max(node.clientWidth,160)/160;
      camera.updateProjectionMatrix();
      camera.position.set(ratio*.52,ratio*.75,ratio*1.76);
      camera.lookAt(Math.min(-8,side*.13),Math.max(88,size.y*.5),0);
      renderer.render(scene,camera);
    };
    draw.current=(next,id)=>{currentLook=next;currentActor=id;show();};
    const observer=new ResizeObserver(show);
    observer.observe(node);
    show();
    return ()=>{
      draw.current=null;
      observer.disconnect();
      rig.dispose();
      ruler.geometry.dispose();
      referenceMaterial.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  },[look.assetId,look.color]);
  useEffect(()=>{draw.current?.(look,actorId);},[look,actorId]);
  return <figure className="w-full mt-2">
    <div ref={host} className="w-full overflow-hidden rounded" aria-label="Pratinjau 3D ukuran makhluk"/>
    <figcaption className="text-xs text-[#a6a39b]">{unavailable?'Pratinjau ukuran WebGL tidak tersedia.':'Garis pembanding · 170 cm'}</figcaption>
  </figure>;
}

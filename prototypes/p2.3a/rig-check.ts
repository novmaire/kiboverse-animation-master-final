import * as T from 'three';
import { createStudioKit } from '../../src/studio/engine';
import { createLumiRig } from '../../src/studio/lumi';
import { CHARACTER_TYPE_OPTIONS, CHARACTER_TYPE_SPECS } from '../../src/studio/bodyProfile';
import { getExpressionPreset } from '../../src/studio/faceEngine';
import { paintFace } from './face';
import { DEFAULT_ACCESSORY_CONFIG } from '../../src/studio/accessoriesEngine';
import { head, faces, skins } from './presets';

function requireCheck(result:unknown,message:string) {
  if (!result) throw new Error(message);
}

function checkRig() {
  const results={skins:0,bodyTypes:0,lips:0,blink:0};
  for(const face of faces){
    const kit=createStudioKit();
    const rig=createLumiRig(kit,(ctx,anim,skin)=>paintFace(ctx,face.id,anim,skin));
    rig.setAppearance?.(head,DEFAULT_ACCESSORY_CONFIG);
    const mesh=rig.head.getObjectByName('HeadMesh') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial[]>;
    const bodySkin=mesh.material[0];
    const tex=mesh.material[4].map?.image as HTMLCanvasElement;
    const strip=document.createElement('canvas');
    strip.width=2048;strip.height=1024;
    const ctx=strip.getContext('2d',{willReadFrequently:true})!;
    const bodyParts=['arms','hands','legs','feet'] as const;

    for(const {id} of CHARACTER_TYPE_OPTIONS){
      const spec=CHARACTER_TYPE_SPECS[id];
      rig.setBodyProfile?.(spec.defaultBodyProfile);
      rig.setBodyScale?.(spec.defaultBodyScale);
      rig.pose({hy:.25,aLz:.16,aRz:-.16});
      rig.root.updateMatrixWorld(true);
      for(const part of bodyParts)for(const node of rig[part]){
        requireCheck(node.matrixWorld.elements.every(Number.isFinite),`${face.id} ${id} ${part}`);
      }
      results.bodyTypes++;
    }
    for(const [,color] of skins){
      rig.setSkinColor?.(color);
      ctx.drawImage(tex,0,0);
      const bg=Array.from(ctx.getImageData(4,4,1,1).data);
      requireCheck('#'+bodySkin.color.getHexString()===color.toLowerCase(), 'Material kulit berbeda');
      requireCheck('#'+bg.slice(0,3).map(x=>x.toString(16).padStart(2,'0')).join('')===color.toLowerCase(),
        'Warna dasar wajah berbeda');
      for(const part of ['arms','hands'] as const)for(const node of rig[part]){
        let skinMaterial=false;
        node.traverse(child=>{
          const m=child as T.Mesh;
          if(m.isMesh && (m.material===bodySkin || (Array.isArray(m.material)&&m.material.includes(bodySkin))))skinMaterial=true;
        });
        requireCheck(skinMaterial,'Bagian tubuh tidak memakai material kulit bersama');
      }
      results.skins++;
    }
    rig.setExpressionPreset?.('netral', true);
    rig.setLipSyncState?.({active:true,mouthOpen:0,mouthO:0,mouthSmile:.35});
    ctx.drawImage(tex,0,0);
    rig.setLipSyncState?.({active:true,mouthOpen:.88,mouthO:.5,mouthSmile:.35});
    ctx.drawImage(tex,1024,0);
    const closed=ctx.getImageData(0,0,1024,1024).data;
    const open=ctx.getImageData(1024,0,1024,1024).data;
    requireCheck(closed.subarray(0,610*1024*4).every((x,i)=>x===open[i]),'Lip-sync mengubah area mata');
    requireCheck(closed.some((x,i)=>x!==open[i]),'Bentuk mulut tidak bergerak');
    results.lips++;
    const neutral=getExpressionPreset('netral').target;
    paintFace(ctx,face.id,neutral);
    const eyes=ctx.getImageData(280,430,460,135).data;
    paintFace(ctx,face.id,{...neutral,lidOpen:0});
    const shut=ctx.getImageData(280,430,460,135).data;
    requireCheck(eyes.some((value,i)=>value!==shut[i]),'Kelopak tidak berubah');
    results.blink++;
    rig.dispose();
    kit.dispose();
  }
  return results;
}
Object.assign(window,{checkPrototypeRig:checkRig});

import {applyCreatureJointPose,resetCreatureLegPose} from './creatureScale';
import * as THREE from 'three';
import {CREATURE_BY_ID} from './creatureCatalog';
import {createCreatureRig,type CreatureRig} from './creatureRig';
import {FANTASY_CUE_BY_ID,type CreatureStageActor,type FantasyFrame} from './fantasyCatalog';
import {cmToRig} from './motionEngine';
import type {EvaluatedWorldState} from './worldEngine';
import type {EvaluatedVisualState} from './visualPresetEngine';

const tau=Math.PI*2;
const capacity=260;
const ringGeometry=new THREE.TorusGeometry(1,.035,8,48);
const random=(seed:number)=>{const n=Math.sin(seed*71.19+19.37)*10423.79;return n-Math.floor(n);};
const mod=(n:number,d=1)=>((n%d)+d)%d;
const lightningPulse=(age:number)=>Math.max(0,1-Math.abs(mod(age-.47,1.7)-.07)*11);

export function applyFantasyAtmosphere(visual:EvaluatedVisualState,frames:FantasyFrame[]|undefined):EvaluatedVisualState{
  const fog=frames?.find(f=>f.presetId==='fog');
  const flash=Math.max(0,...(frames??[]).filter(f=>f.presetId==='lightning'||f.presetId==='thunderstorm')
    .map(f=>lightningPulse(f.ageSec)*f.intensity));
  return fog||flash ? {...visual,
    ...(fog?{useFog:true,fogHex:fog.color,fogNearCm:Math.max(35,180/(fog.intensity+.15)),
      fogFarCm:Math.max(300,fog.sizeCm*1.6/(fog.intensity+.3))}:{}),
    exposure:Math.min(2.2,visual.exposure+flash*.45),
  }:visual;
}

class ParticleNode {
  readonly root=new THREE.Group();
  private readonly pointsGeom=new THREE.BufferGeometry();
  private readonly linesGeom=new THREE.BufferGeometry();
  private readonly pointsMat=new THREE.PointsMaterial({transparent:true,depthWrite:false,sizeAttenuation:true});
  private readonly linesMat=new THREE.LineBasicMaterial({transparent:true,depthWrite:false});
  private readonly ringMat=new THREE.MeshBasicMaterial({transparent:true,opacity:.8,depthWrite:false});
  private readonly points:THREE.Points;
  private readonly lines:THREE.LineSegments;
  private readonly rings:THREE.Mesh[];
  private readonly p=new Float32Array(capacity*3);
  private readonly l=new Float32Array((capacity+12)*6);

  constructor(sprite:THREE.Texture|null){
    this.pointsGeom.setAttribute('position',new THREE.BufferAttribute(this.p,3).setUsage(THREE.DynamicDrawUsage));
    this.linesGeom.setAttribute('position',new THREE.BufferAttribute(this.l,3).setUsage(THREE.DynamicDrawUsage));
    this.pointsMat.map=sprite;
    this.points=new THREE.Points(this.pointsGeom,this.pointsMat);
    this.lines=new THREE.LineSegments(this.linesGeom,this.linesMat);
    this.points.frustumCulled=this.lines.frustumCulled=false;
    this.rings=Array.from({length:3},()=>new THREE.Mesh(ringGeometry,this.ringMat));
    this.root.add(this.points,this.lines,...this.rings);
  }

  update(f:FantasyFrame){
    const id=f.presetId,t=f.ageSec,size=cmToRig(f.sizeCm),pace=f.speedCmSec/f.sizeCm;
    const weather=FANTASY_CUE_BY_ID.get(id)?.kind==='weather';
    const streaks=id==='rain'||id==='wind'||id==='thunderstorm';
    const flash=id==='lightning'||id==='thunderstorm';
    const isRing=['portal','teleport','energy-aura','light-flash'].includes(id);
    const pulse=flash?lightningPulse(t):0;
    const opacity=Math.min(.96,.63*f.intensity);
    const particles=Math.min(capacity,Math.round(f.density*Math.min(1,f.intensity+.2)));
    this.root.position.set(cmToRig(f.positionCm.x),cmToRig(f.positionCm.y),cmToRig(f.positionCm.z));
    this.root.scale.setScalar(size);
    this.pointsMat.color.set(f.color);
    this.linesMat.color.set(f.color);
    this.ringMat.color.set(f.color);
    this.pointsMat.opacity=opacity*(id==='smoke'||id==='fog'?.28:.9);
    this.linesMat.opacity=id==='lightning'?pulse*.94:Math.max(opacity,pulse*.95);
    // PointSize is in world-space because Three attenuates it with depth.
    const pointScale:Partial<Record<typeof id,number>>={fog:.64,smoke:.37,dust:.18,fire:.16,snowfall:.029,
      'water-splash':.054,'stylized-burst':.16};
    this.pointsMat.size=size*(pointScale[id]??.064);
    let pointCount=0,lineCount=0;
    const line=(x:number,y:number,z:number,a:number,b:number,c:number)=>{
      this.l.set([x,y,z,a,b,c],lineCount++*6);
    };
    for(let i=0;i<particles;i++){
      const a=random(i*7),b=random(i*7+1),c=random(i*7+2),angle=a*tau;
      const cycle=mod(b+t*pace*(.65+c*.8));
      const drift=t*pace, d=f.direction;
      if(streaks){
        const wind=id==='wind',vx=wind?(Math.abs(d.x)+.25)*.13:d.x*.064;
        const vy=wind?d.y*.028:(d.y||-1)*.12;
        const x=mod(a+drift*(wind?(d.x||1):d.x))-.5;
        const y=wind?mod(c+drift*d.y*.2)*.43:mod(c+drift*(d.y||-1))*.85-.35;
        const z=mod(b+drift*d.z)-.5;
        line(x,y,z,x+vx,y+vy,z+d.z*.095);
      }else if(id==='lightning'){
        continue;
      }else if(weather){
        const fog=id==='fog';
        this.p.set([mod(a+drift*d.x)-.5,mod(b+drift*d.y*(fog?.16:1))*(fog?.26:.88)-.31,
          mod(c+drift*d.z)-.5],pointCount++*3);
      }else{
        let x:number,y:number,z:number;
        if(isRing||id==='magic-particles'){
          const radius=id==='portal'?.4:id==='light-flash'?cycle*.48:.16+c*.37;
          x=Math.cos(angle+t*pace)*radius;
          y=Math.sin(angle+t*pace)*radius;
          z=(c-.5)*.22;
          if(id==='energy-aura'||id==='teleport'){
            y=cycle*.83-.25;z=Math.sin(angle+t*pace)*radius;
          }
        }else{
          const radial=id==='stylized-burst'?cycle*.75:id==='water-splash'?cycle*.63:.14+c*.25;
          x=Math.cos(angle)*radial*(id==='fire'?(1-cycle):1);
          z=Math.sin(angle)*radial;
          y=id==='water-splash'?1.8*cycle-1.96*cycle*cycle:id==='stylized-burst'?(c-.24)*cycle:
            id==='dust'?cycle*.25:cycle*.83;
        }
        this.p.set([x+d.x*cycle*.26,y+(d.y-1)*cycle*.13,z+d.z*cycle*.29],pointCount++*3);
      }
    }
    if(pulse>.015){
      let x=-.17,y=.73,z=-.28;
      for(let i=0;i<8;i++){
        const a=x+(random(i+Math.floor(t/1.7)*41)-.47)*.22;
        line(x,y,z,a,y-.15,z+.03);
        x=a;y-=.15;z+=.03;
      }
    }
    this.pointsGeom.setDrawRange(0,pointCount);
    this.linesGeom.setDrawRange(0,lineCount*2);
    this.pointsGeom.attributes.position.needsUpdate=true;
    this.linesGeom.attributes.position.needsUpdate=true;
    this.points.visible=pointCount>0;
    this.lines.visible=lineCount>0;
    this.ringMat.opacity=opacity*(.7+.25*Math.cos(t*4));
    this.rings.forEach((ring,i)=>{
      ring.visible=isRing&&(i===0||id!=='light-flash');
      ring.rotation.set(id==='portal'?0:Math.PI*.5,i*.1,id==='portal'?t*.35+i*.14:i*.18);
      ring.position.set(0,id==='portal'?0:i*.25-.18,id==='portal'?(i-1)*.07:0);
      ring.scale.setScalar((.34+i*.07)*(1+.12*Math.sin(t*3.5+i)));
    });
  }
  dispose(){
    this.root.removeFromParent();
    this.pointsGeom.dispose();this.linesGeom.dispose();
    this.pointsMat.dispose();this.linesMat.dispose();this.ringMat.dispose();
  }
}

function makeSprite():THREE.Texture|null{
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
  const ctx=canvas.getContext('2d');if(!ctx)return null;
  const fill=ctx.createRadialGradient(16,16,0,16,16,16);
  fill.addColorStop(0,'white');fill.addColorStop(.38,'rgba(255,255,255,.95)');fill.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=fill;ctx.fillRect(0,0,32,32);
  return new THREE.CanvasTexture(canvas);
}

export class FantasyStage {
  private readonly creatures=new Map<string,{signature:string;rig:CreatureRig}>();
  private readonly effects=new Map<string,ParticleNode>();
  private readonly shadows=new Map<string,THREE.Mesh>();
  private readonly shadowGeometry=new THREE.PlaneGeometry(1,1);
  private shadowMaterial?:THREE.MeshBasicMaterial;
  private sprite:THREE.Texture|null|undefined;
  constructor(private readonly root:THREE.Group){}
  update(actors:CreatureStageActor[],frames:FantasyFrame[],shadows:NonNullable<EvaluatedWorldState['cinematicShadows']>=[]){
    const actorIds=new Set(actors.map(actor=>actor.actorId));
    for(const [id,entry] of this.creatures) if(!actorIds.has(id)){entry.rig.dispose();this.creatures.delete(id);}
    for(const actor of actors){
      const spec=CREATURE_BY_ID.get(actor.look.assetId);if(!spec)continue;
      const signature=spec.id+'|'+(actor.look.color??'');
      let entry=this.creatures.get(actor.actorId);
      if(entry?.signature!==signature){
        entry?.rig.dispose();
        entry={signature,rig:createCreatureRig(spec,actor.look.color)};
        this.creatures.set(actor.actorId,entry);this.root.add(entry.rig.root);
      }
      const {x,y,z}=actor.positionCm;
      entry.rig.root.position.set(cmToRig(x),cmToRig(y+actor.verticalOffsetCm),cmToRig(z));
      const angle=THREE.MathUtils.degToRad;
      entry.rig.root.rotation.set(angle(actor.cinematicTiltDeg?.x??0),angle(actor.yawDeg),angle(actor.cinematicTiltDeg?.z??0));
      entry.rig.root.scale.set(cmToRig(actor.scaleXYZ.x),cmToRig(actor.scaleXYZ.y),cmToRig(actor.scaleXYZ.z));
      resetCreatureLegPose(entry.rig);
      entry.rig.animate(actor.timeSec,actor.motion,actor.expression,actor.targetYawRad);
      applyCreatureJointPose(entry.rig,actor.jointPose);
    }
    const shadowIds=new Set(shadows.map(shadow=>shadow.id));
    for(const [id,mesh] of this.shadows)if(!shadowIds.has(id)){mesh.removeFromParent();this.shadows.delete(id);}
    for(const shadow of shadows){
      let mesh=this.shadows.get(shadow.id);
      if(!mesh){
        if(!this.shadowMaterial){
          const canvas=document.createElement('canvas');canvas.width=64;canvas.height=128;
          const ctx=canvas.getContext('2d')!;
          ctx.fillStyle='#110B22';ctx.shadowColor='#10091A';ctx.shadowBlur=4;
          ctx.beginPath();ctx.ellipse(32,26,12,15,0,0,tau);ctx.fill();
          ctx.beginPath();ctx.moveTo(16,44);ctx.lineTo(48,44);ctx.lineTo(57,79);ctx.lineTo(47,83);
          ctx.lineTo(42,62);ctx.lineTo(45,117);ctx.lineTo(35,117);ctx.lineTo(31,90);ctx.lineTo(28,117);
          ctx.lineTo(18,117);ctx.lineTo(21,60);ctx.lineTo(14,82);ctx.lineTo(7,77);ctx.closePath();ctx.fill();
          this.shadowMaterial=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,
            opacity:.63,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
        }
        mesh=new THREE.Mesh(this.shadowGeometry,this.shadowMaterial);
        this.root.add(mesh);this.shadows.set(shadow.id,mesh);
      }
      const p=shadow.positionCm;
      mesh.position.set(cmToRig(p.x),cmToRig(p.y+1),cmToRig(p.z));
      mesh.rotation.set(-Math.PI/2,0,-THREE.MathUtils.degToRad(shadow.yawDeg));
      mesh.scale.set(cmToRig(shadow.widthCm*1.18),cmToRig(shadow.heightCm*.95),1);
    }
    const active=frames.slice(0,12);
    const effectIds=new Set(active.map(f=>f.id));
    for(const [id,node] of this.effects)if(!effectIds.has(id)){node.dispose();this.effects.delete(id);}
    for(const f of active){
      let node=this.effects.get(f.id);
      if(!node){
        this.sprite??=makeSprite();
        node=new ParticleNode(this.sprite);this.effects.set(f.id,node);this.root.add(node.root);
      }
      node.update(f);
    }
  }
  dispose(){
    this.update([],[]);
    this.sprite?.dispose();
    this.shadowGeometry.dispose();
    this.shadowMaterial?.map?.dispose();
    this.shadowMaterial?.dispose();
  }
}

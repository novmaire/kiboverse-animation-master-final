import * as THREE from 'three';
import type {CreatureDefinition,CreatureExpression,CreatureMotion} from './creatureCatalog';

type Primitive='round'|'box'|'cone'|'rock'|'tube';
const geometry:Record<Primitive,THREE.BufferGeometry>={
  round:new THREE.SphereGeometry(.5,16,12),box:new THREE.BoxGeometry(1,1,1),
  cone:new THREE.ConeGeometry(.5,1,12),rock:new THREE.DodecahedronGeometry(.51,0),
  tube:new THREE.CylinderGeometry(.5,.5,1,12),
};
type Limb={joint:THREE.Group;tip:THREE.Group;side:number;front:number};
export interface CreatureRig {
  root:THREE.Group;
  joints:Map<string,THREE.Group>;
  animate:(time:number,motion:CreatureMotion,expression:CreatureExpression)=>void;
  dispose:()=>void;
}
const radians=THREE.MathUtils.degToRad;
export function createCreatureRig(spec:CreatureDefinition,overrideColor?:string):CreatureRig{
  const root=new THREE.Group();root.name=spec.id;
  const joints=new Map<string,THREE.Group>();
  const materials=new Map<string,THREE.MeshStandardMaterial>();
  const [w,h,d]=spec.dimensionsCm;
  const [base,accent,highlight]=spec.colors;
  const primary=overrideColor??base;
  const black='#28323A',white='#F2EADD';
  const family=spec.family;
  const joint=(name:string,parent:THREE.Group,x=0,y=0,z=0)=>{
    const node=new THREE.Group();node.name=name;node.position.set(x,y,z);parent.add(node);joints.set(name,node);return node;
  };
  const torso=joint('torso',root);
  const head=joint('head',torso);
  const mouth=joint('jaw',head);
  const limbs:Limb[]=[],wings:THREE.Group[]=[],tails:THREE.Group[]=[],eyes:THREE.Group[]=[],stems:THREE.Group[]=[];
  const part=(parent:THREE.Group,kind:Primitive,color:string,x:number,y:number,z:number,
    sx:number,sy:number,sz:number,rx=0,ry=0,rz=0,emissive=false)=>{
    const key=color+(emissive?' glow':'');
    let material=materials.get(key);
    if(!material){
      material=new THREE.MeshStandardMaterial({color,roughness:kind==='rock'?.89:.61,metalness:.025,
        ...(emissive?{emissive:color,emissiveIntensity:.24}:{})});
      materials.set(key,material);
    }
    const model=new THREE.Mesh(geometry[kind],material);
    model.position.set(x,y,z);model.scale.set(sx,sy,sz);
    model.rotation.set(radians(rx),radians(ry),radians(rz));model.castShadow=true;model.receiveShadow=true;parent.add(model);
    return model;
  };
  const face=(width:number,height:number,depth:number,one=false,iris=accent)=>{
    for(const side of one?[0]:[-1,1]){
      const x=side*width*.24;
      const eye=joint(side<0?'eye_left':side>0?'eye_right':'eye_single',head,x,height*.08,depth*.44);
      const diameter=width*(one?.52:.25);
      eyes.push(eye);
      part(eye,'round',white,0,0,0,diameter,diameter*1.15,diameter*.39);
      part(eye,'round',iris,diameter*.045,0,diameter*.14,diameter*.62,diameter*.76,diameter*.26);
      part(eye,'round',black,diameter*.053,0,diameter*.226,diameter*.35,diameter*.52,diameter*.16);
      part(eye,'round',white,-diameter*.10,diameter*.20,diameter*.28,diameter*.15,diameter*.16,diameter*.08);
    }
    mouth.position.set(0,-height*.23,depth*.457);
    part(mouth,'round',black,0,0,0,width*.18,height*.065,depth*.078);
  };
  const leg=(parent:THREE.Group,name:string,side:number,front:number,x:number,y:number,z:number,len:number,width:number,color=primary,foot=accent)=>{
    const upper=joint(name,parent,x,y,z),lower=joint(name+'_end',upper,0,-len*.52,0);
    part(upper,'round',color,0,-len*.25,0,width,len*.60,width);
    part(lower,'round',color,0,-len*.23,0,width*.80,len*.55,width*.78);
    part(lower,'box',foot,0,-len*.43,width*.21,width*.98,len*.18,width*1.38);
    limbs.push({joint:upper,tip:lower,side,front});
  };
  const addTail=(x:number,y:number,z:number,length:number,width:number,col=primary,bend=0)=>{
    const base=joint('tail',torso,x,y,z);
    part(base,'round',col,0,0,-length*.24,width,width,length*.57,bend);
    const tip=joint('tail_tip',base,0,0,-length*.48);
    part(tip,'round',accent,0,0,-length*.18,width*.67,width*.67,length*.46,bend);tails.push(base,tip);
  };

  if(family==='quadruped'){
    const type=spec.anatomy;
    const equine=type==='horse',hoof=equine||type==='cow'||type==='goat';
    const squat=type==='frog'||type==='rabbit'||type==='dog-corgi';
    const y=h*(squat?.30:.43),bw=w*.83,bh=h*(squat?.40:.45),bd=d*.61;
    part(torso,'round',primary,0,y,0,bw,bh,bd);
    part(torso,'round',highlight,0,y-bh*.20,d*.05,bw*.75,bh*.71,bd*.83);
    const bigHead=type.startsWith('cat')||type==='frog'||type==='rabbit';
    const hw=w*(bigHead?.88:.69),hh=h*(equine?.29:bigHead?.39:.38),hd=d*(equine?.24:.25);
    head.position.set(0,h*(equine?.75:squat?.50:.69),d*.27);
    if(hoof)part(torso,'round',primary,0,h*.55,d*.26,w*.54,h*.54,d*.29,-23);
    part(head,'round',primary,0,0,0,hw,hh,hd);
    const snout=d*(equine?.143:bigHead?.058:.121);
    part(head,'round',highlight,0,-hh*.20,hd*.36,hw*.68,hh*.48,snout*1.62);
    part(head,'round',black,0,-hh*.12,hd*.39+snout*.51,hw*.22,hh*.15,snout*.57);
    face(hw,hh,hd,false,highlight);
    for(const side of [-1,1]){
      if(type==='rabbit'){
        part(head,'round',primary,side*hw*.27,hh*.83,0,hw*.31,h*.43,hd*.44,5,0,-side*11);
        part(head,'round',accent,side*hw*.28,hh*.85,hd*.15,hw*.15,h*.31,hd*.17,5,0,-side*11);
      }else if(type==='mouse'){
        part(head,'round',accent,side*hw*.49,hh*.28,-hd*.08,hw*.51,hh*.67,hd*.20,0,side*10,side*13);
      }else if(type==='frog'){
        part(head,'round',primary,side*hw*.41,hh*.30,hd*.05,hw*.38,hh*.51,hd*.49);
      }else{
        const droop=type==='dog-retriever'||type==='cow';
        part(head,droop?'round':'cone',droop?accent:primary,side*hw*.37,droop?hh*.17:hh*.48,-hd*.11,
          hw*.33,hh*(droop?.78:.56),hd*.39,0,0,side*(droop?21:-19));
        if(type==='goat'||type==='cow')part(head,'cone',white,side*hw*.35,hh*.67,-hd*.22,hw*.18,hh*.55,hd*.18,-16,0,-side*20);
      }
      for(const front of [-1,1])leg(torso,`leg_${side}_${front}`,side,front,side*bw*.32,y-bh*.07,front*d*.205,
        y*(type==='frog'?1.0:1.03),w*(type==='frog'?.30:.23),type==='cow'&&front===1&&side<0?accent:primary,hoof?black:accent);
    }
    if(type==='cow'||type==='cat-tabby'){
      for(let i=0;i<4;i++)part(torso,'round',accent,(i%2?1:-1)*bw*.39,y+bh*.10,d*(i*.12-.19),bw*.23,bh*.40,d*.123,0,0,sideAngle(i));
    }
    if(equine){
      part(head,'round',accent,0,hh*.27,-hd*.28,hw*.52,hh*.91,hd*.60);
      part(torso,'round',accent,0,h*.60,d*.194,w*.27,h*.47,d*.22,-18);
    }
    if(type==='dog-shiba'){
      const t=joint('tail',torso,0,h*.46,-d*.26);
      part(t,'round',primary,0,h*.125,-d*.05,w*.28,h*.32,d*.22,22);
      part(t,'round',highlight,0,h*.24,d*.015,w*.23,h*.17,d*.20,-49);tails.push(t);
    }else if(type==='rabbit'){
      part(torso,'round',highlight,0,h*.29,-d*.30,w*.36,h*.24,d*.22);
    }else if(type!=='frog')addTail(0,y+bh*.17,-d*.25,d*(type==='mouse'?.46:equine?.37:.36),w*(type==='mouse'?.10:equine?.30:.17),equine?accent:primary,equine?37:-16);
  }else if(family==='winged'||family==='swimmer'){
    const fish=family==='swimmer',butterfly=spec.anatomy==='butterfly';
    const y=h*(fish?.49:.52),bw=w*(butterfly?.13:fish?.69:.44),bh=h*(butterfly?.27:.58),bd=d*.60;
    part(torso,'round',primary,0,y,0,bw,bh,bd);
    if(!butterfly)part(torso,'round',highlight,0,y-bh*.13,d*.10,bw*.82,bh*.65,bd*.79);
    head.position.set(0,h*(fish?.52:.68),d*.255);
    const sw=w*(fish?.59:butterfly?.14:.31),sh=h*(fish?.37:butterfly?.28:.41),sd=d*(fish?.23:.29);
    part(head,'round',primary,0,0,0,sw,sh,sd);face(sw,sh,sd,false,accent);
    if(!fish&&!butterfly){
      const beak=d*(spec.anatomy==='kingfisher'?.34:spec.anatomy==='parrot'?.19:.16);
      part(head,'cone',highlight,0,-sh*.07,sd*.43+beak*.32,sw*.42,beak,sh*.36,90);
    }
    for(const side of [-1,1]){
      const wing=joint(`wing_${side}`,torso,side*bw*.45,y,d*.09);wings.push(wing);
      if(butterfly){
        part(wing,'round',primary,side*w*.24,0,d*.14,w*.45,h*.15,d*.95,0,side*23);
        part(wing,'round',highlight,side*w*.19,0,-d*.33,w*.34,h*.13,d*.66,0,-side*18);
        part(wing,'round',accent,side*w*.27,h*.04,d*.12,w*.18,h*.12,d*.35,0,side*21);
        part(head,'tube',black,side*sw*.28,sh*.88,sd*.12,.45,sh,.45,0,0,-side*22);
      }else if(fish){
        part(wing,'round',highlight,side*w*.25,-h*.09,-d*.06,w*.50,h*.13,d*.31,0,side*22,-side*16);
        if(spec.anatomy==='angelfish')part(torso,'cone',accent,0,y+side*h*.28,-d*.12,w*.13,h*.40,d*.32,side<0?174:13);
        else part(torso,'round',accent,side*bw*.33,y+h*.12,d*.11,bw*.29,h*.24,d*.22);
      }else{
        part(wing,'round',primary,side*w*.228,0,-d*.13,w*.47,h*.17,d*.62,0,side*25);
        for(let i=0;i<3;i++)part(wing,'round',accent,side*w*(.20+i*.077),0,-d*(.24+i*.053),w*.13,h*.11,d*.52,0,side*(23-i*6));
        leg(torso,`perch_${side}`,side,1,side*bw*.21,h*.34,d*.05,h*.31,w*.05,highlight,accent);
      }
    }
    if(!butterfly){
      const tail=joint('tail',torso,0,y,-d*.26);tails.push(tail);
      part(tail,'round',accent,0,0,-d*.14,w*(fish?.81:.24),h*(fish?.37:.13),d*.37,fish?0:-15);
      if(fish)part(tail,'round',highlight,0,h*.13,-d*.22,w*.12,h*.40,d*.26,26);
    }
  }else if(family==='biped'){
    const bird=spec.anatomy==='chicken'||spec.anatomy==='duck';
    const stone=spec.anatomy==='golem',alien=spec.anatomy==='alien';
    const bw=w*(bird?.83:.68),bh=h*(bird?.47:.39),y=h*(bird?.44:.55),bd=d*.57;
    part(torso,stone?'rock':'round',primary,0,y,0,bw,bh,bd);
    part(torso,stone?'rock':'round',accent,0,y+.04*h,bd*.25,bw*.56,bh*.56,bd*.58);
    head.position.set(0,h*.78,d*.21);
    const hw=w*(bird?.51:alien?.79:.64),hh=h*.248,hd=d*.49;
    part(head,stone?'rock':'round',primary,0,0,0,hw,hh,hd);
    face(hw,hh,hd,spec.anatomy==='cyclops',highlight);
    if(bird){
      part(head,spec.anatomy==='duck'?'round':'cone',highlight,0,-hh*.21,hd*.61,hw*.67,hh*.27,d*.34,90);
      if(spec.anatomy==='chicken')for(const p of [-1,0,1])part(head,'round',accent,0,hh*.53,hd*.14*p,hw*.22,hh*(p===0?.56:.40),hd*.23);
      addTail(0,h*.48,-d*.24,d*.30,w*.28,accent,-38);
    }else if(alien){
      for(const s of [-1,1]){
        part(head,'tube',accent,s*hw*.29,hh*.65,0,hw*.064,hh*.58,hw*.064,0,0,-s*24);
        part(head,'round',highlight,s*hw*.42,hh*.96,0,hw*.136,hw*.136,hw*.136,0,0,0,true);
      }
    }else if(stone){
      for(const side of [-1,1])part(torso,'rock',accent,side*bw*.44,h*.70,0,w*.32,h*.24,d*.66,15,side*16,0);
      part(torso,'rock',highlight,0,y,bd*.56,w*.21,w*.24,w*.17,0,0,0,true);
    }
    for(const side of [-1,1]){
      leg(torso,`leg_${side}`,side,1,side*bw*.26,h*.34,0,h*.36,w*(bird?.13:.22),bird?highlight:primary,accent);
      if(bird){
        const wing=joint(`wing_${side}`,torso,side*bw*.40,y,0);wings.push(wing);
        part(wing,'round',accent,side*bw*.10,-bh*.03,-bd*.11,bw*.29,bh*.73,bd*.74,-14);
      }else{
        const l=joint(`arm_${side}`,torso,side*bw*.52,h*.65,0),tip=joint(`hand_${side}`,l,side*w*.06,-h*.17,0);
        part(l,stone?'rock':'round',primary,side*w*.07,-h*.084,0,w*.28,h*.25,d*.37,0,0,side*10);
        part(tip,stone?'rock':'round',accent,0,-h*.075,0,w*.25,h*.20,d*.34);
        limbs.push({joint:l,tip,side,front:-1});
      }
    }
  }else if(family==='arachnid'){
    part(torso,'round',primary,0,h*.49,-d*.20,w*.40,h*.62,d*.52);
    part(torso,'round',accent,0,h*.44,d*.16,w*.32,h*.48,d*.35);
    head.position.set(0,h*.45,d*.325);part(head,'round',primary,0,0,0,w*.28,h*.41,d*.27);
    face(w*.28,h*.4,d*.27,false,highlight);
    for(const s of [-1,1])for(let i=0;i<4;i++){
      const upper=joint(`leg_${s}_${i}`,torso,s*w*.14,h*.47,d*(.25-i*.125)),tip=joint(`leg_tip_${s}_${i}`,upper,s*w*.20,h*.20,0);
      upper.rotation.y=s*(i-1.5)*.26;
      part(upper,'round',accent,s*w*.10,h*.10,0,w*.23,h*.14,d*.071,0,0,s*24);
      part(tip,'round',primary,s*w*.10,-h*.28,0,w*.10,h*.63,d*.062,0,0,s*22);
      limbs.push({joint:upper,tip,side:s,front:i%2?1:-1});
    }
  }else if(family==='plant'){
    part(torso,'round',accent,0,h*.10,0,w*.55,h*.20,d*.66);
    part(torso,'tube',primary,0,h*.46,0,w*.14,h*.76,w*.14);
    head.position.set(0,h*.77,d*.05);
    part(head,'round',accent,0,0,0,w*.60,h*.36,d*.56);
    face(w*.60,h*.34,d*.56,false,highlight);
    for(let i=0;i<7;i++){
      const a=i*Math.PI*2/7,s=Math.sin(a),c=Math.cos(a);
      const leaf=joint(`petal_${i}`,head,s*w*.21,c*h*.14,-d*.04);stems.push(leaf);
      part(leaf,'round',highlight,s*w*.16,c*h*.087,0,w*.37,h*.16,d*.22,0,0,-a*180/Math.PI);
    }
    for(const side of [-1,1])part(torso,'round',primary,side*w*.29,h*.33,0,w*.57,h*.13,d*.28,0,0,side*33);
  }else if(spec.anatomy==='mimic'){
    part(torso,'box',primary,0,h*.29,0,w*.93,h*.52,d*.91);
    for(const side of [-1,1])part(torso,'box',accent,side*w*.33,h*.31,d*.454,w*.12,h*.55,d*.046);
    part(torso,'box',black,0,h*.51,d*.10,w*.81,h*.12,d*.80);
    head.position.set(0,h*.50,-d*.40);
    part(head,'round',primary,0,h*.12,d*.42,w*.98,h*.35,d*.90);
    for(const side of [-1,1])part(head,'box',accent,side*w*.32,h*.11,d*.41,w*.089,h*.29,d*.89);
    for(let i=0;i<7;i++)part(torso,'cone',white,w*(i*.107-.319),h*.54,d*.426,w*.082,h*.13,d*.11);
    const latch=joint('eye_lock',head,0,h*.12,d*.87);
    eyes.push(latch);part(latch,'box',accent,0,0,0,w*.21,h*.17,d*.09);
    part(latch,'round',highlight,0,0,d*.05,w*.13,h*.12,d*.064);part(latch,'round',black,0,0,d*.078,w*.051,h*.076,d*.030);
  }else{
    const eye=spec.anatomy==='floating-eye',slime=spec.anatomy==='slime',shadow=spec.anatomy==='shadow-being';
    const bw=w*(eye?.89:slime?.98:.83),bh=h*(eye?.91:slime?.88:.62),bd=d*.86;
    head.position.set(0,h*(eye?.49:slime?.47:.69),0);
    part(head,'round',primary,0,0,0,bw,bh,bd,0,0,0,shadow);
    face(bw,bh,bd,eye,highlight);
    if(!eye&&!slime){
      for(let i=0;i<5;i++){
        const x=w*(i*.167-.33);
        const fold=joint(`fold_${i}`,torso,x,h*.28,0);stems.push(fold);
        part(fold,'round',i%2?accent:primary,0,0,0,w*.29,h*(.46+i%2*.075),d*.57,0,0,i*7-14);
      }
      if(shadow)for(const side of [-1,1])part(head,'cone',primary,side*w*.34,h*.25,-d*.12,w*.25,h*.35,d*.26,0,0,-side*19);
    }else if(slime){
      part(head,'round',accent,0,-bh*.24,0,bw*.83,bh*.54,bd*.89);
      for(const side of [-1,1])part(head,'round',highlight,side*bw*.37,-bh*.08,bd*.345,bw*.17,bh*.095,bd*.12);
    }else{
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        const nerve=joint(`nerve_${i}`,torso,Math.sin(a)*w*.32,h*.48+Math.cos(a)*h*.33,-d*.38);
        part(nerve,'round',accent,0,0,-d*.09,w*.10,h*.092,d*.33,12,i*9,i*12);
        stems.push(nerve);
      }
    }
  }

  const animate=(time:number,motion:CreatureMotion,expression:CreatureExpression)=>{
    const t=Math.max(0,time),phase=t*Math.PI*2;
    const running=motion==='run',walking=motion==='walk'||running||motion==='prowl';
    const flying=motion==='fly',swimming=motion==='swim',hover=motion==='hover';
    const hop=motion==='hop'?Math.max(0,Math.sin(phase*1.32)):0;
    const breath=Math.sin(phase*.76);
    torso.position.y=hop*h*.22+(walking?Math.abs(Math.sin(phase*(running?2.1:1.2)))*h*.033:
      flying||hover?h*.14+Math.sin(phase*.94)*h*.055:swimming?Math.sin(phase*.71)*h*.048:breath*h*.009);
    torso.rotation.y=swimming?Math.sin(phase*1.78)*.17:flying?Math.sin(phase*.54)*.10:0;
    torso.scale.set(1-hop*.10,1+hop*.17,1-hop*.06);
    head.rotation.y=Math.sin(phase*.38)*(expression==='alert'?.13:.08);
    head.rotation.x=expression==='sleepy'?.20:expression==='alert'?-.10:breath*.027;
    head.scale.setScalar(1);
    mouth.scale.y=expression==='happy'?1.8:expression==='alert'?1.46:1;
    const blink=Math.max(0,1-Math.abs(t%3.25-3.1)*21);
    for(const eye of eyes)eye.scale.y=expression==='sleepy'?.33:Math.max(.12,1-blink*.92);
    if(spec.anatomy==='mimic')head.rotation.x=-(motion==='react'?.36+Math.abs(Math.sin(phase))* .56: .15+breath*.045);
    if(spec.anatomy==='slime'){
      head.scale.set(1-hop*.18,1+hop*.25,1-hop*.15);
      head.rotation.z=Math.sin(phase*1.32)*.12;
    }
    limbs.forEach(({joint:upper,tip,side,front},i)=>{
      const wave=walking?Math.sin(phase*(running?2.1:1.18)+(side===front?0:Math.PI)+(family==='arachnid'?i*.55:0)):0;
      upper.rotation.x=wave*(running?.89:.55)-hop*.52+(flying?.26:0);
      tip.rotation.x=Math.max(0,-wave)*.66+hop*.80;
      if(family==='arachnid')upper.rotation.z=wave*side*.18;
    });
    wings.forEach((wing,i)=>{
      const sign=i%2===0?-1:1;
      wing.rotation.z=sign*(flying?Math.sin(phase*(spec.anatomy==='butterfly'?5.8:3.1))*.92:Math.sin(phase*.85)*.08);
      wing.rotation.y=sign*(swimming?Math.sin(phase*2.05)*.38:0);
    });
    tails.forEach((tail,i)=>tail.rotation.y=Math.sin(phase*(swimming?1.93:1.32)+i*.65)*(swimming?.58:.25));
    stems.forEach((stem,i)=>{
      stem.rotation.z=Math.sin(phase*.92+i*.67)*(motion==='bloom'?.54:.18);
      stem.rotation.y=Math.sin(phase*.66+i)*.14;
    });
  };
  animate(0,'idle','neutral');
  return {root,joints,animate,dispose:()=>{root.removeFromParent();materials.forEach(m=>m.dispose());}};
}
const sideAngle=(i:number)=>i%2?22:-31;

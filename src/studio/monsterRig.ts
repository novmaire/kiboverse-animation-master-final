import * as T from 'three';
import type {CreatureDefinition, CreatureExpression} from './creatureCatalog';
import type {CreatureRig} from './creatureRig';

type P=[number,number,number];
type Shape='orb'|'facet'|'box'|'spike'|'limb';
const shapes:Record<Shape,T.BufferGeometry>={
  orb:new T.SphereGeometry(1,24,16),
  facet:new T.DodecahedronGeometry(1,0),
  box:new T.BoxGeometry(2,2,2),
  spike:new T.ConeGeometry(1,2,9),
  limb:new T.CylinderGeometry(.68,1,2,10),
};
const Y=new T.Vector3(0,1,0);
// Grayscale roughness shared by all mineral, hide and wood materials.
const noise=new Uint8Array(64*64*4);
for(let i=0;i<4096;i++){
  const value=80+(Math.imul(i+41,i*19391+170471)>>>23)%158;
  noise.set([value,value,value,255],i*4);
}
const roughness=new T.DataTexture(noise,64,64);
roughness.wrapS=roughness.wrapT=T.RepeatWrapping;
roughness.repeat.set(4,4);
roughness.needsUpdate=true;

export function createMonsterRig(spec:CreatureDefinition, tint?:string):CreatureRig {
  const root=new T.Group();
  root.name=spec.id;
  const joints=new Map<string,T.Group>();
  const materials:T.Material[]=[];
  const joint=(name:string,parent:T.Group,p:P=[0,0,0])=>{
    const g=new T.Group();g.name=name;g.position.set(...p);parent.add(g);joints.set(name,g);return g;
  };
  const torso=joint('torso',root);
  const [w,h,d]=spec.dimensionsCm;
  const skin=(color:string,options:T.MeshStandardMaterialParameters={})=>{
    const material=new T.MeshStandardMaterial({color,roughness:.74,roughnessMap:roughness,...options});
    materials.push(material);return material;
  };
  const glow=(color:string,force=1.4)=>skin(color,{emissive:color,emissiveIntensity:force,roughness:.27,roughnessMap:null});
  const dark=skin('#101019');
  const ivory=skin('#bcab83',{roughness:.48});
  const raw=skin('#41242d',{roughness:.42});
  const mesh=(g:T.Group,kind:Shape,mat:T.Material,p:P,s:P,rx=0,ry=0,rz=0)=>{
    const node=new T.Mesh(shapes[kind],mat);
    node.position.set(...p);node.scale.set(...s);node.rotation.set(rx,ry,rz);node.castShadow=!mat.transparent;
    node.receiveShadow=true;g.add(node);return node;
  };
  const span=(g:T.Group,kind:'limb'|'spike'|'orb',mat:T.Material,a:P,b:P,r:number,rz=r)=>{
    const start=new T.Vector3(...a),end=new T.Vector3(...b),delta=end.clone().sub(start);
    const node=mesh(g,kind,mat,start.lerp(end,.5).toArray(),[r,delta.length()/2,rz]);
    node.quaternion.setFromUnitVectors(Y,delta.normalize());return node;
  };
  const fang=(g:T.Group,a:P,b:P,r:number)=>span(g,'spike',ivory,a,b,r,r*.78);
  const head=joint('head',torso);
  const jaw=joint('jaw',head);
  const tendrils:T.Group[]=[];
  const arms:T.Group[]=[];
  const legs:{hip:T.Group;knee:T.Group;side:number;index:number}[]=[];
  const eyeParts:T.Object3D[]=[];
  let makePose:((phase:number,amount:number,expression:CreatureExpression)=>void)|undefined;
  const eyes=(g:T.Group,x:number,y:number,z:number,sx:number,sy:number,color:string,one=false)=>{
    const light=glow(color);
    for(const side of one?[0]:[-1,1]){
      const socket=mesh(g,'orb',dark,[side*x,y,z],[sx*1.35,sy*1.24,sx*.3],0,side*.14,side*.19);
      const core=mesh(g,'orb',light,[side*x,y,z+sx*.22],[sx,sy,sx*.21],0,side*.14,side*.19);
      eyeParts.push(core);socket.castShadow=false;
    }
  };
  const fingers=(g:T.Group,mat:T.Material,r:number,len:number)=>{
    for(let i=0;i<4;i++){
      const x=(i-1.5)*r*.42, width=r*(i===0?.23:.18);
      span(g,'limb',mat,[x,0,0],[x*1.2,-len*.56,len*.13],width);
      span(g,'spike',ivory,[x*1.2,-len*.56,len*.13],[x*1.36,-len*(.85+i*.05),len*.32],width*.55);
    }
  };
  const limb=(side:number,mat:T.Material,x:number,y:number,upper:number,lower:number,r:number,angular=false)=>{
    const shoulder=joint('arm_'+side,torso,[side*x,y,0]);
    const elbow=joint('elbow_'+side,shoulder,[side*r*.22,-upper,3]);
    const wrist=joint('hand_'+side,elbow,[0,-lower,2]);
    span(shoulder,'limb',mat,[0,0,0],[side*r*.22,-upper,3],r,r*.81);
    span(elbow,'limb',mat,[0,0,0],[0,-lower,2],r*.71);
    mesh(wrist,angular?'facet':'orb',mat,[0,0,0],[r*.83,r*.90,r*.86]);
    arms.push(shoulder);return wrist;
  };
  const humanoidLeg=(side:number,mat:T.Material,x:number,y:number,len:number,r:number,stone=false)=>{
    const hip=joint('leg_'+side,torso,[side*x,y,0]);
    const knee=joint('knee_'+side,hip,[0,-len*.52,0]);
    span(hip,'limb',mat,[0,0,0],[0,-len*.52,0],r,r*.88);
    span(knee,'limb',mat,[0,0,0],[0,-len*.46,0],r*.76);
    mesh(knee,stone?'facet':'box',mat,[0,-len*.47,r*.56],[r*.70,r*.43,r*1.24],0,side*.14);
    legs.push({hip,knee,side,index:0});
  };
  const vein=(g:T.Group,mat:T.Material,points:P[],r:number)=>{
    for(let i=1;i<points.length;i++)span(g,'limb',mat,points[i-1],points[i],r*(1-i/(points.length*1.7)));
  };
  const teeth=(g:T.Group,width:number,y:number,z:number,count:number,len:number,lower=false)=>{
    for(let i=0;i<count;i++){
      const x=((i/(count-1))-.5)*width, delta=len*(.57+(i*11%9)/12);
      const depth=z-Math.abs(x)*.28;
      fang(g,[x,y,depth],[x+(i%2?1:-1)*len*.12,y+delta*(lower?1:-1),depth+len*.16],len*.22);
    }
  };

  switch(spec.id){
    case 'slime': {
      const gel=skin(tint??'#183332',{roughness:.17,metalness:.13,opacity:.82,transparent:true});
      const wet=skin('#375745',{roughness:.20,metalness:.2});
      head.position.set(0,h*.47,0);
      mesh(head,'orb',gel,[0,-h*.08,-d*.14],[w*.46,h*.49,d*.45],.12,0,.16);
      mesh(head,'orb',wet,[-w*.23,-h*.25,d*.08],[w*.27,h*.32,d*.27],.32,0,-.34);
      mesh(head,'orb',gel,[w*.26,h*.10,-d*.13],[w*.24,h*.33,d*.28],0,0,-.44);
      mesh(head,'orb',dark,[0,-h*.11,d*.325],[w*.40,h*.20,d*.094],0,0,-.10);
      jaw.position.set(0,-h*.28,d*.408);
      mesh(jaw,'orb',wet,[0,-4,0],[w*.39,h*.14,d*.13]);
      teeth(head,w*.66,-h*.015,d*.474,10,h*.145);
      teeth(jaw,w*.63,3,d*.065,9,h*.14,true);
      eyes(head,w*.17,h*.17,d*.29,w*.083,h*.045,'#d8ee66');
      for(let i=0;i<7;i++){
        const a=i*2.4;const t=joint('gel_tendril_'+i,torso,[Math.sin(a)*w*.35,h*.17,Math.cos(a)*d*.34]);
        tendrils.push(t);
        vein(t,wet,[[0,0,0],[Math.sin(a)*20,9,Math.cos(a)*18],[Math.sin(a)*30,-3,Math.cos(a)*29]],8+i%3*2);
      }
      makePose=(phase,amount)=>{
        head.scale.set(1+.09*Math.cos(phase),1-.14*Math.cos(phase)+.07*amount,1+.10*Math.sin(phase));
        head.rotation.z=Math.sin(phase*.73)*.21;
      };
      break;
    }
    case 'shadow-being':
    case 'alien':
    case 'floating-ghost': {
      const shadow=spec.id==='shadow-being', ghost=spec.id==='floating-ghost';
      const body=skin(tint??(shadow?'#11101b':ghost?'#525461':'#58675e'),{roughness:shadow?.86:.61});
      const bone=skin(shadow?'#212031':ghost?'#a5a7a1':'#849186');
      const ribs=skin(shadow?'#242036':ghost?'#323540':'#414e48');
      head.position.set(0,h*.875,d*.035);
      span(torso,'limb',body,[0,h*.43,0],[0,h*.79,0],w*.20,d*.17);
      mesh(torso,'orb',body,[0,h*.684,-d*.03],[w*.30,h*.145,d*.22],.14);
      const skullW=w*(shadow?.15:ghost?.19:.23);
      mesh(head,shadow?'facet':'orb',ghost?bone:body,[0,0,0],[skullW,h*(shadow?.10:.13),d*.25],-.10,.1,.045);
      if(shadow){
        eyes(head,w*.057,3,d*.215,w*.048,3,'#eef4ff');
      }else if(ghost){
        for(const s of [-1,1])mesh(head,'orb',dark,[s*skullW*.49,h*.024,d*.235],[skullW*.41,h*.033,3],0,s*.16,s*.29);
        mesh(head,'orb',dark,[0,-h*.053,d*.215],[skullW*.37,h*.043,4],0,0,-.11);
        for(let i=0;i<4;i++)span(head,'spike',bone,[(i-1.5)*3,-h*.042,d*.238],[(i-1.5)*3,-h*.069,d*.244],1.3);
      }else{
        for(const side of [-1,1])mesh(head,'orb',dark,[side*skullW*.55,h*.008,d*.212],
          [skullW*.43,h*.034,5],-.1,side*.31,side*.50);
        mesh(head,'orb',ribs,[0,-h*.06,d*.21],[skullW*.35,2,3],0,0,.06);
      }
      for(const side of [-1,1]){
        const hand=limb(side,body,w*.285,h*.754,h*.22,h*.22,w*.077);
        fingers(hand,bone,w*.113,h*.15);
        mesh(torso,'facet',body,[side*w*.272,h*.746,0],[w*.12,h*.064,d*.145],0,0,side*.32);
        if(!ghost)humanoidLeg(side,body,w*.139,h*.45,h*.437,w*.080);
        for(let i=0;i<4;i++)span(torso,'limb',ribs,[side*w*.028,h*(.705-i*.037),d*.185],
          [side*w*(.19-i*.018),h*(.686-i*.040),d*.156],1.2+i*.17);
      }
      if(ghost){
        for(let i=0;i<7;i++){
          const edge=skin(i%2?'#65697c':'#434650',{transparent:true,opacity:.52+i%3*.10,side:T.DoubleSide,depthWrite:false,vertexColors:true});
          const x=(i-3)*w*.079;
          const shred=joint('torn_cloth_'+i,torso,[x,h*.61,Math.sin(i*2)*d*.13]);
          const fabric=new T.BufferGeometry();
          fabric.setAttribute('position',new T.Float32BufferAttribute([
            -w*.13,0,0, w*.12,0,0, w*.10,-h*.25,-d*.03, w*.052,-h*.48,-d*.17,
            0,-h*.37,-d*.12,-w*.075,-h*(.55-i%3*.044),-d*.23,-w*.125,-h*.27,d*.01,
          ],3));
          fabric.setIndex([0,1,2,0,2,6,6,2,4,2,3,4,6,4,5]);fabric.computeVertexNormals();
          fabric.setAttribute('color',new T.Float32BufferAttribute(
            [1,1,.63,.04,.28,.03,.71].flatMap(alpha=>[1,1,1,alpha]),4));
          const cloth=new T.Mesh(fabric,edge);shred.add(cloth);tendrils.push(shred);
        }
      }else if(shadow){
        const shade=skin('#30283c',{opacity:.29,transparent:true,depthWrite:false});
        for(let i=0;i<12;i++){
          const t=joint('shadow_wisp_'+i,torso,[Math.sin(i*2.4)*w*.37,h*(.13+(i%8)*.09),-d*.14-i%3*3]);
          mesh(t,'facet',shade,[0,0,0],[2+i%4,6+i%5,2]);tendrils.push(t);
        }
      }
      break;
    }
    case 'cyclops':
    case 'golem': {
      const stone=spec.id==='golem';
      const hide=skin(tint??(stone?'#3d4249':'#4d5540'),{flatShading:stone,roughness:.92});
      const mid=skin(stone?'#626470':'#626653',{flatShading:stone});
      const edge=skin(stone?'#272c35':'#34382d',{flatShading:stone});
      const kind=stone?'facet':'orb';
      const energy=glow(stone?'#ff8733':'#e18d46',stone?1.8:.7);
      mesh(torso,kind,hide,[0,h*.58,0],[w*.40,h*.24,d*.38],.12,.11);
      mesh(torso,kind,edge,[0,h*.43,0],[w*.29,h*.10,d*.31]);
      head.position.set(0,h*.83,d*.15);
      mesh(head,kind,mid,[0,0,0],[w*.245,h*.127,d*.29],0,.13,.03);
      jaw.position.set(0,-h*.069,d*.075);
      mesh(jaw,kind,edge,[0,-2,6],[w*.21,h*.047,d*.21]);
      if(stone){
        eyes(head,w*.084,2,d*.236,w*.065,3,'#ff914f');
        vein(head,energy,[[-14,7,d*.254],[-7,3,d*.266],[-3,9,d*.279],[4,13,d*.251]],.94);
      }else{
        mesh(head,'orb',dark,[0,3,d*.245],[w*.167,h*.053,9]);
        mesh(head,'orb',energy,[0,4,d*.297],[w*.107,h*.039,6]);
        eyeParts.push(mesh(head,'orb',dark,[1,3,d*.37],[w*.036,h*.034,2]));
        for(const side of [-1,1])span(head,'limb',edge,[0,9,d*.285],[side*w*.19,16,d*.248],6);
        mesh(head,'orb',dark,[0,-h*.075,d*.237],[w*.164,h*.029,d*.065]);
        teeth(head,w*.30,-h*.066,d*.274,7,9);
        teeth(jaw,w*.30,2,d*.235,6,8,true);
      }
      for(const side of [-1,1]){
        const hand=limb(side,hide,w*.37,h*.727,h*.163,h*.192,w*(stone?.19:.17),stone);
        humanoidLeg(side,hide,w*.19,h*.398,h*.382,w*.123,stone);
        mesh(torso,kind,mid,[side*w*.39,h*.748,0],[w*.23,h*.115,d*.30],.24,side*.21,side*.49);
        mesh(torso,kind,mid,[side*w*.163,h*.642,d*.245],[w*.226,h*.082,d*.17],.17,0,side*.12);
        if(stone){
          mesh(hand,'facet',mid,[side*5,-4,d*.105],[w*.15,h*.068,d*.152],.33,side*.24);
          vein(torso,energy,[[side*w*.34,h*.69,d*.301],[side*w*.23,h*.658,d*.377],
            [side*w*.27,h*.60,d*.358],[side*w*.115,h*.565,d*.381],[side*w*.048,h*.51,d*.356]],1.7);
          for(let i=0;i<3;i++)mesh(torso,'facet',edge,[side*w*(.34+i*.075),h*(.80+i*.012),-d*.13],
            [w*.10,h*.065,d*.123],i*.49,side*.97,side*.21);
        }
      }
      break;
    }
    case 'mimic': {
      const wood=skin(tint??'#4a3228');
      const slats=[skin('#604438'),skin('#392b24'),skin('#4e3929')];
      const iron=skin('#393e48',{metalness:.72,roughness:.47});
      const rivet=skin('#797a75',{metalness:.73});
      mesh(torso,'box',wood,[0,h*.237,0],[w*.49,h*.24,d*.47]);
      mesh(torso,'box',dark,[0,h*.481,0],[w*.453,3,d*.44]);
      head.position.set(0,h*.48,-d*.425);
      mesh(head,'box',wood,[0,h*.08,d*.425],[w*.492,h*.083,d*.477]);
      mesh(head,'box',wood,[0,h*.172,d*.425],[w*.466,h*.022,d*.434]);
      for(let i=0;i<5;i++){
        const y=h*(.072+i*.087);
        for(const side of [-1,1]){
          mesh(torso,'box',slats[i%3],[0,y,side*d*.472],[w*.485,h*.035,1.6]);
          mesh(torso,'box',slats[(i+1)%3],[side*w*.491,y,0],[1.6,h*.035,d*.443]);
        }
      }
      for(const side of [-1,1]){
        const x=side*w*.361;
        mesh(torso,'box',iron,[x,h*.236,d*.487],[6,h*.24,2.5]);
        mesh(torso,'box',iron,[x,h*.236,-d*.487],[6,h*.24,2.5]);
        mesh(head,'box',iron,[x,h*.081,d*.898],[6,h*.098,2.8]);
        mesh(head,'box',iron,[x,h*.184,d*.419],[6,3,d*.466]);
        for(let i=0;i<4;i++)mesh(torso,'orb',rivet,[x,h*(.08+i*.116),d*.515],[2.8,2.8,1.9]);
      }
      mesh(head,'box',iron,[0,h*.036,d*.925],[w*.092,h*.056,4]);
      mesh(head,'orb',dark,[0,h*.029,d*.976],[4,6,1.5]);
      const mouths=joint('mouth_contents',head,[0,0,d*.24]);
      mesh(mouths,'box',raw,[0,-4,d*.10],[w*.44,3,d*.30]);
      teeth(mouths,w*.79,-4,d*.606,12,13);
      teeth(mouths,w*.66,-4,d*.438,11,9);
      const lower=joint('lower_teeth',torso,[0,h*.46,0]);
      teeth(lower,w*.79,0,d*.41,11,13,true);
      teeth(lower,w*.64,0,d*.29,10,10,true);
      eyes(mouths,w*.18,-3,d*.69,6,3,'#e0a047');
      const tongue=joint('tongue',lower,[0,-1,d*.24]);
      vein(tongue,raw,[[0,0,0],[0,9,24],[9,9,43],[16,0,63]],11);
      makePose=(phase,amount,expression)=>{
        const reveal=expression==='neutral'?0:.38+amount*.62;
        head.rotation.x= -reveal*(.88+.25*Math.sin(phase));
        tongue.rotation.y=Math.sin(phase*1.16)*.30;
        tongue.visible=lower.visible=mouths.visible=reveal>.12;
      };
      break;
    }
    case 'giant-spider': {
      const hide=skin(tint??'#28262e',{roughness:.94});
      const armor=skin('#423648',{flatShading:true,roughness:.91});
      const red=glow('#bd231b',1.5);
      mesh(torso,'orb',hide,[0,h*.48,-d*.19],[w*.26,h*.39,d*.367],.17);
      mesh(torso,'facet',armor,[0,h*.49,d*.14],[w*.159,h*.233,d*.225],.22,.17);
      head.position.set(0,h*.46,d*.30);
      mesh(head,'facet',hide,[0,0,0],[w*.139,h*.17,d*.167]);
      for(let i=0;i<4;i++)for(const side of [-1,1]){
        const radius=i===0?6.5:3.1+i%2;
        eyeParts.push(mesh(head,'orb',red,[side*(i*5+6),9-i*3,d*(.131-i*.009)],[radius,radius*.77,3.3]));
      }
      for(const side of [-1,1]){
        const x=side*w*.066;
        span(head,'limb',armor,[x,0,d*.105],[x*1.1,-14,d*.188],8);
        fang(head,[x*1.1,-14,d*.188],[x*.64,-25,d*.218],6.3);
        for(let i=0;i<4;i++){
          const hip=joint('leg_'+side+'_'+i,torso,[side*w*.112,h*.48,d*(.23-i*.154)]);
          const bend: P=[side*w*(.225+(i%2)*.017),h*(.29+(i%2)*.075),(1.6-i)*13];
          const knee=joint('knee_'+side+'_'+i,hip,bend);
          const shin:P=[side*w*.15,-h*.61,(1.2-i)*11];
          span(hip,'limb',hide,[0,0,0],bend,12-i*.88);
          mesh(knee,'facet',armor,[0,0,0],[8,10,9],.12,0,i*.4);
          span(knee,'limb',hide,[0,0,0],shin,7.4);
          span(knee,'spike',armor,shin,[shin[0]+side*8,shin[1]-9,shin[2]+5],5.4);
          for(let bristle=0;bristle<3;bristle++){
            const u=.22+bristle*.22;
            const p:P=[bend[0]*u,bend[1]*u,bend[2]*u];
            span(hip,'spike',armor,p,[p[0]+side*6,p[1]+8,p[2]-4],1.8);
          }
          legs.push({hip,knee,side,index:i});
        }
      }
      for(let i=0;i<11;i++){
        const angle=i*2.4;
        mesh(torso,'facet',armor,[Math.sin(angle)*w*.185,h*(.61+i%3*.054),-d*.22+Math.cos(angle)*d*.236],
          [5+i%3,3.5,6],i*.25,angle);
      }
      break;
    }
    case 'living-plant': {
      const bark=skin(tint??'#464634');
      const leaf=skin('#515637',{metalness:.10});
      const inner=skin('#68414c',{roughness:.34});
      const stem:P[]=[[0,0,0],[-6,h*.36,-5],[9,h*.61,4],[0,h*.82,d*.08]];
      vein(torso,bark,stem,w*.126);
      head.position.set(0,h*.795,d*.14);
      mesh(head,'orb',leaf,[0,h*.072,0],[w*.34,h*.16,d*.37],-.18,0,.18);
      mesh(head,'orb',inner,[0,h*.025,d*.152],[w*.29,h*.080,d*.285],-.15);
      jaw.position.set(0,-h*.049,-d*.065);
      mesh(jaw,'orb',leaf,[0,-h*.06,d*.16],[w*.315,h*.108,d*.35],.2);
      mesh(jaw,'orb',inner,[0,-h*.013,d*.20],[w*.269,h*.062,d*.28],.11);
      teeth(head,w*.48,h*.025,d*.41,10,15);
      teeth(jaw,w*.47,0,d*.43,11,15,true);
      for(let i=0;i<7;i++){
        const a=i*2.39996, x=Math.sin(a)*w*.16,z=Math.cos(a)*d*.15;
        const vine=joint('vine_'+i,torso,[x,h*(.19+i%3*.12),z]);
        tendrils.push(vine);
        const dx=Math.sin(a)*w*.43,dz=Math.cos(a)*d*.49;
        vein(vine,bark,[[0,0,0],[dx*.61,-16,dz*.48],[dx,8,dz],[dx*1.13,35,dz*1.13]],7+i%3);
        vein(torso,leaf,[[x,9,z],[dx,4,dz],[dx*1.30,1,dz*1.23]],10);
        span(vine,'spike',ivory,[dx*.61,-16,dz*.48],[dx*.68,-1,dz*.56],4.6);
        span(head,'spike',bark,[x,h*.13,z],[x*1.7,h*.203,z*1.55],5);
      }
      makePose=(phase,amount)=>{jaw.rotation.x=.31+.31*amount+.19*Math.sin(phase*.74);};
      break;
    }
    case 'floating-eye': {
      const sclera=skin(tint??'#ac9b83',{roughness:.34});
      const nerve=skin('#492e47',{roughness:.43,metalness:.13});
      const iris=skin('#d29a4f',{emissive:'#873525',emissiveIntensity:.63,roughness:.27});
      head.position.set(0,h*.50,0);
      mesh(head,'orb',sclera,[0,0,0],[w*.47,h*.46,d*.45]);
      mesh(head,'orb',nerve,[0,0,d*.41],[w*.33,h*.315,d*.13]);
      mesh(head,'orb',iris,[0,0,d*.469],[w*.278,h*.266,d*.11]);
      eyeParts.push(mesh(head,'orb',dark,[0,0,d*.554],[w*.076,h*.208,d*.035],0,0,-.12));
      for(let i=0;i<14;i++){
        const a=i*2.39996, s=Math.sin(a),c=Math.cos(a);
        vein(head,nerve,[[s*w*.35,c*h*.36,d*.271],[s*w*.384+3,c*h*.388,d*.213],
          [s*w*.44,c*h*.43,d*.135],[s*w*.458+3,c*h*.445,d*.052]],.9+i%3*.15);
        span(head,'limb',nerve,[s*w*.165,c*h*.165,d*.568],[s*w*.25,c*h*.251,d*.52],.9);
      }
      for(let i=0;i<7;i++){
        const a=i*2.4,x=Math.sin(a)*w*.26,y=Math.cos(a)*h*.28;
        const t=joint('nerve_'+i,head,[x,y,-d*.28]);tendrils.push(t);
        vein(t,nerve,[[0,0,0],[x*.36,y*.27,-19],[x*.73,y*.48,-42],[x*.65,y*.56,-62-i%3*9]],7+i%3);
      }
      break;
    }
  }
  const animate:CreatureRig['animate']=(t,motion,expression,heading)=>{
    const phase=t*Math.PI*2;
    const moving=motion==='walk'||motion==='run'||motion==='prowl'||motion==='climb';
    const hovering=['hover','fly','swim','vanish','emerge'].includes(motion);
    const threat=expression==='threatening'||expression==='angry';
    const amount=motion==='disguise'?0:motion==='reach'?1:expression==='angry'?.86:threat?1:expression==='startled'?.84:expression==='alert'?.55:expression==='reactive'?.74:.20;
    const stride=motion==='run'?1.9:spec.id==='golem'?.66:spec.id==='giant-spider'?1.35:.94;
    const hop=motion==='hop'?Math.max(0,Math.sin(phase*.92)):0;
    torso.position.y=hovering?h*(.066+.028*Math.sin(phase*.63)):hop*h*.16;
    const apparition=motion==='vanish'?1-Math.min(1,t%3/2):motion==='emerge'?Math.min(1,t%3/2):1;
    torso.visible=apparition>.055;
    for(const material of materials) {
      const base=material.userData.originalOpacity??=material.opacity;
      material.opacity=base*apparition;
      const transparent=(material.userData.originalTransparency??=material.transparent)||apparition<1;
      if(material.transparent!==transparent){material.transparent=transparent;material.needsUpdate=true;}
    }
    torso.rotation.x=motion==='climb'?-.39:hovering?.08*Math.sin(phase*.64):threat?.12:0;
    head.rotation.y=heading??Math.sin(phase*(spec.id==='floating-eye'?.63:.29))*(.12+amount*.23);
    head.rotation.x=expression==='startled'?-.23:threat?.19:Math.sin(phase*.42)*.06;
    jaw.rotation.x=expression==='angry'?.13+Math.sin(phase*1.35)*.085:threat?.22+Math.sin(phase)*.13:amount*.09;
    for(const eye of eyeParts)eye.scale.y=eye.userData.baseY??=eye.scale.y;
    for(const eye of eyeParts)eye.scale.y*=threat?.69:expression==='startled'?1.22:expression==='sleepy'?.43:1;
    arms.forEach((arm,i)=>{
      const side=i===0?-1:1;
      arm.rotation.x=(motion==='reach'?-1.17:0)+(moving?Math.sin(phase*stride+i*Math.PI)*.39:Math.sin(phase*.61+i)*.10)+(expression==='angry'?-.34:threat?-.54:0);
      arm.rotation.z=side*(.09+(threat?.21:0));
    });
    for(const {hip,knee,side,index} of legs){
      const value=moving?Math.sin(phase*stride+(index%2+(side===1?1:0))*Math.PI+index*.17):0;
      hip.rotation.x=spec.id==='giant-spider'?0:value*.41;
      hip.rotation.y=spec.id==='giant-spider'?value*.29*side:0;
      knee.rotation.x=Math.max(0,-value)*.56;
      knee.rotation.z=spec.id==='giant-spider'?Math.max(0,value)*.44*side:0;
    }
    tendrils.forEach((g,i)=>{
      g.rotation.x=Math.sin(phase*.77+i*.71)*(.15+amount*.18);
      g.rotation.z=Math.sin(phase*.59+i*.53)*(.11+amount*.16);
    });
    makePose?.(phase,amount,motion==='disguise'?'sleepy':motion==='react'&&expression==='neutral'&&Math.sin(phase*.42)>.37?'reactive':expression);
  };
  animate(0,'idle','neutral');
  return {root,joints,animate,dispose(){
    root.removeFromParent();
    root.traverse(node=>{if(node instanceof T.Mesh && !Object.values(shapes).includes(node.geometry))node.geometry.dispose();});
    materials.forEach(mat=>mat.dispose());
  }};
}

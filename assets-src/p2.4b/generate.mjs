// Run from the repository root with node --import tsx assets-src/p2.4b/generate.mjs.
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { HEAD_SHAPE_PRESETS, sampleHeadSurfaceByAngles } from '../../src/studio/headEngine.ts';
import { designs } from './designs.mjs';
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) { this.result = await blob.arrayBuffer(); this.onloadend(); }
};
const path = 'public/assets/hair/p2.4b/';
const canonical = HEAD_SHAPE_PRESETS.find(item => item.id === 'classic_rounded').config;
const v = (x,y,z) => new T.Vector3(x,y,z);
const lerp = T.MathUtils.lerp;
const tau = 2*Math.PI;
const origin = v(0,.41,0);
const sample = (az,el,offset) => sampleHeadSurfaceByAngles(az,el,canonical,offset);

function surface(rows, columns, vertex, flip) {
  const points=[], shades=[], indices=[];
  for(let i=0;i<=rows;i++) for(let j=0;j<=columns;j++) {
    const [point,tone]=vertex(i/rows,j/columns);
    points.push(...point.toArray()); shades.push(tone,tone,tone);
    if(i===rows || j===columns) continue;
    const a=i*(columns+1)+j, b=a+1, c=a+columns+1, d=c+1;
    indices.push(...(flip ? [a,b,c,b,d,c] : [a,c,b,b,c,d]));
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(shades,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function sculpt(design,index) {
  const [id,,age,,color,front,side,nape,volume,sweep,length,flow]=design;
  let state=5987+index*3037;
  const random=()=>{ state=(Math.imul(state,1664525)+1013904223)>>>0; return state/2**32; };
  const scalp=[], accents=[];
  const curl=flow==='curl', waved=flow==='wave'||curl;
  const short=flow==='crop'||flow==='classic'||flow==='back'||flow==='receding';
  const receding=flow==='receding';
  const messy=flow==='messy'||flow==='fluffy'||flow==='messy-bun';
  const part=flow==='curtain'||flow==='low-bun'||flow==='twins';
  const rim=az=>{
    const cos=Math.cos(az);
    const line = flow==='sweep' ? front + .18*Math.sin(az) :
      messy ? front + (flow==='fluffy'?.08:.14)*Math.sin(az*3+.4) :
      flow==='crop' ? front - .17*Math.cos(az*2.1) :
      flow==='curtain' ? front + .17*Math.exp(-Math.pow(az/.35,2)) : front;
    const base=cos>=0?lerp(side,line,cos**1.9):lerp(side,nape,(-cos)**.72);
    return Math.min(1.54,base+(flow==='bowl'?.035:.048)*Math.sin(az*3+.6)+.021*Math.sin(az*9+.4)
      +(receding?.13*Math.cos(az*3)*Math.max(0,cos):0));
  };
  const mantle=(az,t)=>{
    const el=lerp(1.569,rim(az),t);
    const grainPhase=az*37+t*(sweep*2.4+Math.sin(az*3)*1.2)+.36*Math.sin(az*11+t*2.8);
    const modulation=.8+.15*Math.sin(az*5+t*2)+.05*Math.cos(az*13);
    const seam=part ? 1-.7*Math.exp(-Math.pow(Math.sin(az)/.11,2))*Math.max(Math.cos(az),0) : 1;
    const lift=volume*modulation*seam*(1-.73*t**2);
    const edge=.010*Math.sin(Math.PI*t/2)**12;
    const grain=(Math.cos(grainPhase)*.003+Math.sin(grainPhase*2.0)*.0008)*Math.sin(Math.PI*t/2);
    return [sample(az,el,.015+lift+grain-edge),.66+.13*modulation+.085*Math.cos(grainPhase)+.025*Math.cos(grainPhase*2)];
  };
  // The continuous root surface is part of each sculpt and ends at its authored hairline.
  scalp.push(surface(28,144,(t,u)=>mantle(u*tau,t),false));

  function strand(points,width,depth,shade,phase,segments=24) {
    const curve=new T.CatmullRomCurve3(points);
    const fixed=v(0,0,1);
    scalp.push(surface(segments,12,(t,u)=>{
      const p=curve.getPoint(t), tangent=curve.getTangent(t);
      const outward=p.clone().sub(origin).normalize();
      if(Math.abs(outward.dot(tangent))>.94)outward.lerp(fixed,.55).normalize();
      const across=new T.Vector3().crossVectors(tangent,outward).normalize();
      const normal=new T.Vector3().crossVectors(across,tangent).normalize();
      const angle=u*tau;
      const taper=Math.sin(Math.PI*(.055+.945*t))**.68;
      const flutes=Math.cos(angle*5+t*3+phase);
      return [p.addScaledVector(across,Math.cos(angle)*width*(.015+.985*taper))
        .addScaledVector(normal,Math.sin(angle)*depth*(.01+taper)+flutes*.0015*taper),
      shade+.105*Math.cos(angle*3+t*.8+phase)+.06*Math.sin(t*Math.PI)];
    },false));
  }

  const rowCount=receding?31:short?40:44;
  for(let j=0;j<rowCount;j++) {
    const az=tau*(j+random()*.69)/rowCount;
    const f=Math.max(0,Math.cos(az));
    const localWidth=(short?.036:.052)*( .71+random()*.60 );
    const split=Math.sin(az)>0?-1:1;
    const drift=part?split*(.15+f*.42):flow==='back'
      ? Math.sin(az)*-.72 : sweep*(.36+random()*.56)+(messy?(random()-.5)*.85:0);
    const rootT=.12+random()*(short?.56:.42);
    const finalT=(receding?.98:.94)+random()*(short?.07:.20);
    const points=[];
    for(let k=0;k<=8;k++){
      const t=k/8;
      const a=az+drift*(1-t)+Math.sin(t*Math.PI*(curl?2.8:1.3)+j*.71)*(waved?.145:.034)*t;
      const st=lerp(rootT,finalT,t);
      const [p]=mantle(a,Math.min(1,st));
      const outward=p.clone().sub(origin).normalize();
      const lift=Math.sin(t*Math.PI)**.75*(short?.010:messy?.037+.016*Math.sin(j*1.8):.019);
      p.addScaledVector(outward,lift+(waved?Math.sin(t*10+j*.56)**2*.013:0));
      if(st>1) p.y-=(st-1)*(flow==='fluffy'?.46:.31);
      points.push(p);
    }
    strand(points,localWidth,short?.017:.025,.75+random()*.12,j*.52);
  }

  if(length>0) {
    const count=length>.30?28:24;
    for(let j=0;j<count;j++){
      const a=.89+(tau-1.78)*(j+random()*.65)/(count-1);
      const tail=length*(.72+random()*.28)*( .80+.20*Math.abs(Math.cos(a)) );
      const pts=[];
      for(let k=0;k<=10;k++){
        const t=k/10;
        const dir=a+.04*Math.sin(t*5+j*.5)+(waved?.14:.028)*Math.sin(t*8+j*.35)*t;
        const [p]=mantle(dir,lerp(.38,1,Math.min(1,t*1.85)));
        const slide=Math.max(0,t-.38)/.62;
        p.addScaledVector(v(Math.sin(dir),0,Math.cos(dir)),.018+(length>.3?.07:.026)*Math.sin(slide*Math.PI)+(waved?.018*Math.sin(slide*12+j*.26):0));
        p.y-=tail*slide**1.2;
        if(flow==='bob')p.addScaledVector(v(Math.sin(dir),0,Math.cos(dir)),-.041*slide**3);
        pts.push(p);
      }
      strand(pts,(length>.3?.063:.055)*(.80+random()*.33),.029,.77+random()*.08,j*.39,30);
    }
  }

  if(!short && flow!=='bowl'){
    const count=flow==='bob'?7:10;
    for(let j=0;j<count;j++){
      const a=-.92+1.84*(j+.45)/count;
      const split=Math.sign(a)||1;
      const start=part ? a*.3 : a+sweep*.75;
      const end=part?a+split*.28:a-sweep*.28+(messy?.12*Math.sin(j*1.7):0);
      strand(Array.from({length:8},(_,k)=>{
        const t=k/7,a2=lerp(start,end,t);
        const tip=part? .025+.26*Math.abs(a):.075+(messy?.099:.045)*Math.sin(j*1.63)+ (flow==='sweep'?.068:0);
        const el=lerp(1.30,rim(a2)-tip,t);
        return sample(a2,el,.038+volume*(messy?.88:.72)*Math.sin(Math.PI*t*.91));
      }), .036+random()*.015,.022,.82+random()*.08,j*.4);
    }
  }

  function tie(x,y,z,rx,ry,rz) {
    const band=new T.TorusGeometry(1,.18,10,28);
    band.scale(rx,ry,rz);band.translate(x,y,z);accents.push(band);
  }
  function tail(start,end,count,width,bend) {
    const a=v(...start), b=v(...end);
    for(let j=0;j<count;j++){
      const turn=j*2.39996;
      const dx=Math.cos(turn)*width*.51,dz=Math.sin(turn)*width*.51;
      const points=Array.from({length:9},(_,k)=>{
        const t=k/8;
        const point=a.clone().lerp(b,t).add(v(dx*(.75+Math.sin(t*Math.PI))+.036*Math.sin(t*6+j)*t,
          .18*Math.sin(Math.PI*t)*bend, dz+(bend*.20)*Math.sin(t*Math.PI)-.045*t**2));
        if(bend>1){
          point.y+= (.035+.07*Math.sin(j*1.9))*t**2;
          point.z-=.17*Math.sin(Math.PI*t)*t+.05*Math.cos(j*1.1)*t*t;
          point.x+=.044*Math.sin(Math.PI*t*1.45)*t;
        }
        return point;
      });
      strand(points,width*(.29+random()*.14),width*.21,.77+random()*.12,turn,28);
    }
  }
  if(flow==='pony') {
    tie(0,.754,-.405,.062,.054,.035);
    tail([0,.76,-.40],[.095,-.10,-.66],20,.172,1.24);
  }
  if(flow==='twins') for(const sign of [-1,1]){
    tie(sign*.39,.56,-.11,.057,.060,.043);
    tail([sign*.39,.56,-.12],[sign*.57,.12,-.14],11,.100,.57);
  }
  if(flow==='messy-bun'||flow==='low-bun'){
    const high=flow==='messy-bun', center=v(0,high?.90:.27,high?-.22:-.41);
    const radius=high?.152:.131;
    scalp.push(surface(20,56,(t,u)=>{
      const a=u*tau, e=(.5-t)*(Math.PI-.001);
      const r=radius*Math.cos(e)*(1+.055*Math.cos(a*13+e*5));
      return [center.clone().add(v(Math.cos(a)*r,Math.sin(e)*radius*.78,Math.sin(a)*r*.82)),
        .67+.095*Math.cos(a*13+e*5)];
    },false));
    for(let j=0;j<16;j++){
      const phase=j*tau/16;
      const pts=[];
      for(let i=0;i<=12;i++){
        const t=i/12, a=phase+t*Math.PI*1.51, r=radius*Math.sin(Math.PI*(.20+.62*t));
        pts.push(center.clone().add(v(Math.cos(a)*r,(high?.68:.72)*Math.sin(a)*r,(t-.44)*radius*.92+.074*Math.sin(a+.8))));
      }
      strand(pts,.045+(j%3)*.003,.034,.76+random()*.14,phase,31);
    }
    if(!high)tie(0,.275,-.426,.090,.064,.027);
  }
  if(flow==='braid'){
    for(let j=0;j<3;j++){
      const points=[];
      for(let i=0;i<=31;i++){
        const t=i/31, a=t*tau*3.4+j*tau/3, radius=.077*(1-.64*t);
        points.push(v(.32+.22*Math.sin(t*Math.PI*.75)+Math.cos(a)*radius,.36-.91*t,.18+.28*t+Math.sin(a)*radius));
      }
      strand(points,.063,.047,.76+j*.045,j,68);
    }
    tie(.48,-.52,.446,.054,.048,.026);
    tail([.49,-.52,.45],[.51,-.64,.49],7,.056,.18);
  }
  const mat=new T.MeshStandardMaterial({color,vertexColors:true,roughness:.58,metalness:0,side:T.DoubleSide});
  const root=new T.Group();root.name=id;
  const intertwined=mergeGeometries(scalp);
  root.add(new T.Mesh(intertwined,mat));
  if(accents.length)root.add(new T.Mesh(mergeGeometries(accents),new T.MeshStandardMaterial({name:'Hair tie',color:'#6d594b',roughness:.73})));
  const triangles=root.children.reduce((sum,mesh)=>sum+mesh.geometry.index.count/3,0);
  return {root,triangles};
}

const requested=new Set(process.argv.slice(2));
const previous=requested.size ? JSON.parse((await import('node:fs')).readFileSync(path+'manifest.json','utf8')).assets : [];
const manifest=[];
for(const [i,design] of designs.entries()){
  const [code,name,age,gender,color,,,,,,,flow]=design;
  const id=code.toLowerCase();
  if(requested.size && !requested.has(id)){
    manifest.push(previous.find(item=>item.id===id));
    continue;
  }
  const {root,triangles}=sculpt(design,i);
  const buffer=Buffer.from(await new GLTFExporter().parseAsync(root,{binary:true}));
  writeFileSync(path+id+'.glb',buffer);
  const roles=flow==='classic'||flow==='back'||flow==='low-bun'?['office_worker','teacher','formal']:
    age==='child'?['student','school']:['citizen','casual'];
  manifest.push({id,code,name,age,gender,color,flow,roles,
    file:id+'.glb',thumbnail:id+'.webp',triangles,bytes:buffer.length,
    sha256:createHash('sha256').update(buffer).digest('hex'),
    intentionalScalp:flow==='receding', fitting:{centerY:.41,width:.82,height:.74,depth:.76,
      clearance:[.006+(i%4)*.002,.007+(i%3)*.003,.006+(i%5)*.001]},
  });
  console.log(code,triangles,buffer.length);
}
writeFileSync(path+'manifest.json',JSON.stringify({schema:1,canonicalHead:canonical,headShapes:HEAD_SHAPE_PRESETS.map(p=>p.id),assets:manifest},null,2)+'\n');

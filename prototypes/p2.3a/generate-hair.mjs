// node --import tsx prototypes/p2.3a/generate-hair.mjs
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { writeFileSync } from 'node:fs';
import { sampleHeadSurfaceByAngles } from '../../src/studio/headEngine.ts';
import { head } from './presets.ts';

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
};
const out='public/assets/prototypes/p2.3a/';
const v=(...xyz)=>new T.Vector3(...xyz);
const sample=(az,el,dr)=>sampleHeadSurfaceByAngles(az,el,head,dr);
const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.51,metalness:0,side:T.DoubleSide});

function surface(rows,columns,point,color) {
  const p=[], c=[], ix=[];
  for(let i=0;i<=rows;i++) for(let j=0;j<=columns;j++) {
    const s=i/rows,t=j/columns;
    p.push(...point(s,t).toArray());c.push(...color(s,t).toArray());
    if(i<rows&&j<columns) {
      const k=i*(columns+1)+j;
      ix.push(k,k+1,k+columns+1,k+1,k+columns+2,k+columns+1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
  geo.setIndex(ix);geo.computeVertexNormals();
  return geo;
}

function generate(long) {
  const root=new T.Group();
  const tone=new T.Color(long?'#45251d':'#272431');
  const rim=(az)=>T.MathUtils.lerp(long? .47:.54,long?-.94:-.51,Math.pow((1-Math.cos(az))/2,.57));
  const cap=surface(24,100,(s,t)=>{
    const az=t*2*Math.PI;
    return sample(az,T.MathUtils.lerp(1.569,rim(az),s),.027);
  },(s,t)=>tone.clone().multiplyScalar(.62+.19*s+.1*Math.sin(t*Math.PI*148)**2));
  root.add(new T.Mesh(cap,mat));
  // Locks start at the part, follow the scalp, then taper outside the hairline.
  const lock=(startAz,endAz,startEl,endEl,breadth,lift,length,seed)=>{
    const points=[];
    for(let i=0;i<=7;i++) {
      const t=i/7;
      const az=T.MathUtils.lerp(startAz,endAz,t);
      const el=T.MathUtils.lerp(startEl,endEl,t);
      const p=sample(az,el,.039+lift*Math.sin(Math.PI*t)**.8);
      if(length){
        p.y-=length*t**3;
        p.x+=Math.sin(endAz)*.12*t**2;
        p.z+=.034*Math.cos(t*3*Math.PI)*t**2;
      }
      points.push(p);
    }
    const curve=new T.CatmullRomCurve3(points);
    const geo=surface(38,20,(t,u)=>{
      const pos=curve.getPoint(t);
      const tangent=curve.getTangent(t);
      const outward=v(pos.x,(pos.y-.43)*.72,pos.z).normalize();
      const side=new T.Vector3().crossVectors(tangent,outward).normalize();
      const normal=new T.Vector3().crossVectors(side,tangent).normalize();
      const phi=u*Math.PI*2;
      const taper=Math.sin(Math.PI*(.11+t*.89))**.72;
      const width=breadth*(.008+.992*taper);
      const flute=Math.cos(phi*6+t*2.1)*.0017*taper;
      return pos.addScaledVector(side,Math.cos(phi)*width)
        .addScaledVector(normal,Math.sin(phi)*width*.43+flute);
    },(t,u)=>tone.clone().multiplyScalar(.69+.20*Math.sin(t*Math.PI)+.20*Math.sin(u*Math.PI*8+seed)**2+(seed%5)*.072));
    const mesh=new T.Mesh(geo,mat);
    mesh.name='Sculpted lock '+root.children.length;
    root.add(mesh);
  };
  for(let i=0;i<22;i++){
    const az=(i+.53)*2*Math.PI/22;
    const front=Math.cos(az)>.48;
    const sweep=long ? (Math.sin(az)>0 ? -.24:.24) : -.67;
    lock(az+sweep,az,1.42-(i%4)*.10,rim(az)-(front?.11:.08),.065+(i%3)*.008,.045+(i%4)*.012,0,i);
  }
  if(long) for(let i=0;i<19;i++){
    const az=.96+i*(Math.PI*2-1.92)/18;
    lock(az*.96,az,1.10,-.72,.078+(i%4)*.008,.041,(.43+.16*Math.sin(i*.73)**2),i+11);
  }
  for(let i=0;i<10;i++){
    const az=-1.04+i*.23;
    lock(az+(long?(az<0?.40:-.32):.66),az,1.31-(i%3)*.11,
      long?.43-.09*Math.cos(i*.63):.43-.21*Math.sin(i*.66)**2,
      .045+(i%3)*.013,.059+(i%5)*.012,0,28+i);
  }
  return root;
}
for(const [id,long] of [['npc-swept',false],['npc-layered',true]]){
  const glb=await new GLTFExporter().parseAsync(generate(long),{binary:true});
  writeFileSync(out+id+'.glb',Buffer.from(glb));
}

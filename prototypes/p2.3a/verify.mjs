import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {head, faces, skins} from './presets.ts';
import {CHARACTER_TYPE_OPTIONS} from '../../src/studio/bodyProfile.ts';
import {DEFAULT_HEAD_CONFIG, HEAD_SHAPE_PRESETS} from '../../src/studio/headEngine.ts';

const path='public/assets/prototypes/p2.3a/';
const parse=file=>{
  const b=readFileSync(file);
  assert.equal(b.toString('ascii',0,4),'glTF');
  assert.equal(b.readUInt32LE(4),2);
  assert.equal(b.readUInt32LE(8),b.length);
  const size=b.readUInt32LE(12);
  const json=JSON.parse(b.toString('utf8',20,20+size));
  return {json,bin:b.subarray(28+size)};
};
const view=(doc,index)=>{
  const {byteOffset=0,byteLength}=doc.json.bufferViews[index];
  return doc.bin.subarray(byteOffset,byteOffset+byteLength);
};
const attribute=(doc,index)=>{
  const accessor=doc.json.accessors[index];
  return view(doc,accessor.bufferView);
};
assert.deepEqual(head,DEFAULT_HEAD_CONFIG);
assert.equal(HEAD_SHAPE_PRESETS.length,9);
assert.equal(CHARACTER_TYPE_OPTIONS.length,9);
assert.deepEqual(skins.map(([,hex])=>hex),['#F5DFC8','#EBC8AC','#DDB99A','#C99C76','#B58259','#996746','#754B35','#54372B']);

for(const [name,id] of [['kibo','char-1797480322252-b4imh'],['lumi','builtin-lumi-standar-utama']]){
  const base=parse(`public/assets/characters/${id}/hair.glb`);
  const next=parse(path+name+'-strand.glb');
  assert.deepEqual(base.json.nodes,next.json.nodes);
  base.json.meshes.forEach((mesh,i)=>mesh.primitives.forEach((p,j)=>{
    const other=next.json.meshes[i].primitives[j];
    for(const key of Object.keys(p.attributes)) assert.deepEqual(attribute(base,p.attributes[key]),attribute(next,other.attributes[key]));
    if(p.indices!==undefined)assert.deepEqual(attribute(base,p.indices),attribute(next,other.indices));
  }));
  for(const [i,image] of (base.json.images??[]).entries())assert.deepEqual(view(base,image.bufferView),view(next,next.json.images[i].bufferView));
  assert.ok(next.json.materials.every(m=>m.normalTexture&&m.pbrMetallicRoughness.metallicRoughnessTexture));
  console.log(name, 'geometri, warna sumber dan transform asli cocok');
}
for(const name of ['npc-swept','npc-layered']){
  const {json}=parse(path+name+'.glb');
  const primitive=json.meshes.flatMap(m=>m.primitives);
  assert.ok(primitive.length>=30);
  const triangles=primitive.reduce((n,p)=>n+json.accessors[p.indices].count/3,0);
  assert.ok(triangles>10000);
  console.log(name,primitive.length,'bagian geometri',triangles,'segitiga');
}
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {Vector3,Raycaster,Mesh,MeshBasicMaterial,DoubleSide}=await import('three');
const {createHeadGeometry,getHeadMetrics}=await import('../../src/studio/headEngine.ts');
const mesh=new Mesh(createHeadGeometry(head),new MeshBasicMaterial({side:DoubleSide}));
mesh.position.y=getHeadMetrics(head).centerY;
mesh.updateMatrixWorld(true);
for(const name of ['npc-swept','npc-layered']){
  const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(path+name+'.glb')).buffer,'');
  scene.updateMatrixWorld(true);
  const center=new Vector3(0,getHeadMetrics(head).centerY,0);
  const ray=new Raycaster();
  let min=Infinity,max=0;
  for(const elevation of [1.02,1.3]){
    for(let step=0;step<24;step++){
      const a=step*Math.PI/12;
      const dir=new Vector3(Math.sin(a)*Math.cos(elevation),Math.sin(elevation),Math.cos(a)*Math.cos(elevation));
      ray.set(center.clone().addScaledVector(dir,3),dir.clone().negate());
      const hairHit=ray.intersectObject(scene,true)[0];
      const headHit=ray.intersectObject(mesh)[0];
      assert.ok(hairHit && headHit,'Permukaan mahkota harus tertutup');
      const clearance=headHit.distance-hairHit.distance;
      min=Math.min(min,clearance);max=Math.max(max,clearance);
      assert.ok(clearance>0 && clearance<.31,`Clearance ${name}: ${clearance}`);
    }
  }
  ray.set(new Vector3(0,center.y,3),new Vector3(0,0,-1));
  assert.ok(ray.intersectObject(scene,true)[0].distance > ray.intersectObject(mesh)[0].distance,
    'Center of face must remain unobscured');
  console.log(name,'48 ray crown clearance',min.toFixed(3),max.toFixed(3),'rig units');
}
for(const {id} of faces){
  const p=readFileSync(path+id+'.png');
  assert.equal(p.readUInt32BE(16),1024);
  assert.equal(p.readUInt32BE(20),1024);
  assert.equal(p[25],6);
}
const manifest=JSON.parse(readFileSync(path+'manifest.json','utf8'));
for(const [file,hash] of Object.entries(manifest.sha256))assert.equal(createHash('sha256').update(readFileSync(path+file)).digest('hex'),hash);
console.log('4 wajah RGBA dan checksum prototipe cocok');

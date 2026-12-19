import type { ExpressionKey } from '../../src/studio/faceEngine';
import { faces, skins } from './presets';

export interface Frame {
  id:string;
  label?:string;
  angle?:number;
  original?:boolean;
  skin?:string;
  expression?:ExpressionKey;
  lips?:number;
  pose?:boolean;
  body?:boolean;
  light?:'interior'|'exterior';
}
interface Plan { title:string; columns:number; frames:Frame[] }
const angles = [[0,'Depan'],[180,'Belakang'],[90,'Kanan'],[270,'Kiri'],[45,'45°']] as const;
export const AUDIT_ASSETS:Record<string,Plan> = {
  'faces':{ title:'Empat wajah · Classic Rounded',columns:4,
    frames: [0,45].flatMap(angle=>faces.map(f=>({id:f.id,label:f.name+' · '+angle+'°',angle,original:true}))) },
  'skin':{title:'Delapan warna kulit · kepala dan anggota tubuh',columns:4,
    frames:skins.map(([label,skin])=>({id:'adult-female',body:true,skin,label,angle:15}))},
  'expressions':{title:'Ekspresi dan bentuk mulut dari lip-sync',columns:4,
    frames:faces.flatMap(f=>[
      {id:f.id,label:'Netral',original:true},
      {id:f.id,label:'Senyum',original:true,expression:'senyum'},
      {id:f.id,label:'Marah',original:true,expression:'marah'},
      {id:f.id,label:'Lip-sync · vokal',original:true,lips:.88},
    ])},
  'hair-npc':{title:'Rambut NPC · putar kamera',columns:5,
    frames:faces.slice(0,2).flatMap(f=>angles.map(([angle,label])=>({id:f.id,angle,label:f.name+' · '+label})))},
  'hair-kibo':{title:'Kibo · asli (atas), prototipe material (bawah)',columns:5,
    frames:[true,false].flatMap(original=>angles.map(([angle,label])=>({id:'kibo',angle,original,label})))},
  'hair-lumi':{title:'Lumi · asli (atas), prototipe material (bawah)',columns:5,
    frames:[true,false].flatMap(original=>angles.map(([angle,label])=>({id:'lumi',angle,original,label})))},
  'body':{title:'Tubuh penuh · rig R15 dan outfit bawaan',columns:3,
    frames:[...faces.map(f=>({id:f.id,body:true,angle:22,pose:true,label:f.name})),
      {id:'kibo',body:true,angle:22,label:'Kibo · prototipe'},
      {id:'lumi',body:true,angle:22,label:'Lumi · prototipe'}]},
};

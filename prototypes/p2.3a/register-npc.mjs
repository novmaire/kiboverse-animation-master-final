// Writes a catalog-backed set of four published Character Library presets.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {faces,skins,head} from './presets.ts';
import {CHARACTER_TYPE_SPECS} from '../../src/studio/bodyProfile.ts';
import {DEFAULT_EXTERNAL_HAIR_CONFIG} from '../../src/studio/gltfHairLoader.ts';
import {EMPTY_ACCESSORY_CONFIG} from '../../src/studio/accessoriesEngine.ts';
import {DEFAULT_EYE_CUSTOM_CONFIG} from '../../src/studio/faceEngine.ts';
import {getDefaultOutfitFitting} from '../../src/studio/clothingEngine.ts';
import {DEFAULT_EXTERNAL_ACCESSORY_CONFIG} from '../../src/studio/gltfAccessoryLoader.ts';

const registry='src/studio/permanentCharacters.json';
const original=JSON.parse(readFileSync(registry,'utf8')).filter(c=>!c.id.startsWith('npc-p24-'));
const result=[];
const write=(f,data)=>{
  mkdirSync(f.substring(0,f.lastIndexOf('/')),{recursive:true});
  writeFileSync(f,JSON.stringify(data,null,2)+'\n');
};
for(const face of faces){
  const id='npc-p24-'+face.id;
  const url='/assets/characters/'+id+'/';
  const root='public'+url;
  const fileName=face.hair+'.glb';
  const hair='/assets/prototypes/p2.3a/'+fileName;
  const type=CHARACTER_TYPE_SPECS[face.body];
  const outfit=face.id==='adult-female'||face.id==='girl'?'navy_hoodie_soft_wide_pants':'vintage_plaid_streetwear';
  const fitting=getDefaultOutfitFitting(outfit);
  const entry={
    id,name:'NPC · '+face.name,characterType:face.body, bodyProfile:type.defaultBodyProfile,
    bodyScale:type.defaultBodyScale,head,skinColor:skins[2][1],faceStyle:face.id,
    eyeConfig:DEFAULT_EYE_CUSTOM_CONFIG,expression:'netral',expressionIntensity:1,gaze:{x:0,y:0},autoBlink:true,
    locked:true,lockedVersion:1,storageVersion:1,createdAt:1,updatedAt:1, schemaVersion:8,
    motionMode:'idle',outfitStyle:outfit,outfitFitting:fitting,outfitFittingMap:{[outfit]:fitting},
    customOutfitFitMap:{},accessories:EMPTY_ACCESSORY_CONFIG,externalAccessoryConfig:DEFAULT_EXTERNAL_ACCESSORY_CONFIG,
    externalConfig:{...DEFAULT_EXTERNAL_HAIR_CONFIG,enabled:true,fitVersion:3,activeId:face.hair,fileName},
    glbAssetUrl:hair,glbFileName:fileName,thumbnailUrl:url+'thumbnail.png',
    hairAssetMeta:{id:face.hair,name:face.hair,fileName,mimeType:'model/gltf-binary',assetUrl:hair},
    characterJsonPath:url+'character.json',manifestJsonPath:url+'manifest.json',
    materialConfigPath:url+'materials/material-config.json',
    clothingSpecPath:url+'clothing/clothing-spec.json',
    accessorySpecPath:url+'accessories/accessory-spec.json',r15RigSpecPath:url+'r15/r15-rig-spec.json',
    isPermanentSource:true,assetIntegrity:{verified:true,missingFiles:[]},
  };
  write(root+'character.json',entry);
  write(root+'manifest.json',{id,name:entry.name,category:'character',source:'P2.3A NPC prototype',face:'/assets/prototypes/p2.3a/'+face.id+'.png',hair,thumbnail:entry.thumbnailUrl,
    character:entry.characterJsonPath,materials:entry.materialConfigPath,clothing:entry.clothingSpecPath,accessories:entry.accessorySpecPath,rig:entry.r15RigSpecPath});
  write(root+'materials/material-config.json',{id,skinColor:entry.skinColor,hairMaterial:'original',eyeConfig:entry.eyeConfig});
  write(root+'clothing/clothing-spec.json',{id,outfitStyle:outfit,outfitFitting:fitting});
  write(root+'accessories/accessory-spec.json',{id,accessories:entry.accessories});
  write(root+'r15/r15-rig-spec.json',{id,bodyProfile:entry.bodyProfile,bodyScale:entry.bodyScale,head});
  result.push(entry);
}
write(registry,[...original,...result]);

import { buildCharacterPackageZip, importCharacterPackageFile } from '../../src/studio/characterProfileBundle';
import type { CharacterPreset } from '../../src/components/HairCustomizerPanel';
import profiles from '../../src/studio/permanentCharacters.json';
import { HEAD_SHAPE_PRESETS } from '../../src/studio/headEngine';
import { fitCollectionHair, getCollectionHair, loadCollectionHair } from '../../src/studio/hairCollection';

async function checkPackage() {
  const item=getCollectionHair('hf04')!;
  const record=await loadCollectionHair(item);
  const head=HEAD_SHAPE_PRESETS.find(item=>item.id==='wide_boxy')!.config;
  const config={...fitCollectionHair(item,head),rotYDeg:-7,posZ:.028,materialMode:'override' as const,color:'#C5A36B'};
  const preset={...profiles[2],id:'hair-package-qa',name:'Hair Package QA',head,externalConfig:config,locked:false} as unknown as CharacterPreset;
  const {blob,fileName}=await buildCharacterPackageZip(preset,record);
  const pack=await importCharacterPackageFile(new File([blob],fileName,{type:'application/zip'}));
  try {
    const actual=pack.snapshot.externalConfig;
    if(actual.fitVersion!==4||actual.rotYDeg!==config.rotYDeg||actual.posZ!==config.posZ||
      actual.scaleX!==config.scaleX||actual.scaleY!==config.scaleY||actual.scaleZ!==config.scaleZ||
      actual.materialMode!==config.materialMode||actual.color.toUpperCase()!==config.color||
      pack.snapshot.head.shape!==head.shape||pack.glbRecord?.buffer.byteLength!==record.buffer.byteLength)
      throw Error('Package round-trip lost hair geometry or fitting: '+JSON.stringify(actual));
    return {verified:true,fileName,zipBytes:blob.size,hairBytes:record.buffer.byteLength,fit:actual};
  } finally {
    pack.loadedAsset?.dispose();
  }
}
Object.assign(window,{checkHairPackage:checkPackage});

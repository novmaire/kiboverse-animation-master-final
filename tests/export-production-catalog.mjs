import {readFileSync,writeFileSync} from 'node:fs';
import prev from '../docs/p2.5c2/production-catalog.json' with {type:'json'};
import world from '../public/assets/world/p2.5b/catalog.json' with {type:'json'};
import {PERMANENT_AUDIO_CATALOG} from '../src/studio/audioCatalog.ts';
import {PERMANENT_SUBTITLE_STANDARD} from '../src/types/productionLayout.ts';
import {EXPORT_DEFAULT_BITRATE_MBPS,EXPORT_MAX_DURATION_SEC,EXPORT_TARGET_FPS} from '../src/studio/videoExportLimits.ts';
const catalog={...prev,worldAssets:world.assets??world.entries??world,
  audioAssets:Object.values(PERMANENT_AUDIO_CATALOG),subtitleDefault:PERMANENT_SUBTITLE_STANDARD,
  videoExport:{width:1080,height:1920,draftWidth:540,draftHeight:960,fps:EXPORT_TARGET_FPS,
    bitrateMbps:EXPORT_DEFAULT_BITRATE_MBPS,maxDurationSec:EXPORT_MAX_DURATION_SEC,
    container:'mp4',videoCodec:'h264',audioCodec:'aac',sampleRate:48000,channels:2,pixelFormat:'yuv420p'}};
const path='docs/p2.5c3/production-catalog.json';
const text=JSON.stringify(catalog,null,2)+'\n';
if(process.argv.includes('--verify')){
  if(readFileSync(path,'utf8')!==text)throw new Error('Katalog produksi perlu dibuat ulang.');
}else writeFileSync(path,text);

import {readFileSync,writeFileSync} from 'node:fs';
import previous from '../docs/p2.5c1/production-catalog.json' with {type:'json'};
import {CINEMATIC_CHANNELS,CINEMATIC_KINDS,VEHICLE_MODES} from '../src/studio/cinematicTimeline.ts';
import {CREATURE_MOTIONS} from '../src/studio/creatureCatalog.ts';

const catalog={...previous,creatureMotions:CREATURE_MOTIONS,
  cinematic:{path:'world.cinematicCues',cueKinds:CINEMATIC_KINDS,mechanicalChannels:CINEMATIC_CHANNELS,vehicleModes:VEHICLE_MODES,
    fields:'README.md#cue-sinematik-worldcinematiccues',trackingPath:'cameraSpec.tracking'}};
const output='docs/p2.5c2/production-catalog.json';
const contents=JSON.stringify(catalog,null,2)+'\n';
if(process.argv.includes('--verify')){
  if(readFileSync(output,'utf8')!==contents)throw new Error('Katalog storyboard P2.5C.2 perlu diperbarui.');
}else writeFileSync(output,contents);

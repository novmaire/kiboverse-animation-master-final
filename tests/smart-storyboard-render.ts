import testA from '../docs/p2.5c1/test-a-perumahan-kota.json';
import testB from '../docs/p2.5c1/test-b-aktivitas-interior.json';
import testC from '../docs/p2.5c1/test-c-dunia-anomali.json';
import {captureWorldStoryboard} from './world-library-render';
const size={width:680,height:510};
async function renderSmartStoryboard(sample:string){
  if(sample==='before'){
    const story=structuredClone(testA);
    const housing=story.world.autoBuild.locations[0];
    delete housing.expansion;
    return captureWorldStoryboard(story,[['housing-before',.9]],[],size);
  }
  if(sample==='after')return captureWorldStoryboard(testA,[['housing-after',.9],['city',11.4]],[],size,4);
  if(sample==='interior')return captureWorldStoryboard(testB,[['interior',5.85]],[],size,3);
  return captureWorldStoryboard(testC,[['anomaly',6.2]],[],size);
}
Object.assign(window,{renderSmartStoryboard});

import a from '../docs/p2.5c2/test-a-aktivitas-kamar.json';
import b from '../docs/p2.5c2/test-b-serah-terima.json';
import c from '../docs/p2.5c2/test-c-transportasi.json';
import d from '../docs/p2.5c2/test-d-hewan-monster.json';
import e from '../docs/p2.5c2/test-e-dunia-aneh.json';
import {captureWorldStoryboard} from './world-library-render';

const samples={
  a:{story:a,humans:1,ranges:[[0,4.65]],keys:[.15,1.48,2.25,4.2]},
  b:{story:b,humans:2,ranges:[[0,4.65]],keys:[.79,1.85,3.10,4.40]},
  c:{story:c,humans:1,ranges:[[.15,2.88],[4.15,5.58],[6.32,7.90]],keys:[.35,1.66,4.90,7.42]},
  d:{story:d,humans:1,ranges:[[0,4.85]],keys:[.85,1.77,3.25,4.55]},
  e:{story:e,humans:1,ranges:[[0,4.65]],keys:[.16,1.41,2.75,3.6]},
} as const;
async function renderCinematicSystems(sample:keyof typeof samples,mode:'review'|'final'){
  const item=samples[sample];
  const frames:Array<[string,number]>=item.keys.map((t,i)=>['key-'+(i+1),t]);
  if(mode==='final')for(const [start,end] of item.ranges){
    const count=Math.floor((end-start)*6);
    for(let i=0;i<count;i++)frames.push(['video-'+String(frames.length-4).padStart(3,'0'),start+i/6]);
  }
  return captureWorldStoryboard(item.story,frames,[],{width:288,height:512},item.humans);
}
Object.assign(window,{renderCinematicSystems});

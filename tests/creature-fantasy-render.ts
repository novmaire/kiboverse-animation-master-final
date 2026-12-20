import {captureWorldStoryboard} from './world-library-render';
import {fantasyFixture} from './creature-fantasy-fixture';

async function captureCreatureFantasy(category:string,selected:string[]=[]){
  const {storyboard,frames,labels}=fantasyFixture(category);
  const result=await captureWorldStoryboard(storyboard,frames,selected,{width:480,height:360});
  return {...result,labels};
}
Object.assign(window,{captureCreatureFantasy});

import {captureWorldStoryboard} from './world-library-render';
import {monsterRefinementFixture} from './monster-refinement-fixture';

async function captureMonsterRefinement(category:string){
  const {storyboard,frames,labels}=monsterRefinementFixture(category);
  return {...await captureWorldStoryboard(storyboard,frames,[],{width:600,height:450}),labels};
}
Object.assign(window,{captureMonsterRefinement});

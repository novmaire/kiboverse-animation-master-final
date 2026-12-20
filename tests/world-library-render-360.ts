import {captureWorldStoryboard} from './world-library-render';
import {storyboard,views} from './world-library-360-fixture';

Object.assign(window,{captureBuilding360:(selected:string[])=>captureWorldStoryboard(storyboard,views.map((view,i)=>[view.id,i*3+1]),selected)});

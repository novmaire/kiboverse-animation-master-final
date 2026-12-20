import {captureWorldStoryboard} from './world-library-render';
import {addLibraryBuilding,BUILDING_LIBRARY} from '../src/studio/worldLibraryBuildings';
import {addLibraryEnvironment,ENVIRONMENT_LIBRARY,LIGHT_LIBRARY} from '../src/studio/worldLibrary';
import {createEmptyEpisodeWorldState,getResolvedPropDef} from '../src/studio/worldEngine';
import {addFacilityLayout,FACILITY_LAYOUTS} from '../src/studio/worldProductionLayouts';
import {v,WORLD_LIBRARY_PROPS} from '../src/studio/worldLibraryProps';
import type {Vec3Cm,WorldLocationDef,WorldPropInstance} from '../src/types/productionLayout';

const people=[
  {castId:'kibo',name:'Kibo',kind:'library',sourceCharacterId:'char-1797480322252-b4imh'},
  {castId:'lumi',name:'Lumi',kind:'library',sourceCharacterId:'builtin-lumi-standar-utama'},
];
type View={position:Vec3Cm;target:Vec3Cm;fov:number;style?:string};
type Frame={id:string;label:string;group:string;location:WorldLocationDef;view:View};
const light=(id:string)=>id==='underwater-review'?{...LIGHT_LIBRARY.find(p=>p[0]==='deep-blue')![2],exposure:1.05,keyIntensity:2.6,fillIntensity:1.25}:LIGHT_LIBRARY.find(p=>p[0]===id)?.[2];
const direction=(position:Vec3Cm,target:Vec3Cm)=>v(
  position.x+(target.x-position.x)*.22,position.y+(target.y-position.y)*.22,position.z+(target.z-position.z)*.22,
);
const framed=(position:Vec3Cm,target:Vec3Cm,fov:number,style?:string):View=>({position,target:direction(position,target),fov,style});

export function fixture(mode:string){
  let world=createEmptyEpisodeWorldState();
  const frames:Frame[]=[];
  const register=(id:string,label:string,group:string,location:WorldLocationDef,view:View)=>frames.push({id,label,group,location,view});
  function environment(key:typeof ENVIRONMENT_LIBRARY[number][0]){
    const result=addLibraryEnvironment(world,key);world=result.world;
    const loc=result.location,s=loc.sizeCm.x/2;
    const fantasy=key==='cloud-world'||key==='ocean-world';
    const focus=v(0,175,key==='cloud-world'?-690:key==='downtown'||key==='urban'||key==='ocean-world'?-280:0);
    const distance=mode==='full'?1.76:1.22;
    const camera=key==='ocean-world'?v(-1120,1250,2700):v(-s*(mode==='full'?.65:.46),s*(mode==='full'?.83:.68),s*distance);
    register(key,loc.name,'Lingkungan',loc,framed(camera,focus,mode==='full'?70:59,fantasy?(key==='cloud-world'?'sky-island':'underwater-review'):mode==='full'&&key!=='countryside'?'day-balanced':'morning-warm'));
  }
  function building(key:typeof BUILDING_LIBRARY[number][0],interior=false){
    const result=addLibraryBuilding(world,key);world=result.world;
    const loc=result.location;
    const rule=BUILDING_LIBRARY.find(row=>row[0]===key)!;
    const [,label,w,d,h,style]=rule;
    if(interior){
      const width=w/2,depth=d/2;
      const scenes={
        'modern-house':{p:v(-width*.87,198,depth*.91),t:v(-width*.45,100,depth*.32),light:'warm-residential'},
        'simple-house':{p:v(-width*.84,175,-depth*.24),t:v(-width*.55,105,-depth*.74),light:'warm-residential'},
        'two-storey-house':{p:v(width*.28,177,depth*.72),t:v(width*.79,102,depth*.31),light:'warm-residential'},
        school:{p:v(-width*.93,210,-depth*.74),t:v(-width*.46,114,-depth*.44),light:'classroom'},
        hospital:{p:v(760,170,-175),t:v(875,105,-570),light:'clinical'},
        office:{p:v(width*.28,184,depth*.80),t:v(width*.70,120,depth*.19),light:'window-white'},
        minimarket:{p:v(-width*.28,186,depth*.73),t:v(-width*.82,117,depth*.17),light:'retail'},
        hotel:{p:v(width*.26,191,depth*.34),t:v(width*.66,113,depth*.82),light:'warm-residential'},
        restaurant:{p:v(-width*.28,181,depth*.84),t:v(-width*.70,110,depth*.26),light:'warm-residential'},
      }[key as string]??{p:v(width*.31,181,depth*.72),t:v(width*.79,100,depth*.27),light:'window-white'};
      const roomName=({'modern-house':'Ruang tamu','simple-house':'Kamar tidur','two-storey-house':'Dapur',
        school:'Ruang kelas',hospital:'Ruang pasien',office:'Ruang kantor',minimarket:'Minimarket',hotel:'Lobi hotel',restaurant:'Restoran'} as Record<string,string>)[key]??label;
      register('interior-'+key,roomName,'Interior',loc,framed(scenes.p,scenes.t,68,scenes.light));
      return;
    }
    const y=h*(style==='work'?385:305);
    register(key,label,'Bangunan',loc,framed(v(w*.68,Math.max(y*.96,570),d*.6+w*.76),v(0,y*.37,0),55,'morning-warm'));
  }
  function showcase(category:string,index:number,size:number,cutaway=false){
    const entries=WORLD_LIBRARY_PROPS.filter(p=>p.category===category).slice(index*size,(index+1)*size);
    if(!entries.length)return;
    const max=Math.max(...entries.map(item=>{
      const length=getResolvedPropDef(world,item.propId)!.dimensionsCm;
      return Math.max(length.x,length.z,length.y*.85);
    }));
    const id='review_'+category+'_'+index;
    const step=max*1.16,cols=Math.min(mode==='full'?2:4,entries.length),rows=Math.ceil(entries.length/cols);
    const spanX=step*cols,spanZ=step*rows,s=Math.max(spanX,spanZ);
    const location:WorldLocationDef={locationId:id,name:id,kind:'exterior',originCm:v(-s,0,-s),sizeCm:v(s*2,max*5,s*2),
      axes:{right:'+X',up:'+Y',forward:'+Z'},facingDeg:0,bounds:{minCm:v(-s,0,-s),maxCm:v(s,max*5,s)},
      floorLevelCm:0,wallThicknessCm:0,floorTextureKind:'concrete',palette:{floorHex:'#AAA8A0',groundHex:'#BAB6AD'},
      environment:{theme:'urban',finiteGround:true,fogRangeCm:[s*2,s*3.6]},lightingSpec:light('day-balanced')};
    const props:WorldPropInstance[]=entries.map((entry,i)=>({locationId:id,instanceId:id+'_'+entry.id,propId:entry.propId,
      positionCm:v(((i%cols)-(Math.min(cols,entries.length)-1)/2)*step,0,(Math.floor(i/cols)-(rows-1)/2)*step),
      rotationDeg:v(0,category==='vehicle'?(-28+(i%3)*16):0,0),
      initialState:cutaway?{custom:{cabinCutaway:true,steeringDeg:18,wheelSpinDeg:35}}:undefined}));
    world={...world,locations:[...world.locations,location],propInstances:[...world.propInstances,...props]};
    const labels={road:'Jalan',vehicle:'Kendaraan',vegetation:'Vegetasi',exterior:'Properti eksterior',interior:'Properti interior'} as Record<string,string>;
    register(category+'-'+index,cutaway?'Kabin, kursi dan kemudi':labels[category]+' '+(index+1),'Koleksi',location,
      framed(v(s*.09,s*(mode==='full'?1.19:.72),s*(mode==='full'?1.12:.60)),v(0,max*.10,0),mode==='full'?67:53,'day-balanced'));
  }
  if(mode==='full'){
    environment('urban');environment('countryside');environment('housing');building('restaurant',true);
    showcase('vehicle',0,4,true);environment('cloud-world');
  }else if(mode==='environments'){
    for(const [id] of ENVIRONMENT_LIBRARY)environment(id);
  }else if(mode==='buildings'){
    for(const [id] of BUILDING_LIBRARY)building(id);
  }else if(mode==='interiors'){
    for(const id of ['modern-house','simple-house','two-storey-house','school','office','hospital','hotel','restaurant','minimarket'] as const)building(id,true);
  }else if(mode==='facilities'){
    for(const [id] of FACILITY_LAYOUTS){
      const result=addFacilityLayout(world,id);world=result.world;
      register('site-'+id,result.location.name,'Kawasan',result.location,
        framed(v(-2180,2820,5050),v(0,130,-320),61,'morning-warm'));
    }
  }else{
    for(const category of ['road','vehicle','vegetation','exterior','interior']){
      const count=WORLD_LIBRARY_PROPS.filter(p=>p.category===category).length;
      for(let i=0;i<Math.ceil(count/12);i++)showcase(category,i,12);
    }
  }
  const story=frames.map((frame,index)=>({
    id:'scene_'+index,title:frame.label,locationId:frame.location.locationId,castIds:people.map(p=>p.castId),
    shots:[{id:frame.id,title:frame.label,durationSec:3,castRefs:people.map(p=>p.castId),
      castPlacements:people.map(p=>({castId:p.castId,visible:false,motionId:'idle',positionCm:v(0,0,0)})),
      cameraSpec:{shotType:'wide',moveType:'static',aspect:mode==='full'?9/16:16/10,verticalFovDeg:frame.view.fov,
        positionCm:frame.view.position,targetCm:frame.view.target},lightingSpec:light(frame.view.style??'day-balanced')}],
  }));
  return {
    story:{schema:'kiboverse-structured-storyboard-v2',episodeId:'p25b_final_review',episodeTitle:'P2.5B · World Library',genre:'Petualangan',
      cast:people,scenes:story,world},
    shots:frames.map((f,i)=>[f.id,i*3+1] as const),
    labels:Object.fromEntries(frames.map(f=>[f.id,f.label])),
  };
}
async function captureProductionWorld(mode:string,selected:string[]=[]){
  const {story,shots,labels}=fixture(mode);
  const result=await captureWorldStoryboard(story,shots,selected,mode==='full'?undefined:{width:576,height:360});
  return {...result,labels};
}
if(typeof window!=='undefined')Object.assign(window,{captureProductionWorld});

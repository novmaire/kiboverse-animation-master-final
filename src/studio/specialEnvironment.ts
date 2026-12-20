import type {EpisodeWorldState,Vec3Cm,WorldLocationDef,WorldModule,WorldPropInstance} from '../types/productionLayout';
import {SPECIAL_ENVIRONMENTS,type SpecialEnvironmentId} from './fantasyCatalog';
import {addSmartWorld} from './smartWorldPresets';
import {xyz as v} from './worldExtensionGeometry';

export function addSpecialEnvironment(world:EpisodeWorldState,key:SpecialEnvironmentId){
  const [,name,template]=SPECIAL_ENVIRONMENTS.find(row=>row[0]===key)!;
  const generated=addSmartWorld(world,template);
  const source=generated.location;
  const id=source.locationId;
  const underground=key==='cave'||key==='underworld';
  const space=key==='outer-space';
  const modules:WorldModule[]=[...(key==='desert'||space?[]:source.modules??[])];
  const props:WorldPropInstance[]=key==='desert'||space?[]:generated.world.propInstances.filter(p=>p.locationId===id);
  const size=key==='desert'||key==='snow-country'?3800:space?4500:3200;
  const bounds=size*.5;
  const walkable=space?[]:[...(source.walkableAreas??[])];
  const box=(kind:WorldModule['kind'],role:WorldModule['role'],material:WorldModule['material'],colorHex:string,
    centerCm:Vec3Cm,sizeCm:Vec3Cm,solid=false,yaw=0)=>modules.push({id:id+'_special_'+modules.length,kind,role,material,colorHex,
      centerCm,sizeCm,solid,rotationDeg:v(0,yaw,0)});
  const prop=(propId:string,x:number,z:number,y=0,scale=1)=>props.push({instanceId:id+'_set_dressing_'+props.length,locationId:id,
    propId,positionCm:v(x,y,z),rotationDeg:v(0,(props.length*39)%360,0),scale:v(scale,scale,scale)});
  const surface=(x:number,z:number,w:number,d:number,y:number,material:WorldModule['material'],color:string)=>{
    box('box','floor',material,color,v(x,y-6,z),v(w,12,d),true);
    walkable.push({id:id+'_floor_'+walkable.length,minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,yCm:y});
  };
  if(key==='desert'){
    surface(0,0,287,3000,3,'soil','#A78B5D');
    for(const side of [-1,1])for(let i=0;i<7;i++){
      const z=-1660+i*485, x=side*(960+(i%3)*255);
      box('rock','terrain','soil',i%2?'#CDA971':'#D4B886',v(x,62,z),v(1110,360+(i%3)*110,990),false,i*14);
      if(i%2)prop('p25b_cactus',side*(416+i*74),z+131,0,1+i*.07);
      else prop('p25b_dune-grass',side*(335+i*95),z+160);
    }
    surface(-708,250,690,596,3,'stone','#ADA184');
    box('cylinder','detail','water','#75AAB2',v(-701,6,231),v(432,6,432));
    for(const [x,z] of [[-945,37],[-1015,380],[-548,499],[-979,534]])prop('p25b_palm',x,z);
    prop('p25bx_rock-set',-1011,37);prop('p25b_signboard',224,437);
  }else if(key==='snow-country'){
    for(const side of [-1,1])for(let i=0;i<6;i++){
      const z=-1400+i*525,x=side*(650+(i%3)*219);
      box('rock','terrain','stone','#9CADB6',v(x,101,z),v(692,392+(i%4)*92,654),false,i*17);
      box('rock','terrain','concrete','#E1E9ED',v(x,203,z+21),v(562,301+(i%4)*79,523),false,i*17);
      prop('p25b_spruce',side*(440+(i%2)*140),z+155,0,1.03);
    }
    surface(753,702,650,634,6,'water','#9BC6D8');
    surface(0,0,282,2900,4,'concrete','#BCCACE');
    prop('p25b_bench',216,928);prop('prop_street_lamp',246,620);
    prop('p25b_signboard',221,-1090);
  }else if(underground){
    surface(0,0,key==='cave'?256:448,2790,4,'stone',key==='cave'?'#969092':'#8E969C');
    for(const side of [-1,1])for(let i=0;i<7;i++){
      const z=-1389+i*438,x=side*(key==='cave'?544:661);
      if(key==='cave'){
        box('rock','terrain',i%2?'glass':'stone',i%2?'#7AB9C5':'#737483',v(x,117+(i%3)*46,z),
          v(171,322+(i%3)*100,161),false,i*37);
        box('rock','terrain','stone','#6B6A7A',v(x*1.78,138,z),v(671,555,711),false,i*12);
      }else{
        box('box','pillar','metal','#748185',v(x,181,z),v(88,364,78),true);
        box('box','ceiling','metal','#78898C',v(0,388,z),v(1515,57,65),true);
        box('box','detail','plastic',i%2?'#E5C185':'#A9CFD1',v(side*408,275,z),v(138,16,17));
      }
      if(i%2)prop(key==='cave'?'p25b_fern':'p25bx_utility-pole',side*421,z,0,key==='cave'?1.15:.48);
      else prop('p25bx_rock-set',side*433,z+63,0,.68);
    }
    if(key==='underworld'){
      for(const x of [-98,98])box('box','detail','metal','#9CA8AC',v(x,8,-360),v(8,8,1820));
      prop('p25b_market-crate',351,980);prop('p25b_signboard',-368,780);prop('prop_street_lamp',306,-1140,0,.67);
    }else{
      box('box','detail','water','#5696A4',v(-355,3,-148),v(266,7,1542));
      prop('p25bx_rock-set',438,960);prop('p25b_signboard',-324,987);
    }
  }else if(space){
    box('rock','terrain','stone','#7C8089',v(0,-320,0),v(2090,720,1490),false,17);
    surface(0,0,1030,1000,0,'metal','#9DABB5');
    surface(0,-720,290,620,0,'metal','#A2B0B9');
    box('rock','terrain','stone','#879194',v(0,-220,-1230),v(874,450,772),false,37);
    surface(0,-1200,630,580,0,'metal','#869CA6');
    for(const side of [-1,1]){
      box('box','pillar','metal','#A0AEB4',v(side*306,140,-124),v(28,278,28),true);
      box('box','roof','metal','#617A8F',v(side*285,278,-128),v(441,25,374));
      for(let i=0;i<4;i++)box('box','detail','glass','#5A8DB4',v(side*(202+i*56),294,-126),v(47,5,349));
      prop('p25b_planter',side*330,275,0,.9);
      prop('p25bx_power-line',side*298,-141,153,.7);
      prop('prop_street_lamp',side*365,344,0,.65);
    }
    for(let i=0;i<15;i++){
      const a=i*2.399963,r=1350+(i%4)*610;
      box('rock','terrain','stone',i%2?'#8794A0':'#777D8B',v(Math.sin(a)*r,-206+(i%6)*193,Math.cos(a)*r),
        v(133+(i%4)*96,125+i%5*52,163+i%5*65),false,i*31);
    }
    for(let i=0;i<36;i++){
      const a=i*2.399963;
      box('cloud','detail','cloud','#C4D5EB',v(Math.sin(a)*5420,180+(i%10)*370,Math.cos(a)*5420),v(12,12,12));
    }
    box('cloud','detail','cloud','#738DB8',v(3000,1600,-5100),v(1500,1500,1500));
  }else{
    for(const [x,y,z] of [[-870,80,-675],[861,76,-689],[37,146,-1329]]){
      box('rock','terrain','stone','#8A779F',v(x,y-157,z),v(650,440,568),false,26);
      surface(x,z,437,312,y,'stone','#B7A0B9');
      for(let i=0;i<3;i++)box('rock','detail','glass',i%2?'#B08FC8':'#87B5C8',v(x-94+i*98,y+82,z-75),v(84,188,85),false,i*27);
    }
    surface(0,-502,191,652,24,'stone','#AF94B5');
    surface(-442,-413,715,115,54,'stone','#A08DAB');
    surface(433,-430,732,115,54,'stone','#9F8BAC');
    for(const side of [-1,1])for(let i=0;i<5;i++)box('rock','detail','glass','#AD95C8',
      v(side*(428+(i%3)*119),60+i*48,-400-i*132),v(55,101,55),false,i*32);
    prop('p25b_lavender',-272,81);prop('p25b_wildflowers',293,130);
  }
  const palette=key==='desert'?{skyHex:'#AABCC6',floorHex:'#CFB481',groundHex:'#C5A978',fogHex:'#D9C9A8'}:
    key==='snow-country'?{skyHex:'#A9C6D9',floorHex:'#DEE7EA',groundHex:'#E2ECF0',fogHex:'#C8DAE5'}:
      key==='cave'?{skyHex:'#252638',floorHex:'#5F5D70',groundHex:'#555469',fogHex:'#4D5169'}:
        key==='underworld'?{skyHex:'#2D3946',floorHex:'#666E73',groundHex:'#59656C',fogHex:'#566575'}:
          space?{skyHex:'#121B31',floorHex:'#606C7F',groundHex:'#121B31',fogHex:'#263752'}:
            {skyHex:'#82769D',floorHex:'#9290A3',groundHex:'#877596',fogHex:'#A29EBB'};
  const environment:WorldLocationDef['environment']={...source.environment,
    theme:space?'sky':key==='anomaly-world'?'fantasy':underground?'underground':key==='snow-country'?'mountain':'rural',
    fogRangeCm:space?[2000,12800]:underground?[650,4200]:[3200,11800],
    hideBaseFloor:space||key==='anomaly-world',finiteGround:space||key==='anomaly-world'};
  const cameraY=space?790:underground?320:key==='anomaly-world'?691:610;
  const loc:WorldLocationDef={...source,locationId:id,name,modules,walkableAreas:walkable,palette,environment,
    originCm:v(-bounds,0,-bounds),sizeCm:v(size,1940,size),
    bounds:{minCm:v(-bounds,-430,-bounds),maxCm:v(bounds,1940,bounds)},
    floorTextureKind:key==='desert'?'concrete':key==='snow-country'?'concrete':source.floorTextureKind,
    productionRoutes:[{id:id+'_path',kind:'pedestrian',label:'Jalur utama',
      pointsCm:space?[v(0,0,354),v(0,0,-415),v(0,0,-908),v(0,0,-1230)]:
        key==='anomaly-world'?[v(0,0,230),v(0,0,-230),v(0,24,-530)]:[v(0,4,1070),v(0,4,0),v(0,4,-1070)]}],
    cameraAnchors:[
      {anchorId:id+'_establishing',label:'Lokasi · establishing',positionCm:v(1230,cameraY,2350),targetCm:v(550,280,580),verticalFovDeg:58},
      {anchorId:id+'_path',label:'Jalur · full',positionCm:v(128,244,865),targetCm:v(-6,71,-155)},
    ]};
  return {location:loc,world:{...generated.world,locations:generated.world.locations.map(l=>l.locationId===id?loc:l),
    propInstances:[...world.propInstances,...props]}};
}

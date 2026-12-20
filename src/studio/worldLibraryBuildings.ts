import type {EpisodeWorldState, WorldLocationDef, WorldModule, WorldPropInstance} from '../types/productionLayout';
import {entry,windowAt,wall,type BoxWriter} from './smartWorldPresets';
import {v} from './worldLibraryProps';

export const BUILDING_LIBRARY=[
  ['simple-house','Rumah sederhana',900,620,1,'home','#DFC8A5','#596766'],
  ['modern-house','Rumah modern',1230,760,1,'modern','#DDD9CE','#465764'],
  ['two-storey-house','Rumah dua lantai',1120,790,2,'home','#DBC6AF','#485966'],
  ['apartment','Apartemen',1900,1220,4,'residence','#C4B6A4','#657586'],
  ['school','Sekolah',2800,1480,2,'education','#DBBD9D','#834E45'],
  ['university','Universitas',3100,1850,3,'education','#CDB6A2','#666A72'],
  ['hospital','Rumah sakit',3000,1820,3,'medical','#D6DCD6','#547D91'],
  ['clinic','Klinik',1060,705,1,'medical','#C9DBD7','#64887D'],
  ['office','Kantor',1950,1370,3,'modern','#BBBFC2','#4E6F83'],
  ['government','Gedung pemerintahan',2660,1340,2,'civic','#E3C8A7','#66685D'],
  ['police','Kantor polisi',1570,1120,2,'civic','#BEC5C2','#3B536B'],
  ['minimarket','Minimarket',1340,920,1,'market','#E4D0AE','#A76549'],
  ['supermarket','Supermarket',2560,1450,1,'market','#D5BA94','#63837B'],
  ['mall','Mal',3480,1990,3,'market','#DECAB6','#88736D'],
  ['restaurant','Restoran',1570,960,1,'dining','#DBB599','#905E4D'],
  ['cafe','Kafe',960,670,1,'dining','#BFA189','#6A5D4E'],
  ['hotel','Hotel',2320,1370,4,'residence','#DAC1AC','#6A7280'],
  ['bank','Bank',1690,1090,2,'civic','#BEBCAD','#746F5B'],
  ['warehouse','Gudang',2000,1370,1,'work','#B6B9B0','#54656A'],
  ['factory','Pabrik',2870,1780,2,'work','#B8ADA2','#6F5751'],
] as const;
export type BuildingKey=typeof BUILDING_LIBRARY[number][0];
const warm='#AB825E',silver='#89999C',ivory='#ECE2CF';

export function addLibraryBuilding(world:EpisodeWorldState,key:BuildingKey){
  const [code,name,width,depth,floors,style,plaster,trim]=BUILDING_LIBRARY.find(d=>d[0]===key)!;
  let n=1;
  while(world.locations.some(l=>l.locationId===`lib_${code}_${n}`))n++;
  const id=`lib_${code}_${n}`,W=width/2,D=depth/2,H=style==='work'?385:305;
  const moduleList:WorldModule[]=[];
  const suffix=(s:string)=>id+'_'+s;
  const box:BoxWriter=(role,material,colorHex,centerCm,sizeCm,solid,rotationDeg)=>{
    moduleList.push({id:suffix('m'+moduleList.length),kind:'box',role,material,colorHex,centerCm,sizeCm,solid,rotationDeg});
  };
  const props:WorldPropInstance[]=[];
  const prop=(propId:string,x:number,z:number,y=0,yaw=0,variant?:string)=>props.push({
    instanceId:suffix('p'+props.length),locationId:id,propId,positionCm:v(x,y,z),rotationDeg:v(0,yaw,0),
    colorOverrideHex:variant,
  });
  const home=style==='home'||key==='modern-house';
  const front=D+15, doorWidth=home?104:style==='work'?235:158;
  const clearPath=home?123:184;
  const levelY=floors*H;
  const backLanding=-D+92, frontLanding=D-92;
  const flightWidth=124, laneSpace=146;
  const loc:WorldLocationDef={
    locationId:id,name,kind:'hybrid',originCm:v(-W-650,0,-D-650),
    sizeCm:v(width+1390,levelY+340,depth+1500),axes:{right:'+X',up:'+Y',forward:'+Z'},
    facingDeg:0,bounds:{minCm:v(-W-650,-35,-D-650),maxCm:v(W+740,levelY+340,D+850)},
    floorLevelCm:0,wallThicknessCm:0,hasCeiling:false,floorTextureKind:'grass',
    modules:moduleList,walkableAreas:[],stairs:[],zones:[],
    environment:{theme:home?'rural':'urban'},palette:{floorHex:'#81946B',groundHex:'#8E9D75'},
    defaultLightingProfileId:'siang_outdoor',
  };
  box('foundation','concrete','#A7A297',v(0,-11,0),v(width+30,22,depth+30));
  const ft=style==='work'?'concrete':home||style==='dining'?'wood':'concrete';
  for(let floor=0;floor<floors;floor++){
    const y=floor*H, ht=H-18;
    // Keep the finished ground floor clear of the terrain and foundation top at Y=0.
    const finish=floor===0?1.2:0;
    box('ceiling','plaster','#E5DFD1',v(0,y+H-9,7.5),v(width,18,depth+15),true);
    for(const x of [-W*.57,W*.57]){
      box('detail','plastic','#E6E1CF',v(x,y+H-19,-D*.41),v(104,4,26));
      box('detail','metal',trim,v(x,y+H-18,0),v(84,4,23));
    }
    box('floor',ft,floor===0&&home?'#B89169':'#BDB6A8',v(0,y-7+finish*.5,0),v(width,14+finish,depth),floor>0);
    loc.walkableAreas!.push({id:suffix('level'+floor),label:'Lantai '+(floor+1),minX:-W,maxX:W,minZ:-D,maxZ:D,yCm:y});
    const windows=Math.max(2,Math.round(width/(home?410:style==='work'?640:458)));
    const centers=Array.from({length:windows},(_,i)=>-W+(i+.5)*width/windows);
    const windowSpan=Math.min(style==='modern'?259:style==='market'?242:180,width/windows-32);
    const frontage=centers.filter(c=>floor>0||Math.abs(c)>doorWidth/2+windowSpan/2+22)
      .map(c=>windowAt(c,windowSpan,style==='market'?47:83,style==='work'?297:239));
    if(floor===0)frontage.push(entry(0,doorWidth));
    wall(box,'x',-W,W,front,y,ht,frontage,plaster);
    const rear=centers.filter(c=>floor>0||Math.abs(c)>windowSpan/2+75).map(c=>windowAt(c,windowSpan));
    if(floor===0)rear.push(entry(0,106));
    wall(box,'x',-W,W,-D,y,ht,rear,plaster);
    const sideCount=Math.max(2,Math.round(depth/500));
    const sideWindows=Array.from({length:sideCount},(_,i)=>-D+(i+.5)*depth/sideCount);
    wall(box,'z',-D,front,-W,y,ht,sideWindows.map(c=>windowAt(c,144)),plaster);
    const serviceZ=floor%2===1?frontLanding:backLanding;
    const service=sideWindows.filter(z=>floor===0||Math.abs(z-serviceZ)>139).map(c=>windowAt(c,134));
    if(floor>0)service.push(entry(serviceZ,112));
    wall(box,'z',-D,front,W,y,ht,service,plaster);

    // Cornice, plinth and corner pilasters wrap the full perimeter.
    for(const z of [-D,front]){
      box('facade','concrete',trim,v(0,y+ht+8,z),v(width+38,16,32));
      for(const x of [-W+18,W-18])box('facade','plaster',ivory,v(x,y+ht/2,z),v(24,ht,28));
    }
    for(const x of [-W,W]){
      box('facade','concrete',trim,v(x,y+ht+8,7.5),v(31,16,depth+15));
      box('detail','metal',trim,v(x+Math.sign(x)*14,y+ht/2,-D+36),v(6,ht,8));
    }

    const hallZ=-D*.15;
    const internalWallHeight=style==='work'?Math.min(245,ht):ht;
    wall(box,'x',-W,-clearPath,hallZ,y,internalWallHeight,[entry(-W*.58)],'#DED5C5');
    wall(box,'x',clearPath,W,hallZ,y,internalWallHeight,[entry(W*.58)],'#DED5C5');
    wall(box,'z',-D,hallZ-15,-clearPath,y,internalWallHeight,[entry(-D*.55)],'#DED5C5');
    wall(box,'z',-D,hallZ-15,clearPath,y,internalWallHeight,[entry(-D*.55)],'#DED5C5');
  }
  // Separate stair lanes give each level distinct walkable support in X/Z.
  for(let floor=1;floor<floors;floor++){
    const forward=floor%2===1, y0=(floor-1)*H,y1=floor*H;
    const minX=W+70+(floor-1)*laneSpace,maxX=minX+flightWidth;
    const z0=backLanding+27,z1=frontLanding-27;
    const end=forward?z1:z0;
    loc.stairs!.push({stairId:suffix('stair'+floor),minX,maxX,minZ:z0,maxZ:z1,startYCm:y0,endYCm:y1,
      stepCount:Math.ceil(H/18),direction:forward?'north':'south',colorHex:'#9E9B91'});
    const landingEnd=floor+1<floors?maxX+laneSpace+12:maxX+13;
    const lowZ=forward?end-6:end-96,highZ=forward?end+96:end+6;
    box('balcony','concrete','#A5A5A2',v((W+landingEnd)/2,y1-8,(lowZ+highZ)/2),
      v(landingEnd-W+8,16,highZ-lowZ),true);
    loc.walkableAreas!.push({id:suffix('landing'+floor),minX:W-5,maxX:landingEnd,minZ:lowZ,maxZ:highZ,yCm:y1});
    const railZ=forward?highZ-3:lowZ+3;
    box('balcony','metal',trim,v((W+landingEnd)/2,y1+94,railZ),v(landingEnd-W,7,8));
    for(let x=W+18;x<landingEnd;x+=75){
      box('balcony','metal',trim,v(x,y1+47,railZ),v(6,95,6));
    }
    const rise=y1-y0, run=z1-z0, angle=Math.atan2(rise,run)*180/Math.PI;
    for(const x of [minX,maxX]){
      box('balcony','metal',trim,v(x,y0+rise/2+94,(z0+z1)/2),v(7,7,Math.hypot(rise,run)),
        false,v(forward?-angle:angle,0,0));
      for(const t of [0,.33,.66,1]){
        box('balcony','metal',trim,v(x,y0+rise*t+47,forward?z0+run*t:z1-run*t),v(6,94,6));
      }
    }
  }
  const gable=style==='home'||style==='education'||style==='work';
  if(gable){
    const rh=home?125:style==='work'?139:155;
    moduleList.push({id:suffix('gable'),kind:'wedge',role:'roof',material:'metal',colorHex:trim,
      centerCm:v(0,levelY+rh/2-6,4),sizeCm:v(width+105,rh,depth+108)});
    if(home)box('roof','plaster',plaster,v(W*.55,levelY+96,-D*.18),v(56,198,66));
  }else{
    box('roof','metal',trim,v(0,levelY+13,0),v(width+61,27,depth+74));
    for(const x of [-W,W])box('roof','concrete',plaster,v(x,levelY+37,5),v(16,51,depth+30));
    for(const z of [-D-6,front+6])box('roof','concrete',plaster,v(0,levelY+37,z),v(width+16,51,16));
    for(const x of [-W*.52,W*.52]){
      box('roof','metal',silver,v(x,levelY+44,D*.38),v(81,40,69));
      box('roof','metal',trim,v(x,levelY+67,D*.38),v(89,10,76));
    }
    if(style==='medical')box('roof','concrete',silver,v(W*.45,levelY+66,-D*.23),v(width*.25,120,depth*.31));
  }
  const awning=style==='market'||style==='dining';
  const pillar=style==='civic'||style==='education'||style==='medical';
  const span=Math.min(width-76,pillar?width*.58:home?420:width*.54);
  if(awning){
    for(let i=0;i<9;i++)box('roof','fabric',i%2?ivory:trim,v(-span/2+(i+.5)*span/9,239,front+81),
      v(span/9+.3,17,157),false,v(8,0,0));
  }else{
    box('roof','metal',trim,v(0,250,front+68),v(span,18,137));
    for(const x of pillar?[-span*.44,-span*.22,span*.22,span*.44]:[-span*.44,span*.44]){
      const size=pillar?35:23;
      box('pillar','concrete',ivory,v(x,121,front+111),v(size,242,size),true);
    }
  }
  if(!home){
    moduleList.push({id:suffix('sign'),kind:'box',role:'facade',material:'wood',colorHex:trim,
      centerCm:v(0,287,front+33),sizeCm:v(Math.min(span*.81,683),72,14),label:name.toUpperCase()});
  }
  if(style==='medical'){
    box('facade','plastic','#B54C46',v(W-edge(width),floors>1?H+123:164,front+18),v(30,114,10));
    box('facade','plastic','#B54C46',v(W-edge(width),floors>1?H+123:164,front+19),v(114,30,10));
  }
  if(style==='work'){
    for(const x of [-W*.82,W*.82])moduleList.push({id:suffix('vent'+x),kind:'cylinder',role:'roof',material:'metal',colorHex:trim,
      centerCm:v(x,levelY+116,-D*.65),sizeCm:v(62,215,62)});
  }
  box('floor','concrete','#CFC5B2',v(0,0,front+336),v(width+245,2,646));
  box('floor','concrete','#AAA59A',v(0,1,front+365),v(doorWidth+89,3,688));
  box('floor','concrete','#B6AA98',v(0,1,-D-114),v(184,4,228));
  box('roof','metal',trim,v(0,237,-D-45),v(168,14,100));
  const leaves=home?[1]:[-1,1];
  for(const side of leaves){
    prop('prop_door_interior',side*(doorWidth/2-4),front,0,side>0?0:180);
    const leaf=props.at(-1)!;
    leaf.initialState={openAngleDeg:82};
    leaf.scale=v((doorWidth/leaves.length-7)/90,1,1);
  }
  const room=style==='medical'?['p25b_hospital-bed','p25b_iv-stand','p25b_hospital-cart']:
    style==='education'?['prop_desk_wood','prop_chair_wood','p25b_whiteboard']:
    style==='market'?['p25b_display-shelf','p25b_reception','p25b_display-shelf']:
    style==='dining'?['p25b_dining-table','prop_chair_wood','p25b_kitchen']:
    home||style==='residence'?['prop_bed_single','prop_nightstand_wood','p25b_wardrobe']:
    style==='work'?['p25b_display-shelf','p25b_market-crate','p25b_market-crate']:
    ['p25b_desk','p25b_filing','p25b_bookshelf'];
  const validRoom=room.map(i=>i==='p25b_desk'?'prop_desk_wood':i);
  for(const side of [-1,1]){
    const x=side*W*.59;
    if(style!=='education'||side>0){
      prop(validRoom[0],x,-D*.52,0,0);
      prop(validRoom[1],x+side*118,-D*.51,0,90);
      prop(validRoom[2],x,-D+38,0,0);
    }
    if(style!=='dining')prop(style==='medical'?'p25b_reception':style==='market'?'p25b_display-shelf':'p25b_sofa',
      x,D*.42,0,side*90);
    prop('p25b_planter',side*(W+52),front+162);
  }
  for(let floor=1;floor<floors;floor++){
    for(const side of [-1,1]){
      const x=side*W*.56;
      prop(validRoom[0],x,-D*.48,floor*H);
      prop(validRoom[1],x+side*Math.min(112,W*.18),-D*.68,floor*H,90);
      prop('p25b_sofa',x,D*.31,floor*H,side*90);
    }
  }
  if(style!=='dining'&&style!=='market')prop('p25b_coffee-table',home?-W*.43:W*.43,D*.42,0,90);
  if(style==='medical')prop('p25b_ambulance',-W*.61,front+302,0,90);
  if(key==='police')prop('p25b_patrol',-W*.58,front+268,0,90);
  if(style==='education')for(let j=0;j<4;j++){
    prop('prop_desk_wood',-W*.52+j*118,-43);
    prop('prop_chair_wood',-W*.52+j*118,39,0,180);
  }
  const furniture=(asset:string,x:number,z:number,y=0,yaw=0)=>prop(asset,x,z,y,yaw);
  const usableX=W-110, backZ=-D+82;
  if(home||style==='residence'){
    furniture('p25b_rug',-W*.58,D*.60);
    furniture('p25b_television',-usableX,D*.41,0,90);
    furniture('p25b_lamp-floor',-usableX,D*.78);
    if(key!=='hotel')for(const [asset,z] of [['p25b_kitchen',D*.08],['p25b_sink',D*.42],['p25b_stove',D*.67]] as const){
      furniture(asset,usableX,z,0,-90);
    }
    if(style==='residence'){
      furniture('p25b_reception',W*.45,D*.70,0,180);
      furniture('p25b_planter',W*.24,D*.65);
      furniture('p25b_lamp-floor',W*.77,D*.70);
    }
  }else if(style==='education'){
    furniture('p25b_teacher-desk',-W*.69,backZ+112,0,180);
    furniture('p25b_whiteboard',-W*.67,backZ-48);
    for(const z of [-D*.62,-D*.38])for(const x of [-W*.75,-W*.59,-W*.43]){
      furniture('prop_desk_wood',x,z,0,180);
      furniture('prop_chair_wood',x,z+72,0,180);
    }
    furniture('p25b_bookshelf',usableX,-D*.34,0,-90);
    for(const x of [W*.44,W*.62,W*.80]){
      furniture('prop_desk_wood',x,D*.56);
      furniture('prop_chair_wood',x,D*.56+83,0,180);
    }
  }else if(style==='medical'){
    furniture('p25b_curtain',usableX,backZ+130,0,90);
    furniture('p25b_sink',-usableX,-D*.29,0,90);
    furniture('p25b_bench',W*.67,D*.77,0,180);
    furniture('p25b_hospital-cart',W*.77,-D*.71);
  }else if(style==='market'||style==='work'){
    for(const z of [D*.16,D*.55]){
      furniture('p25b_display-shelf',-usableX,z,0,90);
      if(style==='market')furniture('p25b_display-shelf',usableX,z,0,-90);
      else furniture('p25b_market-crate',usableX,z);
    }
    if(style==='market')furniture('p25b_fridge',usableX,backZ,0,-90);
  }else if(style==='dining'){
    furniture('p25b_sink',usableX,backZ+48,0,-90);
    furniture('p25b_stove',usableX,backZ+158,0,-90);
    for(const z of [D*.20,D*.68]){
      furniture('p25b_dining-table',-W*.57,z);
      for(const side of [-1,1])furniture('prop_chair_wood',-W*.57,z+side*75,0,side===1?180:0);
    }
  }else {
    for(const side of [-1,1]){
      furniture('prop_desk_wood',side*W*.61,D*.18);
      furniture('p25b_computer',side*W*.61,D*.18,79,180);
      furniture('p25b_office-chair',side*W*.61,D*.18+87,0,180);
    }
    furniture('p25b_filing',usableX,-D*.69,0,-90);
  }
  prop('prop_tree_stylized',-W-238,front+50,0,24,undefined);
  prop('prop_street_lamp',W+95,front+310);
  loc.zones!.push({zoneId:suffix('lobby'),name:'Lobi dan sirkulasi',kind:'route',minCm:v(-clearPath,0,-D+110),maxCm:v(clearPath,levelY,front+480)});
  loc.cameraAnchors=[
    {anchorId:suffix('establishing'),label:'Fasad · establishing',positionCm:v(W*.94,levelY*.54+245,front+width*1.04),targetCm:v(0,levelY*.44,front)},
    {anchorId:suffix('wide'),label:'Lobi · interior',positionCm:v(W*.55,186,D-83),targetCm:v(W*.31,111,-D*.30)},
  ];
  return {location:loc,world:{...world,defaultLocationId:world.defaultLocationId??id,locations:[...world.locations,loc],
    propInstances:[...world.propInstances,...props]}};
}

function edge(width:number){return Math.max(90,width*.13);}

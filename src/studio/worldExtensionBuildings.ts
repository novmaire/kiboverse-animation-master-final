import type {EpisodeWorldState,Vec3Cm,WorldLocationDef,WorldModule,WorldPropInstance} from '../types/productionLayout';
import {entry,windowAt,wall,type BoxWriter} from './smartWorldPresets';
import {xyz} from './worldExtensionGeometry';

export const EXTENSION_BUILDINGS=[
  ['skyscraper','Gedung pencakar langit',2110,1560,10,332,'#869DA8','#426175','Kantor bertingkat dan skyline perkotaan'],
  ['country-house','Rumah pedesaan',1000,750,1,293,'#D6C1A2','#755846','Rumah beranda, dapur dan kamar di pedesaan'],
  ['traditional-market','Pasar tradisional',2600,1590,1,350,'#D2B88F','#8F6353','Los perdagangan, lorong pasar dan akses pemasok'],
  ['railway-station','Stasiun kereta',2840,1510,1,391,'#D2C7AF','#4D7478','Peron, loket tiket, ruang tunggu, dan rel'],
  ['bus-terminal','Terminal bus',2560,1400,1,374,'#C5C5B7','#686D78','Hall transit dengan tiga teluk bus'],
  ['fuel-station','SPBU',1240,835,1,315,'#DAD6C9','#AC6354','Pompa bahan bakar, kanopi dan toko kecil'],
  ['airport','Bandara',3610,2010,1,485,'#BAC9C9','#517381','Terminal check-in, area bagasi dan apron'],
  ['cinema','Bioskop',2400,1660,1,448,'#B9AAA0','#664D60','Lobi tiket dan auditorium dengan layar dan kursi'],
] as const;
export type ExtensionBuildingKey=typeof EXTENSION_BUILDINGS[number][0];
export type TowerOptions={floors:number;storeyHeightCm:number;facade:'glass'|'stone'|'bronze'};
const light='#E6DFCF',dark='#45505B',metal='#929BA1',floorColor='#B7AA95';

export function addExtensionBuilding(world:EpisodeWorldState,key:ExtensionBuildingKey,options?:TowerOptions){
  const [,label,width,depth,defaultFloors,defaultHeight,defaultWall,defaultTrim]=EXTENSION_BUILDINGS.find(item=>item[0]===key)!;
  const tower=key==='skyscraper',country=key==='country-house',station=key==='railway-station';
  const bus=key==='bus-terminal',fuel=key==='fuel-station',airport=key==='airport',cinema=key==='cinema',market=key==='traditional-market';
  const floors=tower&&options&&Number.isFinite(options.floors)?Math.min(16,Math.max(6,Math.round(options.floors))):defaultFloors;
  const H=tower&&options&&Number.isFinite(options.storeyHeightCm)?Math.min(420,Math.max(305,options.storeyHeightCm)):defaultHeight;
  const facade=options?.facade??'glass';
  const wallColor=tower&&facade==='stone'?'#B0AAA0':tower&&facade==='bronze'?'#9A8371':defaultWall;
  const trim=tower&&facade==='stone'?'#5C6370':tower&&facade==='bronze'?'#67544C':defaultTrim;
  let ordinal=1;
  while(world.locations.some(l=>l.locationId===`lib_${key}_${ordinal}`))ordinal++;
  const id=`lib_${key}_${ordinal}`,W=width/2,D=depth/2,peak=floors*H,front=D;
  const modules:WorldModule[]=[],props:WorldPropInstance[]=[];
  const box:BoxWriter=(role,material,colorHex,centerCm,sizeCm,solid,rotationDeg)=>{
    modules.push({id:id+'_m_'+modules.length,kind:'box',role,material,colorHex,centerCm,sizeCm,solid,rotationDeg});
  };
  const form=(kind:WorldModule['kind'],role:WorldModule['role'],material:WorldModule['material'],colorHex:string,
    centerCm:Vec3Cm,sizeCm:Vec3Cm)=>modules.push({id:id+'_m_'+modules.length,kind,role,material,colorHex,centerCm,sizeCm});
  const prop=(propId:string,x:number,z:number,y=0,yaw=0)=>props.push({
    instanceId:id+'_p_'+props.length,locationId:id,propId,positionCm:xyz(x,y,z),rotationDeg:xyz(0,yaw,0),
  });
  const forecourt=fuel?1350:airport?1450:bus?1190:720,rear=station?1500:airport?920:630;
  const margin=tower?700:550;
  const origin=xyz(-W-margin,0,-D-rear);
  const loc:WorldLocationDef={locationId:id,name:label,kind:'hybrid',originCm:origin,
    sizeCm:xyz(width+margin*2,peak+520,depth+forecourt+rear),
    bounds:{minCm:xyz(origin.x,-30,origin.z),maxCm:xyz(W+margin,peak+520,D+forecourt)},
    axes:{right:'+X',up:'+Y',forward:'+Z'},facingDeg:0,floorLevelCm:0,wallThicknessCm:0,hasCeiling:false,
    floorTextureKind:'grass',environment:{theme:country?'rural':'urban'},
    palette:{floorHex:country?'#8D9B73':'#8A9690',groundHex:'#909C83'},defaultLightingProfileId:'siang_outdoor',
    modules,zones:[],stairs:[],walkableAreas:[],productionRoutes:[],
  };
  const surface=(x:number,z:number,w:number,d:number,y:number,material:WorldModule['material']='concrete',color=floorColor)=>{
    box('floor',material,color,xyz(x,y-5,z),xyz(w,10,d),y>12);
    loc.walkableAreas!.push({id:id+'_walk_'+loc.walkableAreas!.length,minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,yCm:y});
  };
  const doorWidth=country?112:tower?166:218;
  const zA=-D+145,zB=D-145;
  for(let floor=0;floor<floors;floor++){
    const y=floor*H,head=H-16;
    surface(0,0,width,depth,y===0?1.4:y,country?'wood':'concrete',floorColor);
    box('ceiling','plaster',light,xyz(0,y+head+6,0),xyz(width,14,depth),true);
    const n=tower?6:country?2:Math.max(3,Math.round(width/498));
    const openings=Array.from({length:n},(_,i)=>-W+(i+.5)*width/n);
    const glassWidth=tower?(facade==='glass'?Math.min(275,width/n-33):facade==='bronze'?148:111):Math.min(country?161:231,width/n-44);
    const frontWindows=openings.filter(x=>floor>0||Math.abs(x)>doorWidth*.5+glassWidth*.5+23)
      .map(x=>windowAt(x,glassWidth,tower?53:78,tower?head-24:Math.min(270,head-24)));
    wall(box,'x',-W,W,front,y,head,[...frontWindows,...(floor===0?[entry(0,doorWidth)]:[])],wallColor);
    wall(box,'x',-W,W,-D,y,head,[...frontWindows,...(floor===0?[entry(0,doorWidth)]:[])],wallColor);
    const windowDepth=Math.min(175,depth/4),landing=floor%2===1?zB:zA;
    const sideOpenings=[-.58,0,.58].map(t=>windowAt(t*D,windowDepth,85,tower?head-29:Math.min(245,head-29)));
    wall(box,'z',-D,D,-W,y,head,sideOpenings,wallColor);
    wall(box,'z',-D,D,W,y,head,[
      ...sideOpenings.filter(a=>!floor||Math.abs(a.at-landing)>windowDepth/2+88),
      ...(floor?[entry(landing,121)]:[]),
    ],wallColor);
    for(const z of [-D,D])box('facade','metal',trim,xyz(0,y+head+6,z),xyz(width+38,14,28));
    for(const x of [-W,W])box('facade','metal',trim,xyz(x,y+head+6,0),xyz(28,14,depth+35));
    const roomZ=country?-D*.12:-D*.20;
    const height=tower?head:Math.min(head,322);
    const wing=country?103:154;
    wall(box,'x',-W,-wing,roomZ,y,height,[entry(-W*.56,114)],'#D9CDBC');
    wall(box,'x',wing,W,roomZ,y,height,[entry(W*.55,115)],'#D9CDBC');
    if(tower||country){
      wall(box,'z',-D,roomZ,-wing,y,height,[entry(-D*.55,115)],'#D9CDBC');
      wall(box,'z',-D,roomZ,wing,y,height,[entry(-D*.55,115)],'#D9CDBC');
    }
    box('detail','plastic','#EFE3C4',xyz(-W*.49,y+head-4,D*.32),xyz(187,5,29));
    box('detail','plastic','#EFE3C4',xyz(W*.49,y+head-4,D*.32),xyz(187,5,29));
    if(floor>0){
      prop('prop_desk_wood',-W*.6,-D*.56,y);
      prop('p25b_computer',-W*.6,-D*.56,y+79);
      prop('p25b_office-chair',-W*.6,-D*.56+100,y,180);
      prop('p25b_sofa',W*.58,D*.41,y,-90);
      prop('p25b_bookshelf',W*.72,-D*.79,y);
    }
  }

  if(tower){
    // Dedicated exterior circulation with alternating stair runs and floor-level landings.
    for(let floor=1;floor<floors;floor++){
      const forward=floor%2===1,y0=(floor-1)*H,y1=floor*H;
      const minX=W+(forward?89:232),maxX=minX+126;
      const low=zA+26,high=zB-26,end=forward?high:low;
      const landingZ=forward?end+37:end-37;
      loc.stairs!.push({stairId:id+'_stair_'+floor,minX,maxX,minZ:low,maxZ:high,startYCm:y0,endYCm:y1,
        direction:forward?'north':'south',stepCount:Math.ceil(H/18),colorHex:'#7C8589'});
      surface(W+180,landingZ,376,132,y1,'concrete','#909B9B');
      const railZ=landingZ+(forward?61:-61);
      box('balcony','metal',trim,xyz(W+191,y1+86,railZ),xyz(365,7,7));
      for(const x of [W+33,W+116,W+209,W+287,W+362])box('balcony','metal',trim,xyz(x,y1+43,railZ),xyz(6,86,6));
      const tilt=Math.atan2(H,high-low)*180/Math.PI;
      for(const x of [minX,maxX]){
        box('balcony','metal',trim,xyz(x,y0+H/2+82,(high+low)/2),
          xyz(7,7,Math.hypot(H,high-low)),false,xyz(forward?-tilt:tilt,0,0));
        for(const n of [0,.34,.67,1])box('balcony','metal',trim,xyz(x,y0+H*n+41,forward?low+(high-low)*n:high-(high-low)*n),xyz(6,82,6));
      }
    }
    for(const x of [-W+31,-W*.5,W*.5,W-31]){
      for(const z of [-D,D])box('facade','metal',trim,xyz(x,peak/2,z),xyz(18,peak,29));
    }
    box('roof','concrete',trim,xyz(0,peak+23,0),xyz(width+44,43,depth+43));
    box('roof','metal',wallColor,xyz(0,peak+94,0),xyz(width*.69,103,depth*.65));
    box('roof','metal',trim,xyz(0,peak+159,0),xyz(width*.53,27,depth*.52));
    form('cylinder','roof','metal',metal,xyz(W*.1,peak+243,0),xyz(29,183,29));
    prop('p25bx_elevator',W*.69,-D*.64);
    prop('p25b_reception',-W*.52,D*.45);
    prop('p25b_sofa',W*.64,D*.49,0,-90);
  }else if(country||market||station){
    const h=country?152:market?112:142;
    form('wedge','roof',country?'wood':'metal',trim,xyz(0,peak+h*.49,0),xyz(width+106,h,depth+107));
    for(const x of [-W+15,W-15])box('roof','wood',trim,xyz(x,peak-2,0),xyz(32,23,depth+120));
  }else {
    box('roof','metal',trim,xyz(0,peak+13,0),xyz(width+91,28,depth+108));
    for(const x of [-W,W])box('roof','concrete',wallColor,xyz(x,peak+41,0),xyz(17,52,depth+78));
    for(const z of [-D,D])box('roof','concrete',wallColor,xyz(0,peak+42,z),xyz(width+70,54,17));
    for(const x of [-W*.46,W*.46])box('roof','metal',metal,xyz(x,peak+50,-D*.64),xyz(137,46,98));
  }

  const canopy=(x:number,z:number,w:number,d:number,y:number,color:string)=>{
    box('roof','metal',color,xyz(x,y,z),xyz(w,19,d));
    for(const sx of [-1,1])for(const sz of [-1,1]){
      box('pillar','concrete',light,xyz(x+sx*(w/2-26),y/2-5,z+sz*(d/2-22)),xyz(29,y-10,31),true);
    }
    box('facade','metal',trim,xyz(x,y-8,z+d/2),xyz(w,24,13));
  };
  const sign=(text:string,x:number,y:number,z:number,w:number)=>{
    modules.push({id:id+'_sign_'+modules.length,kind:'box',role:'facade',material:'wood',colorHex:trim,
      centerCm:xyz(x,y,z),sizeCm:xyz(w,57,13),label:text});
  };
  surface(0,D+142,width*.91,276,3);
  canopy(0,D+91,Math.min(width*.59,960),164,244,trim);
  if(!country)sign(label.toUpperCase(),0,284,D+26,Math.min(width*.44,831));
  const sides=country?[1]:[-1,1];
  for(const frontSide of [-1,1])for(const side of sides){
    prop('prop_door_interior',side*(doorWidth/2-4),frontSide*D,0,side===1?0:180);
    const instance=props.at(-1)!;
    instance.initialState={openAngleDeg:86};instance.scale=xyz((doorWidth/sides.length-8)/90,1,1);
  }

  if(country){
    surface(0,D+300,614,337,3,'soil','#AD9174');
    box('roof','plaster','#B6A391',xyz(W*.56,H+120,-D*.31),xyz(61,194,65));
    for(const x of [-W+50,W-50])box('facade','wood',trim,xyz(x,120,D+14),xyz(34,211,34));
    prop('p25b_sofa',-W*.62,D*.53,0,90);prop('p25b_coffee-table',-W*.35,D*.53,0,90);
    prop('p25bx_double-bed',-W*.57,-D*.62);prop('p25b_wardrobe',-W*.80,-D*.37,0,90);
    prop('p25b_kitchen',W*.75,-D*.54);prop('p25b_sink',W*.45,-D*.74);
    prop('prop_fence_segment',-W*.79,D+282);prop('prop_fence_segment',W*.79,D+282);
    prop('p25b_lavender',-W*.65,D+216);prop('p25b_oak',W+168,D+210);
  }else if(market){
    for(const side of [-1,1])for(const z of [-D*.61,D*.02,D*.57]){
      prop('p25b_kiosk',side*W*.63,z,0,side===1?-90:90);
      prop('p25b_market-crate',side*W*.48,z+106);
    }
    for(const x of [-W*.68,W*.68])canopy(x,D+224,486,304,268,x<0?'#A96F51':'#728A77');
    prop('p25bx_checkout',-W*.34,D*.29);
  }else if(station){
    const railZ=-D-886;
    surface(0,-D-311,width+160,600,13,'concrete','#AEA49B');
    box('floor','concrete','#DBBD71',xyz(0,15,-D-600),xyz(width+138,5,32));
    box('foundation','stone','#757D7D',xyz(0,0,railZ),xyz(width+400,12,294));
    for(const off of [-73,73])box('detail','metal',metal,xyz(0,15,railZ+off),xyz(width+418,9,7));
    for(let x=-W-100;x<W+110;x+=72)box('detail','wood',trim,xyz(x,7,railZ),xyz(14,8,229));
    canopy(0,-D-360,width*.93,438,306,trim);
    prop('p25bx_train',315,railZ,13,90);
    for(const x of [-W*.65,-W*.31,W*.3,W*.64])prop('p25b_bench',x,-D-236,13,180);
    prop('p25bx_checkout',-W*.5,D*.45);prop('p25b_bookshelf',W*.69,D*.42);
    sign('PERON',0,292,-D-112,422);
  }else if(bus){
    surface(0,D+580,width+154,615,3,'asphalt','#64717B');
    for(const n of [-1,0,1]){
      const x=n*W*.58;
      canopy(x,D+686,479,400,333,trim);
      prop('p25b_bench',x-139,D+369,3,90);
      prop('prop_street_lamp',x+184,D+694,3);
    }
    prop('p25b_bus',-W*.58,D+681,3,90);prop('p25b_van',W*.58,D+784,3,90);
    prop('p25bx_checkout',-W*.48,D*.46);prop('p25b_reception',W*.55,D*.40);
  }else if(fuel){
    surface(0,D+516,width+498,790,3,'asphalt','#677279');
    canopy(0,D+498,width+217,656,397,'#AF6554');
    for(const x of [-437,437]){
      surface(x,D+492,196,413,14,'concrete','#9F9C8E');
      for(const z of [D+395,D+599]){
        box('facade','metal','#C2CBC7',xyz(x,87,z),xyz(56,146,39),true);
        box('detail','plastic',dark,xyz(x,118,z+21),xyz(40,34,5));
        box('detail','plastic','#A45D50',xyz(x,154,z),xyz(57,23,40));
        box('detail','metal',dark,xyz(x+34,83,z),xyz(6,101,8));
      }
    }
    sign('ISI BAHAN BAKAR',0,391,D+840,700);
    prop('p25b_sedan',-119,D+485,3);prop('p25bx_checkout',-W*.47,D*.49,0,180);
    prop('p25b_display-shelf',W*.60,-D*.60,0,-90);
  }else if(airport){
    surface(0,D+589,width+325,860,3,'concrete','#A2A8A8');
    for(const x of [-W+279,0,W-279])canopy(x,D+216,590,228,300,trim);
    for(const x of [-W*.70,-W*.44,-W*.22,W*.22,W*.44,W*.70]){
      prop('p25bx_checkout',x,D*.38,0,180);prop('p25bx_suitcase',x+95,D*.20);
      prop('p25b_bench',x,-D*.51,0,180);
    }
    box('floor','asphalt','#657780',xyz(0,1,-D-560),xyz(width+440,3,616));
    for(const x of [-960,-470,490,960])box('detail','concrete','#E4D8AC',xyz(x,5,-D-560),xyz(265,3,13));
    prop('p25bx_passenger-plane',W*.72,-D-498,3,90);
    const cx=-W-252,cz=-D*.44;
    box('foundation','concrete','#A9AFA7',xyz(cx,6,cz),xyz(283,12,267));
    for(const sx of [-105,105])for(const sz of [-92,92]){
      box('pillar','concrete','#869A9D',xyz(cx+sx,349,cz+sz),xyz(39,698,39),true);
    }
    box('floor','concrete','#98A8A7',xyz(cx,684,cz),xyz(281,29,258),true);
    box('roof','metal',trim,xyz(cx,880,cz),xyz(311,22,292));
    for(const dx of [-134,134]){
      box('window','glass',wallColor,xyz(cx+dx,786,cz),xyz(7,177,242),true);
      box('facade','metal',trim,xyz(cx+dx,782,cz),xyz(13,179,9));
    }
    for(const dz of [-124,124]){
      box('window','glass',wallColor,xyz(cx,786,cz+dz),xyz(264,177,6),true);
      box('facade','metal',trim,xyz(cx,783,cz+dz),xyz(10,172,13));
    }
    form('cylinder','roof','metal',metal,xyz(cx,935,cz),xyz(11,98,11));
    prop('p25bx_automatic-door',0,D-43);
    props.at(-1)!.initialState={openRatio:1};
  }else if(cinema){
    for(const x of [-W*.76,-W*.38,W*.38,W*.76]){
      box('facade','metal',trim,xyz(x,peak*.44,D+23),xyz(50,321,32));
      box('detail','plastic','#E3AE75',xyz(x,peak*.44,D+44),xyz(13,260,9));
    }
    prop('p25bx_checkout',-W*.53,D*.54,0,180);prop('p25b_display-shelf',-W*.77,D*.24,0,90);
    prop('p25b_reception',W*.57,D*.53);
    box('facade','fabric','#4B4D5E',xyz(0,168,-D+28),xyz(width*.67,275,18));
    box('detail','plastic','#D9E0DC',xyz(0,178,-D+40),xyz(width*.61,233,8));
    for(const side of [-1,1])for(const z of [-D*.63,-D*.44,-D*.25])for(const x of [W*.25,W*.42,W*.59,W*.75]){
      prop('p25b_armchair',side*x,z,0,180);
    }
  }
  prop('p25b_planter',-W+154,D+187);
  prop('p25b_planter',W-154,D+187);
  loc.productionRoutes!.push({id:id+'_front_portal',kind:'pedestrian',label:'Akses depan dan koridor utama',
    pointsCm:[xyz(0,0,D+162),xyz(0,1.4,D-150),xyz(0,1.4,0)]});
  loc.cameraAnchors=[
    {anchorId:id+'_establishing',label:'Fasad · establishing',positionCm:xyz(-W*1.42,Math.max(505,peak*.81),D+width*1.1),
      targetCm:xyz(-W*.95,Math.max(434,peak*.65),D+width*.75),verticalFovDeg:tower?68:60},
    {anchorId:id+'_interior_wide',label:'Lobi · wide',positionCm:xyz(W*.25,188,D*.78),
      targetCm:xyz(W*.25,159,D*.53),verticalFovDeg:61},
  ];
  return {location:loc,world:{...world,defaultLocationId:world.defaultLocationId??id,locations:[...world.locations,loc],propInstances:[...world.propInstances,...props]}};
}

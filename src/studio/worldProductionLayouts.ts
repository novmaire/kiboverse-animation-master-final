import type {EpisodeWorldState,Vec3Cm,WorldLocationDef,WorldModule,WorldPropInstance} from '../types/productionLayout';
import {addLibraryBuilding,BUILDING_LIBRARY,type BuildingKey} from './worldLibraryBuildings';
import {addSmartWorld} from './smartWorldPresets';
import {v} from './worldLibraryProps';
import {createEmptyEpisodeWorldState} from './worldEngine';
import type {EnvironmentKey} from './worldLibrary';

export const FACILITY_LAYOUTS=[
  ['school','Kawasan sekolah','school','simple-house'],
  ['university','Kawasan universitas','university','cafe'],
  ['hospital','Kawasan rumah sakit','hospital','clinic'],
  ['office','Kawasan perkantoran','office','bank'],
  ['retail','Kawasan pertokoan','supermarket','minimarket'],
  ['dining','Kawasan restoran dan kafe','restaurant','cafe'],
  ['hospitality','Kawasan hotel','hotel','restaurant'],
  ['industry','Kawasan industri','factory','warehouse'],
] as const;

type SiteKey=typeof FACILITY_LAYOUTS[number][0];
const cars=['p25b_sedan','p25b_taxi','p25b_suv','p25b_van','p25b_patrol','p25b_bus'];
const facadeY=(loc:WorldLocationDef)=>Math.max(...(loc.modules??[]).map(m=>m.centerCm.y+m.sizeCm.y/2),400);
export function siteComposer(location:WorldLocationDef,existingProps:WorldPropInstance[]){
  const id=location.locationId;
  const props=[...existingProps],modules=[...(location.modules??[])],walk=[...(location.walkableAreas??[])],
    stairs=[...(location.stairs??[])],zones=[...(location.zones??[])],routes:NonNullable<WorldLocationDef['productionRoutes']>=[];
  const add=(propId:string,x:number,z:number,y=0,yaw=0,traffic=false)=>{
    const instance={instanceId:id+'_setprop_'+props.length,locationId:id,propId,positionCm:v(x,y,z),rotationDeg:v(0,yaw,0),
      ...(traffic?{initialState:{custom:{layoutTraffic:true}}}:{})};
    props.push(instance);
  };
  const form=(role:WorldModule['role'],material:WorldModule['material'],colorHex:string,
    x:number,y:number,z:number,w:number,h:number,d:number,kind:WorldModule['kind']='box',yaw=0,solid=false)=>
    modules.push({id:id+'_set_'+modules.length,role,kind,material,colorHex,centerCm:v(x,y,z),sizeCm:v(w,h,d),rotationDeg:v(0,yaw,0),solid});
  const surface=(x:number,z:number,w:number,d:number,material:WorldModule['material'],color:string,y=2)=>{
    form('floor',material,color,x,y-2,z,w,4,d);
    walk.push({id:id+'_walk_'+walk.length,minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,yCm:y});
  };
  const route=(kind:'pedestrian'|'vehicle',label:string,points:Vec3Cm[])=>routes.push({id:id+'_route_'+routes.length,kind,label,pointsCm:points});
  const line=(propId:string,points:readonly (readonly [number,number])[],y=0)=>points.forEach(([x,z],i)=>add(propId,x,z,y,(i*57)%360));
  const stamp=(key:BuildingKey,x:number,z:number,y=0,back=false)=>{
    const source=addLibraryBuilding(createEmptyEpisodeWorldState(),key);
    const loc=source.location,dir=back?-1:1,prefix=id+'_block_'+modules.length;
    const move=(p:Vec3Cm)=>v(x+dir*p.x,y+p.y,z+dir*p.z);
    const rect=(minX:number,maxX:number,minZ:number,maxZ:number)=>({
      minX:x+(back?-maxX:minX),maxX:x+(back?-minX:maxX),minZ:z+(back?-maxZ:minZ),maxZ:z+(back?-minZ:maxZ),
    });
    for(const m of loc.modules??[]){
      // On a compound site the site plan supplies approaches and forecourts.
      if(m.role==='floor'&&Math.abs(m.centerCm.z)>loc.sizeCm.z/2-400&&m.sizeCm.y<=4)continue;
      modules.push({...m,id:prefix+'_'+m.id,centerCm:move(m.centerCm),
        rotationDeg:v(m.rotationDeg?.x??0,(m.rotationDeg?.y??0)+(back?180:0),m.rotationDeg?.z??0)});
    }
    for(const p of source.world.propInstances){
      if((Math.abs(p.positionCm.z)>loc.sizeCm.z/2-420&&['vehicle','planter','lamp','tree'].some(k=>p.propId.includes(k)))||p.propId==='p25b_ambulance'||p.propId==='p25b_patrol')continue;
      props.push({...p,instanceId:prefix+'_'+p.instanceId,locationId:id,positionCm:move(p.positionCm),
        rotationDeg:v(0,(p.rotationDeg?.y??0)+(back?180:0),0)});
    }
    for(const a of loc.walkableAreas??[])walk.push({...a,...rect(a.minX,a.maxX,a.minZ,a.maxZ),id:prefix+'_'+a.id,yCm:a.yCm+y});
    for(const s of loc.stairs??[])stairs.push({...s,...rect(s.minX,s.maxX,s.minZ,s.maxZ),stairId:prefix+'_'+s.stairId,
      startYCm:y+s.startYCm,endYCm:y+s.endYCm,direction:back?(s.direction==='north'?'south':'north'):s.direction});
  };
  const finish=(bounds:number,zCamera:number,focusZ=0)=>{
    const cam=v(-bounds*.57,Math.max(980,bounds*.76),Math.max(zCamera,bounds*1.81)),focus=v(0,280,focusZ);
    const ground=location.floorLevelCm;
    const maxY=facadeY({...location,modules})+200;
    const loc:WorldLocationDef={...location,modules,walkableAreas:walk,stairs,zones,productionRoutes:routes,
      originCm:v(-bounds,ground,-bounds),sizeCm:v(bounds*2,maxY-ground,bounds*2),
      bounds:{minCm:v(-bounds,Math.min(-600,ground),-bounds),maxCm:v(bounds,maxY,bounds)},
      cameraAnchors:[
        {anchorId:id+'_establishing',label:'Lokasi · establishing',positionCm:cam,verticalFovDeg:69,
          targetCm:v(cam.x+(focus.x-cam.x)*.30,cam.y+(focus.y-cam.y)*.30,cam.z+(focus.z-cam.z)*.30)},
        {anchorId:id+'_walk',label:'Lokasi · jalur pemeran',positionCm:v(390,275,bounds*.71),targetCm:v(160,148,bounds*.28)},
      ],
    };
    return {location:loc,props};
  };
  const traffic=(positions:readonly (readonly [number,number,number?])[])=>positions.forEach(([x,z,yaw=0],i)=>add(cars[i%cars.length],x,z,3,yaw,true));
  return {add,form,surface,route,line,stamp,finish,traffic};
}

export function dressEnvironment(location:WorldLocationDef,props:WorldPropInstance[],key:EnvironmentKey){
  const built=['urban','downtown','housing','countryside','city-park','beach'].includes(key);
  const layout=siteComposer(built?{...location,modules:[],walkableAreas:[],zones:[],
    palette:{...location.palette,...(key==='beach'?{floorHex:'#D6BA8F',groundHex:'#DCC49F'}:{})},
    ...(key==='beach'?{floorTextureKind:'concrete' as const}:{})}:location,built?[]:props);
  const {add,form,surface,route,line,stamp,finish,traffic}=layout;
  const paving=(x:number,z:number,w:number,d:number)=>surface(x,z,w,d,'concrete','#C4B9A5',5);
  const road=(x:number,z:number,w:number,d:number)=>surface(x,z,w,d,'asphalt','#677482',3);
  const path=(x:number,z:number,w:number,d:number)=>surface(x,z,w,d,'soil','#B4A080',3);
  const rock=(x:number,y:number,z:number,w:number,h:number,d:number,color='#7C8784')=>form('terrain','stone',color,x,y,z,w,h,d,'rock');
  if(key==='urban'||key==='downtown'){
    road(0,0,780,7700);road(0,500,7300,620);
    for(const x of [-508,508]){paving(x,-1660,194,3650);paving(x,2080,194,2460);}
    for(const z of [105,895])paving(0,z,6800,145);
    for(const z of [-2590,-2110,-1640,-1160,-680,1200,1650,2180,2700])
      form('detail','concrete','#F4DE9B',0,4,z,10,2,120);
    add('p25b_road-zebra',0,948,4);
    add('p25b_road-zebra',-435,500,4,90);
    if(key==='downtown'){
      stamp('mall',-2460,-1710);stamp('hotel',2010,-1760);stamp('restaurant',-1490,1770,0,true);
      paving(2070,1560,2400,1130);add('p25b_fountain',1790,1460,5);
      add('p25b_road-parking',2500,2230,5);
    }else{
      stamp('office',-1820,-1770);stamp('minimarket',1590,-1560);stamp('cafe',-1370,1770,0,true);
      stamp('bank',1820,1880,0,true);
    }
    for(const [x,z] of [[-556,159],[553,850],[-555,850],[555,159]])add('p25b_traffic-light',x,z,5);
    line('prop_street_lamp',[[-514,-800],[511,-1250],[-510,1540],[510,2030]],5);
    line('p25b_planter',[[-760,1150],[780,1150],[-730,-1110],[760,-1450]],5);
    line('p25b_maple',[[-920,420],[925,-5],[830,1890],[-806,2060],[-1710,2830],[1910,-2740],[2780,1740],[-2050,-2650]]);
    for(const x of [-2820,-2160,-1400,-670,720,1450,2180,2830])add('p25b_cypress',x,-3290);
    for(const x of [-2340,-1610,-1040,1060,1680,2350,3010]){
      add('p25b_maple',x,2860);
      add('p25b_hedge',x,3100);
    }
    paving(-1350,2870,750,310);paving(1660,2900,760,305);
    add('p25b_bench',-1240,2880,5,180);add('p25b_bench',1620,2870,5,180);
    add('p25b_bus-shelter',620,2450,5,90);add('p25b_hydrant',-580,-1320,5);add('p25b_bike-rack',615,1280,5,90);
    traffic([[210,1980,180],[-210,310],[-210,-1620],[192,-710,180],[2220,536,270],[-2060,470,90]]);
    route('vehicle','Jalan utama utara–selatan',[v(210,3,3230),v(210,3,530),v(210,3,-3200)]);
    route('vehicle','Jalan silang timur–barat',[v(-3300,3,470),v(0,3,470),v(3300,3,470)]);
    route('pedestrian','Trotoar dan penyeberangan',[v(-505,5,2600),v(-505,5,948),v(505,5,948),v(505,5,2450)]);
    return finish(3920,5750,120);
  }
  if(key==='housing'){
    road(0,0,520,5600);road(0,-2160,3830,470);
    for(const x of [-349,349])paving(x,176,150,4820);
    const houses=[['simple-house',-1030,-1060],['modern-house',1120,-970],['two-storey-house',-1170,1270],['simple-house',1050,1340]] as const;
    for(const [house,x,z] of houses){
      stamp(house,x,z,0,z>0);
      const front=z+(z>0?-440:440);
      paving(x,front,510,270);paving(x+Math.sign(x)*330,front,240,430);
      add('p25b_gate',x,front+(z>0?-126:126));
      for(const side of [-1,1]){
        add('p25b_hedge',x+side*390,front+(z>0?-133:133));
        add('prop_fence_segment',x+side*260,front+(z>0?-146:146));
      }
      add('p25b_mailbox',x+170,front+(z>0?-171:171));
      add('p25b_birch',x+Math.sign(x)*580,z+310);
      form('roof','metal','#607278',x+Math.sign(x)*445,247,front-35,270,18,370);
      for(const d of [-1,1])form('pillar','metal','#7E8585',x+Math.sign(x)*445+d*120,119,front+115,12,238,12);
    }
    line('prop_street_lamp',[[-355,1600],[360,800],[-360,-810],[358,-1630]],5);
    line('p25b_wildflowers',[[-580,740],[610,60],[1690,840],[-1670,-640],[-640,-1300]]);
    traffic([[-155,1580],[140,-940,180],[1290,798,180]]);
    route('vehicle','Jalan lingkungan',[v(-148,3,2470),v(-148,3,-2160),v(-1710,3,-2160)]);
    route('pedestrian','Trotoar perumahan',[v(351,5,2460),v(351,5,-600),v(351,5,-1670)]);
    return finish(2850,4200,0);
  }
  if(key==='countryside'){
    path(0,0,472,5500);path(0,-1380,4150,270);
    stamp('simple-house',-1130,-860);stamp('simple-house',1020,-1040);
    add('p25b_kiosk',-610,200);add('p25b_market-crate',-461,250);add('p25b_signboard',280,360);
    for(const x of [790,1495,2200])for(const z of [340,1080]){
      surface(x,z,610,618,'soil','#7B8261',4);
      form('detail','water','#75A39E',x,6,z,574,3,584);
      for(const offset of [-226,-138,-48,45,135,226]){
        form('terrain','grass','#829E54',x+offset,9,z,27,9,543);
      }
    }
    for(const z of [-2220,-1420])for(const x of [-2200,-1700,1680,2210])rock(x,60,z,1510,510,1180,'#83946E');
    line('p25b_bamboo',[[-1700,-2050],[-1920,1140],[455,2010],[2400,-1250],[-1620,2170]]);
    line('p25b_oak',[[-682,581],[-1780,707],[545,-1780],[2300,2050],[553,1685]]);
    line('p25b_reeds',[[447,400],[470,977],[2500,870],[2500,1340],[450,1500]],4);
    line('p25b_maple',[[-2140,1920],[-1480,2040],[-920,2180],[1520,2140],[2140,1690],[-1790,-1920]]);
    line('p25b_tall-grass',[[-590,1440],[-760,1620],[-1500,1580],[635,1810],[1520,1820],[1940,1890]]);
    traffic([[-98,1420],[100,-500,180]]);
    route('vehicle','Jalan desa',[v(-94,3,2400),v(-94,3,-1380),v(-1840,3,-1380)]);
    route('pedestrian','Akses sawah',[v(325,0,1990),v(380,0,1000),v(390,0,155)]);
    return finish(2750,3950,20);
  }
  if(key==='woodland'||key==='highland'){
    const alpine=key==='highland';
    path(0,0,alpine?415:184,4600);path(0,-790,2430,155);
    form('detail','water','#52939B',-990,1,160,445,4,4350,'box',-7);
    paving(-970,-790,530,153);
    for(const side of [-1,1])for(let i=0;i<8;i++){
      const z=-2190+i*600,x=side*(420+(i*133)%910);
      if(alpine)rock(side*(1610+(i%2)*350),90,z,1130+(i%3)*280,430+(i%3)*280,940);
      add(alpine?(i%2?'p25b_spruce':'p25b_pine'):(i%3?'p25b_pine':'p25b_oak'),x,z,0,i*37);
      add(i%2?'p25b_fern':'p25b_shrub',x*.81,z+187);
      if(i%2)rock(x*1.18,37,z-130,155,92,171);
    }
    add('p25b_signboard',208,1540);add('p25b_bench',325,970,0,90);
    if(alpine)path(289,0,131,4500);
    route('pedestrian','Setapak lembah',alpine
      ? [v(285,3,2020),v(285,3,-900),v(285,3,-2040)]
      : [v(0,3,2040),v(0,3,-780),v(0,3,-2090)]);
    if(alpine){traffic([[-104,1100],[91,-580,180]]);route('vehicle','Jalan lereng',[v(-95,3,1900),v(-95,3,-1920)]);}
    return finish(2660,3500,-330);
  }
  if(key==='beach'){
    form('terrain','water','#4A8FAD',1910,1,0,3370,4,6210);
    form('terrain','water','#7CB6BB',406,3,0,450,4,5510);
    for(let z=-2370;z<2600;z+=390){
      const x=268+23*Math.sin(z*.011);
      form('detail','concrete','#DEEBDE',x,6,z,25,2,231,'box',4);
      add('p25b_dune-grass',-240,z,0,15);
    }
    for(const z of [-1420,-440,700,1620,2110])add('p25b_palm',-850+((z+1500)%280),z);
    for(const [x,z] of [[-455,-260],[-470,390],[-510,980]]){
      add('p25b_umbrella',x,z);add('p25b_bench',x-48,z+149,0,90);
    }
    add('p25b_kiosk',-1230,-1220);add('p25b_signboard',-580,1500);
    paving(-1230,0,207,4760);
    route('pedestrian','Promenade pesisir',[v(-1230,5,1970),v(-1230,5,210),v(-1230,5,-1030)]);
    return finish(2900,4150,320);
  }
  if(key==='city-park'){
    paving(0,0,218,4500);paving(0,0,4520,175);
    surface(-658,-680,831,812,'water','#7DAEB1',4);
    for(const z of [-1128,-232])paving(-658,z,930,118);
    for(const x of [-1128,-186])paving(x,-680,126,784);
    for(const [x,z] of [[-1610,-950],[-1570,-1450],[1110,-980],[1540,-1310],[1210,1110],[1510,1280],[-1710,1180]]){
      add('p25b_shrub',x,z);
      add('p25b_wildflowers',x+100,z+85);
    }
    add('p25b_fountain',-666,-671,4);
    add('p25b_swing',724,554);add('p25b_slide',1060,885);
    add('p25b_kiosk',-1420,580);add('p25b_signboard',244,1640);
    for(const [x,z] of [[255,348],[-306,265],[254,-735],[-1066,-1698],[1260,-432],[450,1480]]){
      add('p25b_bench',x,z,0,90);add('p25b_garden-lantern',x,z+144);
    }
    line('p25b_maple',[[-1640,-1280],[1520,-1710],[1050,1510],[-1260,1350],[-1730,410],[1590,410]]);
    line('p25b_lavender',[[400,235],[630,240],[865,245],[-360,-175],[-720,-188],[-1060,-190]]);
    line('p25b_hedge',[[1400,-650],[1450,-900],[-1270,-600],[-1310,-910],[740,1450],[1060,1400]]);
    route('pedestrian','Allée taman',[v(0,5,2020),v(0,5,0),v(-2050,5,0)]);
    return finish(2510,3640,0);
  }
  if(key==='cloud-world'){
    for(const [x,z,width,dep] of [[-1740,-660,1330,1040],[1600,-740,1240,1140],[80,-2270,1140,790]]){
      rock(x,-365,z,width,640,dep,'#858797');
      surface(x,z,width*.87,dep*.83,'grass','#8C9C73',0);
      add('p25b_cypress',x+width*.29,z+dep*.27);
      add('p25b_planter',x-width*.21,z+dep*.22);
    }
    stamp('simple-house',-1740,-660);
    add('p25b_kiosk',1580,-730);add('p25b_signboard',1410,-435);add('p25b_cypress',-420,-72);
    for(const [x,z,w,d] of [[-858,-414,806,152],[798,-413,800,152],[34,-1220,153,1590]]){
      surface(x,z,w,d,'wood','#B39675',0);
      for(const side of [-1,1])form('balcony','wood','#806C55',x+(d>w?side*65:0),35,z+(d>w?0:side*65),
        d>w?7:w,8,d>w?d:7);
    }
    surface(0,-392,1110,310,'wood','#A6886A',0);
    route('pedestrian','Jembatan timur',[v(370,0,-412),v(630,0,-412),v(1210,0,-412)]);
    route('pedestrian','Jembatan barat',[v(-380,0,-412),v(-650,0,-412),v(-1230,0,-412)]);
    route('pedestrian','Jembatan utara',[v(34,0,-362),v(34,0,-790),v(34,0,-2100)]);
    return finish(2730,4070,-400);
  }
  stamp('clinic',0,-1240);
  stamp('simple-house',-1460,-390);
  paving(0,-440,248,930);paving(-580,230,1530,170);
  for(let i=0;i<15;i++){
    const side=i%2===0?-1:1,x=side*(475+(i*157)%1000),z=-1510+i*231;
    add(i%3===0?'p25b_reeds':'p25b_fern',x,z,0,i*47);
    for(const r of [-1,1])rock(x+r*64,50,z+r*36,123,135+(i%4)*35,123,
      ['#9A777F','#6C8F83','#8A829E'][i%3]);
  }
  route('pedestrian','Jalur stasiun bawah laut',[v(0,0,1830),v(0,0,320),v(0,5,-660)]);
  return finish(2660,3700,-260);
}

export function addFacilityLayout(world:EpisodeWorldState,key:SiteKey){
  const [,name,main,annex]=FACILITY_LAYOUTS.find(row=>row[0]===key)!;
  const result=addSmartWorld(world,'rural');
  const id=result.location.locationId;
  const layout=siteComposer({...result.location,name,modules:[],zones:[],walkableAreas:[]},[]);
  layout.stamp(main,-780,-1180);
  const [,,mainW,mainD]=BUILDING_LIBRARY.find(row=>row[0]===main)!;
  layout.stamp(annex,mainW/2+800,-920);
  layout.surface(0,1180,7600,680,'asphalt','#64717C',3);
  layout.surface(0,784,7200,138,'concrete','#BDB6A6',5);
  const gateZ=-1180+mainD/2+15;
  layout.surface(-780,(gateZ+790)/2,328,790-gateZ,'concrete','#C8BDAA',3);
  layout.surface(1790,440,2200,540,'concrete','#BDB6A6',4);
  layout.add('p25b_road-parking',1790,498,5);
  layout.add('p25b_road-zebra',-780,1180,4);
  layout.add('p25b_signboard',-302,642);
  layout.add('p25b_bike-rack',-412,465,5,90);
  layout.line('prop_street_lamp',[[-1320,784],[-420,787],[690,785],[2150,782]],5);
  layout.line('p25b_maple',[[-2310,565],[-1800,200],[-1700,1690],[-900,1820],[1110,1820],[2310,1820],[2970,-1540]]);
  layout.line('p25b_bench',[[-1285,575],[-287,225],[649,428]],4);
  const amenities:Record<SiteKey,readonly (readonly [string,number,number,number?])[]>={
    school:[['p25b_swing',-2040,425],['p25b_slide',-2450,315],['p25b_locker',-1680,575,90]],
    university:[['p25b_fountain',-2440,480],['p25b_bench',-2110,448,90],['p25b_planter',-2020,590]],
    hospital:[['p25b_bollard',-1030,590],['p25b_bollard',-530,590],['p25b_hydrant',468,636]],
    office:[['p25b_bus-shelter',-1930,630],['p25b_bike-rack',992,603],['p25b_planter',1310,600]],
    retail:[['p25b_market-crate',-1680,421],['p25b_kiosk',-2030,395],['p25b_parcel-bin',932,550]],
    dining:[['p25b_umbrella',-1570,379],['p25b_dining-table',-1550,408],['prop_chair_wood',-1510,489,180],
      ['p25b_umbrella',-1920,475],['p25b_dining-table',-1940,510]],
    hospitality:[['p25b_garden-lantern',-1460,620],['p25b_fountain',-1860,397],['p25b_planter',-1250,500]],
    industry:[['p25b_barrier',-2750,667],['p25b_cone',-2410,595],['p25b_market-crate',-2360,388],['p25b_slow-sign',1090,627]],
  };
  for(const [propId,x,z,yaw] of amenities[key])layout.add(propId,x,z,0,yaw);
  layout.add(key==='hospital'?'p25b_ambulance':key==='industry'?'p25b_truck':'p25b_sedan',2020,485,5,180,true);
  layout.traffic([[-1820,1140,90],[1104,1290,270]]);
  layout.route('pedestrian','Penyeberangan dan pintu masuk',[v(-780,3,1450),v(-780,5,780),v(-780,0,gateZ-120)]);
  layout.route('vehicle','Akses kawasan',[v(-3450,3,1130),v(1800,3,1130),v(1800,4,510)]);
  const finished=layout.finish(4010,5650,270);
  return {location:finished.location,world:{...result.world,
    locations:result.world.locations.map(loc=>loc.locationId===id?finished.location:loc),
    propInstances:[...world.propInstances,...finished.props]}};
}

export function duplicateProductionLocation(world:EpisodeWorldState,source:WorldLocationDef,sceneId:string){
  let ordinal=2;
  while(world.locations.some(l=>l.locationId===source.locationId+'_copy_'+ordinal))ordinal++;
  const id=source.locationId+'_copy_'+ordinal;
  const rename=(value:string)=>value.startsWith(source.locationId+'_')?id+value.slice(source.locationId.length):id+'_'+value;
  const location:WorldLocationDef={...source,locationId:id,name:source.name+' · Salinan '+(ordinal-1),
    modules:source.modules?.map(m=>({...m,id:rename(m.id)})),
    stairs:source.stairs?.map(s=>({...s,stairId:rename(s.stairId)})),
    walkableAreas:source.walkableAreas?.map(a=>({...a,id:rename(a.id)})),
    zones:source.zones?.map(z=>({...z,zoneId:rename(z.zoneId)})),
    productionRoutes:source.productionRoutes?.map(r=>({...r,id:rename(r.id)})),
    cameraAnchors:source.cameraAnchors?.map(a=>({...a,anchorId:rename(a.anchorId)})),
    lightAnchors:source.lightAnchors?.map(a=>({...a,anchorId:rename(a.anchorId)})),
    openings:source.openings?.map(o=>({...o,openingId:rename(o.openingId),
      linkedPropInstanceId:o.linkedPropInstanceId?rename(o.linkedPropInstanceId):undefined})),
  };
  const copyProps=world.propInstances.filter(p=>p.locationId===source.locationId).map(p=>({...p,
    instanceId:rename(p.instanceId),locationId:id,parentId:p.parentId?rename(p.parentId):undefined,
    sceneRefs:p.sceneRefs?.length?[sceneId]:undefined,shotRefs:undefined,
  }));
  return {location,world:{...world,locations:[...world.locations,location],propInstances:[...world.propInstances,...copyProps]}};
}

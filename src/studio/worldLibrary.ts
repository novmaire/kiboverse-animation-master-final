import type {EpisodeWorldState,ShotLightingSpec3D,WorldLocationDef,WorldModule,WorldPropInstance} from '../types/productionLayout';
import {addSmartWorld,type SmartWorldPreset} from './smartWorldPresets';
import {addLibraryBuilding,BUILDING_LIBRARY,type BuildingKey} from './worldLibraryBuildings';
import {v,WORLD_LIBRARY_PROPS} from './worldLibraryProps';

export const WORLD_LIBRARY_URL='/assets/world/p2.5b/';
export const ENVIRONMENT_LIBRARY=[
  ['housing','Perumahan','rural'],['urban','Perkotaan','city'],['downtown','Pusat kota','city'],
  ['countryside','Pedesaan','rural'],['woodland','Hutan','forest'],['highland','Pegunungan','mountain'],
  ['beach','Pantai','water'],['city-park','Taman kota','rural'],
  ['cloud-world','Dunia di atas awan','sky'],['ocean-world','Dunia bawah laut','underwater'],
] as const satisfies ReadonlyArray<readonly [string,string,SmartWorldPreset]>;
export type EnvironmentKey=typeof ENVIRONMENT_LIBRARY[number][0];
export const SKY_LIBRARY=[
  ['clear','Biru jernih','#91C4ED','#C7E0EC',3,'sun','#FFF2CA'],
  ['dawn','Fajar merah muda','#C1A8BB','#E1BEAD',6,'sun','#FFD5A1'],
  ['golden','Sore keemasan','#B9B8C3','#E4BF9C',8,'sun','#FFE3A2'],
  ['overcast','Mendung lembut','#A5B1BC','#CED4D9',15,'none','#E1E7EC'],
  ['storm','Awan badai','#626D81','#8794A9',18,'none','#8E9BAC'],
  ['night','Malam berbintang','#263653','#465874',2,'moon','#E4EEF8'],
  ['moonrise','Bulan terbit','#56617A','#8994AD',5,'moon','#F9DBBF'],
  ['mist','Kabut pagi','#B2C7C9','#D1E0D9',10,'none','#DEE6DD'],
  ['above','Samudra awan','#90B9DF','#C2DBEC',21,'sun','#FFF3D4'],
  ['aurora','Senja fantasi','#544E7E','#9281A3',11,'moon','#BEDFFD'],
] as const;
export type SkyKey=typeof SKY_LIBRARY[number][0];

export const LIGHT_LIBRARY:ReadonlyArray<readonly[string,string,ShotLightingSpec3D]>=[
  ['day-balanced','Siang natural',{profileId:'siang_outdoor',keyElevationDeg:52,exposure:.93}],
  ['morning-warm','Pagi hangat',{profileId:'pagi_sore',keyAzimuthDeg:82,keyElevationDeg:22,keyColorHex:'#FFDDB5',exposure:.92}],
  ['early-dawn','Fajar lembut',{profileId:'pagi_sore',keyAzimuthDeg:106,keyElevationDeg:13,keyColorHex:'#FFD3B8',ambientIntensity:.44}],
  ['late-afternoon','Sore keemasan',{profileId:'pagi_sore',keyAzimuthDeg:238,keyElevationDeg:25,keyColorHex:'#F6CCA6',exposure:.95}],
  ['cool-overcast','Mendung sejuk',{profileId:'mendung',keyIntensity:1.2,fillIntensity:1.14,shadowRadius:4}],
  ['window-white','Interior cahaya jendela',{profileId:'interior_siang',ambientIntensity:.64,fillIntensity:.91,exposure:1.03}],
  ['warm-residential','Interior rumah hangat',{profileId:'interior_siang',ambientIntensity:.61,fillIntensity:.97,keyColorHex:'#FFDDBE',exposure:1.06}],
  ['classroom','Ruang kelas natural',{profileId:'interior_siang',ambientIntensity:.66,hemiSkyColorHex:'#E2F0F4',fillIntensity:.89}],
  ['clinical','Klinis terang seimbang',{profileId:'interior_siang',keyColorHex:'#F3F7FD',ambientIntensity:.68,exposure:.98}],
  ['retail','Ruang ritel',{profileId:'indoor_lampu',ambientIntensity:.69,lampEnabled:true,lampIntensity:1.45,exposure:1.04}],
  ['night-blue','Malam kebiruan',{profileId:'malam_misteri',keyElevationDeg:47,keyColorHex:'#C3D8FA',exposure:1.05}],
  ['street-night','Lampu kota malam',{profileId:'malam_misteri',lampEnabled:true,lampColorHex:'#F3BD82',lampIntensity:1.8,fillIntensity:.56}],
  ['sky-island','Fantasi di atas awan',{profileId:'pagi_sore',keyElevationDeg:43,hemiSkyColorHex:'#D8E6FC',keyColorHex:'#FDEBD5',exposure:.96}],
  ['deep-blue','Bawah laut',{profileId:'mendung',keyColorHex:'#9DC8D3',ambientColorHex:'#88AFC9',hemiSkyColorHex:'#99D7D8',exposure:.86}],
];

type PresetCategory='building'|'environment'|'sky'|'lighting';
export type LibraryEntry={id:string;label:string;category:PresetCategory|typeof WORLD_LIBRARY_PROPS[number]['category'];propId?:string};
export const WORLD_LIBRARY_CATEGORIES=[
  ['building','Bangunan'],['environment','Lingkungan'],['road','Jalan'],['sky','Langit'],['vegetation','Vegetasi'],
  ['vehicle','Kendaraan'],['exterior','Eksterior'],['interior','Interior'],['lighting','Pencahayaan'],
] as const;
export const WORLD_LIBRARY: readonly LibraryEntry[]=[
  ...BUILDING_LIBRARY.map(([id,label])=>({id,label,category:'building' as const})),
  ...ENVIRONMENT_LIBRARY.map(([id,label])=>({id,label,category:'environment' as const})),
  ...WORLD_LIBRARY_PROPS.map(({id,label,category,propId})=>({id,label,category,propId})),
  ...SKY_LIBRARY.map(([id,label])=>({id,label,category:'sky' as const})),
  ...LIGHT_LIBRARY.map(([id,label])=>({id,label,category:'lighting' as const})),
];

export function applyLibrarySky(loc:WorldLocationDef,key:string):WorldLocationDef{
  const sky=SKY_LIBRARY.find(row=>row[0]===key);
  if(!sky)return loc;
  const [id,,skyHex,fogHex,count,orb,orbColor]=sky;
  const prefix=loc.locationId+'_sky_';
  const modules=(loc.modules??[]).filter(m=>!m.id.startsWith(prefix));
  const midX=loc.originCm.x+loc.sizeCm.x/2,midZ=loc.originCm.z+loc.sizeCm.z/2;
  const add=(module:Omit<WorldModule,'id'>)=>modules.push({...module,id:prefix+modules.length});
  for(let i=0;i<count;i++){
    const theta=i*2.39996,r=4200+(i%5)*680;
    for(const [offset,width,height] of [[-260,620,145],[0,865,174],[330,548,118]]){
      add({kind:'cloud',role:'detail',material:'cloud',colorHex:id==='storm'?'#9BA5B4':id==='aurora'?'#9E90B5':'#E5ECF2',
        centerCm:v(midX+Math.cos(theta)*r+offset,loc.floorLevelCm+1340+(i%4)*150,
          midZ+Math.sin(theta)*r),sizeCm:v(width,height,width*.43)});
    }
  }
  if(orb!=='none')add({kind:'cloud',role:'detail',material:'cloud',colorHex:orbColor,
    centerCm:v(midX+2320,loc.floorLevelCm+(id==='dawn'||id==='moonrise'?860:2170),midZ-6000),
    sizeCm:v(orb==='moon'?378:485,orb==='moon'?378:485,orb==='moon'?378:485)});
  if(id==='night')for(let i=0;i<30;i++){
    const a=i*2.39996;
    add({kind:'cloud',role:'detail',material:'cloud',colorHex:i%2?'#E2EDFD':'#BFCDE9',
      centerCm:v(midX+Math.sin(a)*6440,1250+(i%8)*260,midZ+Math.cos(a)*6440),sizeCm:v(14,14,14)});
  }
  return {...loc,modules,palette:{...loc.palette,skyHex,fogHex},
    environment:{theme:loc.kind==='interior'?'indoor':'rural',...loc.environment,
      ...(id==='mist'?{fogRangeCm:[850,5000]}:id==='night'?{fogRangeCm:[3500,12000]}:{fogRangeCm:[4700,15400]})}};
}

export function addLibraryEnvironment(world:EpisodeWorldState,key:EnvironmentKey){
  const [,title,base]=ENVIRONMENT_LIBRARY.find(row=>row[0]===key)!;
  const result=addSmartWorld(world,base);
  let loc={...result.location,name:title};
  const props:WorldPropInstance[]=[];
  const add=(propId:string,x:number,z:number,y=0,yaw=0)=>props.push({
    instanceId:loc.locationId+'_lib_'+props.length,locationId:loc.locationId,propId,positionCm:v(x,y,z),rotationDeg:v(0,yaw,0),
  });
  const boxes:WorldModule[]=[];
  const platform=(x:number,z:number,w:number,d:number,material:WorldModule['material'],colorHex:string)=>boxes.push({
    id:loc.locationId+'_surface_'+boxes.length,kind:'box',role:'floor',material,colorHex,centerCm:v(x,3,z),sizeCm:v(w,6,d),
  });
  if(key==='housing'){
    for(const [side,z] of [[-1,-690],[1,500],[-1,590]]){
      const template=addLibraryBuilding(result.world,'simple-house');
      const offsetX=side*775;
      const stamp=(a:{x:number;y:number;z:number})=>v(a.x+offsetX,a.y,a.z+z);
      const keyPrefix=loc.locationId+'_house_'+boxes.length+'_';
      const allowed=new Set(template.location.modules!.filter(m=>m.role!=='floor'||m.sizeCm.x<1000));
      for(const m of allowed)boxes.push({...m,id:keyPrefix+m.id,centerCm:stamp(m.centerCm)});
      for(const p of template.world.propInstances.filter(p=>p.locationId===template.location.locationId&&p.positionCm.z<400)){
        props.push({...p,locationId:loc.locationId,instanceId:keyPrefix+p.instanceId,positionCm:stamp(p.positionCm)});
      }
    }
    platform(0,0,415,2790,'asphalt','#58626A');
    platform(-251,0,117,2790,'concrete','#C6BCAC');platform(251,0,117,2790,'concrete','#C6BCAC');
    add('prop_street_lamp',224,410);
    add('p25b_sedan',147,750,7,0);
  } else if(key==='downtown'){
    const template=addLibraryBuilding(result.world,'office');
    const stamp=(a:{x:number;y:number;z:number})=>v(a.x*.67-1040,a.y,a.z*.68-1460);
    const baseModules=(loc.modules??[]).filter(m=>!(m.centerCm.x<-690&&m.centerCm.z<0));
    loc={...loc,modules:baseModules};
    for(const m of template.location.modules??[]){
      if(m.centerCm.y>610&&m.role!=='roof')continue;
      if(m.role==='floor'&&m.sizeCm.x>2200)continue;
      boxes.push({...m,id:loc.locationId+'_office_'+m.id,centerCm:stamp(m.centerCm.y>610?{...m.centerCm,y:m.centerCm.y-305}:m.centerCm),
        sizeCm:v(m.sizeCm.x*.67,m.sizeCm.y,m.sizeCm.z*.68)});
    }
    add('p25b_bus',-185,645,4,0);add('p25b_taxi',192,-446,4,-7);
  } else if(key==='beach'){
    loc={...loc,palette:{...loc.palette,floorHex:'#D2B991',groundHex:'#D8C7A0'}};
    add('p25b_palm',-562,210);add('p25b_date-palm',-655,-360);
    add('p25b_umbrella',-526,635);add('p25b_bench',-454,716,0,20);
  } else if(key==='city-park'){
    loc={...loc,modules:[],zones:[]};
    platform(0,0,223,2545,'concrete','#D3BD9D');
    platform(0,0,2280,178,'concrete','#D3BD9D');
    add('p25b_fountain',0,-361);add('p25b_swing',-641,355);
    add('p25b_slide',577,431);add('p25b_bench',197,48,6,90);
    add('p25b_hedge',-590,-568);add('p25b_wildflowers',425,-615);
  }
  if(key==='urban'){add('p25b_taxi',185,150,3);add('p25b_bus-shelter',577,815,20,90);}
  if(key==='woodland'){add('p25b_pine',-551,-484);add('p25b_fern',142,-263);}
  if(key==='ocean-world')loc={...loc,lightingSpec:LIGHT_LIBRARY.find(item=>item[0]==='deep-blue')?.[2]};
  loc={...loc,modules:[...(loc.modules??[]),...boxes]};
  return {location:loc,world:{...result.world,locations:result.world.locations.map(l=>l.locationId===loc.locationId?loc:l),
    propInstances:[...result.world.propInstances,...props]}};
}

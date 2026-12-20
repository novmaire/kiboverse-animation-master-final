import type {
  EpisodeWorldState, ShotCameraSpec3D, ShotLightingSpec3D, Vec3Cm, WorldLocationDef, WorldModule, WorldPropInstance,
} from '../types/productionLayout';

export const WORLD_PRESETS = [
  ['house','Rumah tinggal'],['city','Jalan perkotaan'],['sky','Pulau di atas awan'],
  ['rural','Pedesaan'],['mountain','Pegunungan'],['forest','Hutan'],['water','Tepi perairan'],
  ['underground','Bawah tanah'],['underwater','Bawah laut'],['fantasy','Fantasi melayang'],
] as const;
export type SmartWorldPreset = typeof WORLD_PRESETS[number][0];
export const WORLD_LIGHTS = [
  ['auto','Sesuai lokasi'],['morning','Pagi'],['day','Siang'],['evening','Sore'],
  ['night','Malam'],['indoor','Interior'],['fantasy','Fantasi'],
] as const;
export type SmartWorldLight = typeof WORLD_LIGHTS[number][0];

export function smartWorldLighting(light:SmartWorldLight): ShotLightingSpec3D | undefined {
  switch(light){
    case 'morning': return {profileId:'pagi_sore',keyAzimuthDeg:96,keyElevationDeg:30,keyColorHex:'#FFE0BC'};
    case 'evening': return {profileId:'pagi_sore',keyAzimuthDeg:249,keyElevationDeg:20,keyColorHex:'#FFC397'};
    case 'day': return {profileId:'siang_outdoor'};
    case 'night': return {profileId:'malam_misteri'};
    case 'indoor': return {profileId:'interior_siang'};
    case 'fantasy': return {profileId:'pagi_sore',keyAzimuthDeg:120,keyElevationDeg:42,hemiSkyColorHex:'#CADBFF',fillColorHex:'#C6D2F5',keyColorHex:'#FFF0C9'};
  }
}

const vec=(x:number,y:number,z:number):Vec3Cm=>({x,y,z});
const wood='#9A6849', stone='#A8A39A', white='#E8DED0', trim='#334353', glass='#9BC1CF';
type ModuleInput=Omit<WorldModule,'id'>;
export type BoxWriter=(role:WorldModule['role'],material:WorldModule['material'],colorHex:string,centerCm:Vec3Cm,sizeCm:Vec3Cm,solid?:boolean,rotationDeg?:Vec3Cm)=>void;
type Opening={at:number;width:number;sill:number;head:number;kind:'door'|'window'};
export const entry=(at:number,width=104):Opening=>({at,width,sill:0,head:214,kind:'door'});
export const windowAt=(at:number,width=134,sill=90,head=215):Opening=>({at,width,sill,head,kind:'window'});

export function wall(box:BoxWriter, axis:'x'|'z', from:number,to:number,edge:number,bottom:number,height:number,openings:Opening[],color=white) {
  const segment=(role:WorldModule['role'],lo:number,hi:number,base:number,top:number,material:WorldModule['material'],hex:string,depth:number,solid=false)=>{
    if(hi-lo<.5||top-base<.5)return;
    const u=(lo+hi)/2,y=bottom+(base+top)/2;
    box(role,material,hex,axis==='x'?vec(u,y,edge):vec(edge,y,u),
      axis==='x'?vec(hi-lo,top-base,depth):vec(depth,top-base,hi-lo),solid);
  };
  const panel=(lo:number,hi:number,low:number,high:number)=>segment('wall',lo,hi,low,high,'plaster',color,18,true);
  let cursor=from;
  for(const op of [...openings].sort((a,b)=>a.at-b.at)){
    const left=op.at-op.width/2,right=op.at+op.width/2;
    panel(cursor,left,0,height);panel(left,right,0,op.sill);panel(left,right,op.head,height);
    const role=op.kind;
    segment(role,left-4,left+3,op.sill,op.head,'metal',trim,23);
    segment(role,right-3,right+4,op.sill,op.head,'metal',trim,23);
    segment(role,left,right,op.head-3,op.head+4,'metal',trim,23);
    if(role==='window'){
      segment(role,left,right,op.sill-4,op.sill+4,'metal',trim,27);
      segment(role,left+4,right-4,op.sill+4,op.head-4,'glass',glass,4,true);
      segment(role,op.at-2,op.at+2,op.sill,op.head,'metal',trim,14);
    }
    cursor=right;
  }
  panel(cursor,to,0,height);
}

const scaffold = [
  {kind:'box',role:'wall',material:'plaster',colorHex:white,sizeCm:vec(160,270,16),solid:true},
  {kind:'box',role:'floor',material:'wood',colorHex:wood,sizeCm:vec(140,16,140),solid:true},
  {kind:'box',role:'pillar',material:'concrete',colorHex:stone,sizeCm:vec(27,270,27),solid:true},
  {kind:'box',role:'window',material:'glass',colorHex:glass,sizeCm:vec(120,100,5),solid:true},
  {kind:'wedge',role:'roof',material:'metal',colorHex:trim,sizeCm:vec(300,95,250)},
  {kind:'box',role:'balcony',material:'concrete',colorHex:stone,sizeCm:vec(180,16,110),solid:true},
] as const satisfies readonly Omit<ModuleInput,'centerCm'>[];
export const WORLD_MODULE_KIT=scaffold;

function anchors(location:WorldLocationDef, shots: Array<[string,string,Vec3Cm,Vec3Cm]>) {
  location.cameraAnchors=shots.map(([anchorId,label,positionCm,targetCm])=>({anchorId,label,positionCm,targetCm}));
}

export function worldCameraFromAnchor(anchor: NonNullable<WorldLocationDef['cameraAnchors']>[number]): ShotCameraSpec3D {
  const shotType=anchor.anchorId.endsWith('establishing')?'establishing':anchor.anchorId.endsWith('wide')?'wide':anchor.anchorId.endsWith('close')?'close_up':'medium';
  return {shotType,moveType:'static',aspect:9/16,positionCm:anchor.positionCm,targetCm:anchor.targetCm,
    verticalFovDeg:anchor.verticalFovDeg??(shotType==='establishing'?52:shotType==='wide'||anchor.anchorId.endsWith('bedroom')?55:shotType==='close_up'?27:41)};
}

export function addSmartWorld(world: EpisodeWorldState,preset:SmartWorldPreset,lighting:SmartWorldLight='auto') {
  let suffix=1;
  while(world.locations.some(x=>x.locationId===`sw_${preset}_${suffix}`))suffix++;
  const id=`sw_${preset}_${suffix}`;
  const theme=preset==='house'?'indoor':preset==='city'?'urban':preset;
  const extent=preset==='city'?vec(3400,1500,4100):preset==='house'?vec(2400,950,2500):vec(3200,1700,3200);
  const origin=vec(-extent.x/2,0,-extent.z/2);
  const loc:WorldLocationDef={
    locationId:id,name:WORLD_PRESETS.find(item=>item[0]===preset)![1],kind:preset==='house'?'hybrid':'exterior',
    floorLevelCm:0,wallThicknessCm:0,hasCeiling:false,originCm:origin,sizeCm:extent,facingDeg:0,
    axes:{right:'+X',up:'+Y',forward:'+Z'},bounds:{minCm:vec(origin.x,-3500,origin.z),maxCm:vec(-origin.x,extent.y,-origin.z)},
    environment:{theme},floorTextureKind:preset==='city'?'concrete':'grass',
    palette:{floorHex:'#769258',groundHex:'#809762'},
    defaultLightingProfileId:'siang_outdoor',lightingSpec:smartWorldLighting(lighting),
    modules:[],zones:[],walkableAreas:[],stairs:[],
  };
  const props:WorldPropInstance[]=[];
  const modules=loc.modules!;
  const emit=(part:ModuleInput)=>modules.push({...part,id:`${id}_module_${modules.length+1}`});
  const box:BoxWriter=(role,material,colorHex,centerCm,sizeCm,solid,rotationDeg)=>
    emit({kind:'box',role,material,colorHex,centerCm,sizeCm,solid,rotationDeg});
  const form=(kind:WorldModule['kind'],material:WorldModule['material'],colorHex:string,c:Vec3Cm,d:Vec3Cm,r?:Vec3Cm,role:WorldModule['role']='terrain')=>
    emit({kind,role,material,colorHex,centerCm:c,sizeCm:d,rotationDeg:r});
  const prop=(propId:string,x:number,z:number,y=0,yaw=0,scale=1,colorOverrideHex?:string,openAngleDeg?:number)=>props.push({
    instanceId:`${id}_prop_${props.length+1}`,propId,locationId:id,positionCm:vec(x,y,z),rotationDeg:vec(0,yaw,0),
    scale:vec(scale,scale,scale),colorOverrideHex,initialState:openAngleDeg===undefined?undefined:{openAngleDeg},
  });
  const zone=(name:string,x0:number,z0:number,x1:number,z1:number,kind:string)=>loc.zones!.push({
    zoneId:`${id}_zone_${loc.zones!.length+1}`,name,minCm:vec(x0,0,z0),maxCm:vec(x1,900,z1),kind,
  });
  const path=(x:number,z:number,width:number,depth:number)=>box('floor','concrete','#B6AC9D',vec(x,1,z),vec(width,2,depth));

  if(preset==='house'){
    const W=520,N=-345,S=365,H=282;
    box('foundation','concrete','#8B9190',vec(0,-12,10),vec(1060,24,738));
    box('floor','wood','#AE7B55',vec(0,2,10),vec(1040,4,710));
    box('floor','fabric','#6C8382',vec(-253,4,-10),vec(236,2,300));
    box('floor','fabric','#B99C81',vec(268,4,94),vec(248,2,170));
    wall(box,'x',-W,W,S,0,H,[windowAt(-350,168),entry(-146),windowAt(265,185)]);
    wall(box,'x',-W,W,N,0,H,[windowAt(-260,190),windowAt(244,172)]);
    wall(box,'z',N,S,-W,0,H,[windowAt(100,175)]);
    wall(box,'z',N,S,W,0,H,[windowAt(30,135)]);
    wall(box,'z',N,S,0,0,H,[entry(84)],'#CABBA9');
    wall(box,'x',-W,W,S,300,243,[windowAt(-235,190,76,201),entry(221)],'#C5B3A1');
    wall(box,'x',-W,W,N,300,243,[windowAt(-258,180),windowAt(258,180)],'#C5B3A1');
    wall(box,'z',N,S,-W,300,243,[windowAt(-75,160)],'#C5B3A1');
    wall(box,'z',N,S,W,300,243,[windowAt(80,160)],'#C5B3A1');
    box('floor','concrete',stone,vec(0,291,10),vec(1068,18,750),true);
    loc.walkableAreas!.push({id:id+'_ground',label:'Lantai dasar',minX:-W,maxX:W,minZ:N,maxZ:S,yCm:4},
      {id:id+'_upper',label:'Lantai 2',minX:-W,maxX:W,minZ:N,maxZ:S,yCm:300},
      {id:id+'_balcony',label:'Balkon',minX:135,maxX:610,minZ:S,maxZ:502,yCm:300});
    box('balcony','concrete','#B9A48E',vec(372,288,430),vec(475,24,148),true);
    for(const x of [153,255,357,459,561,600]) box('balcony','metal',trim,vec(x,350,500),vec(5,100,5),true);
    box('balcony','metal',trim,vec(376,400,500),vec(456,5,6),true);
    box('balcony','metal',trim,vec(601,400,433),vec(6,5,139),true);
    loc.stairs!.push({stairId:id+'_stairs',minX:530,maxX:655,minZ:-95,maxZ:375,startYCm:0,endYCm:300,
      direction:'north',stepCount:17,colorHex:'#9E9180'});
    for(const x of [-425,420])box('pillar','concrete','#D1C1AB',vec(x,144,428),vec(24,288,24),true);
    box('roof','metal',trim,vec(-93,262,411),vec(705,17,127));
    form('wedge','metal','#394C59',vec(0,605,10),vec(1165,124,795),undefined,'roof');
    box('facade','metal','#384854',vec(0,547,9),vec(1160,14,797));
    box('facade','wood','#946953',vec(-34,137,376),vec(16,270,28));
    for(const x of [-480,-442,-404])box('facade','wood','#A57859',vec(x,144,380),vec(14,265,18));
    path(-146,595,152,435);
    prop('prop_door_interior',-197,365,0,0,1,undefined,84);
    prop('prop_bed_single',285,-188,4,0,1,'#788F94');
    prop('prop_nightstand_wood',432,-243,4);
    prop('prop_desk_wood',411,204,4,90);
    prop('prop_chair_wood',312,204,4,90);
    prop('prop_tree_stylized',-715,442,0,0,1.1);
    prop('prop_tree_stylized',715,-200,0,43,1.1);
    // Sofa and shelving are part of the house kit, with tactile materials and clear seats.
    box('detail','wood','#674D40',vec(-456,20,-35),vec(91,36,263),true);
    box('detail','fabric','#496B73',vec(-456,40,-35),vec(82,28,250),true);
    box('detail','fabric','#4D7B84',vec(-495,69,-35),vec(24,66,250),true);
    for(const z of [-166,96]) box('detail','fabric','#52767C',vec(-444,52,z),vec(79,28,17),true);
    for(const z of [-106,-35,35]) box('detail','fabric','#BE966C',vec(-483,66,z),vec(24,33,37));
    box('detail','wood','#75533F',vec(-257,52,180),vec(104,9,61),true);
    for(const x of [-301,-214])for(const z of [157,204])box('detail','wood',wood,vec(x,27,z),vec(7,47,7),true);
    for(const y of [44,90,136,182])box('detail','wood','#75533F',vec(-283,y,-313),vec(233,8,42),true);
    for(const x of [-402,-165])box('detail','wood',wood,vec(x,95,-313),vec(8,194,42),true);
    for(const [i,color] of ['#B9714D','#526985','#DEC18D','#899573','#AF6659'].entries()){
      box('detail','plastic',color,vec(-363+i*14,110,-306),vec(11,33+(i%2)*6,24));
    }
    zone('Ruang tamu',-510,-335,-10,355,'living');
    zone('Kamar tidur',10,-335,510,355,'bedroom');
    zone('Akses pintu',-200,235,-90,790,'route');
    zone('Koridor antarruang',-206,23,220,144,'route');
    loc.lightAnchors=[{anchorId:id+'_window',positionCm:vec(-340,243,480),targetCm:vec(-235,113,38),intensity:1.2}];
    anchors(loc,[
      [id+'_establishing','Fasad · establishing',vec(840,618,1590),vec(-26,291,382)],
      [id+'_wide','Ruang tamu · wide',vec(-137,190,321),vec(-276,108,12)],
      [id+'_bedroom','Kamar tidur',vec(449,185,335),vec(193,100,-132)],
      [id+'_close','Ruang tamu · close-up',vec(-166,148,202),vec(-273,129,8)],
    ]);
  } else if(preset==='city'){
    loc.palette={floorHex:'#8C9694',groundHex:'#8B9A80'};
    box('floor','asphalt','#394652',vec(0,1,0),vec(820,4,3760));
    for(let z=-1650;z<1780;z+=270)box('detail','concrete','#EEDDB0',vec(0,4,z),vec(13,2,105));
    for(const side of [-1,1]){
      box('floor','concrete','#CBC6B9',vec(side*548,10,0),vec(260,20,3760));
      box('facade','concrete','#E5D7BC',vec(side*420,12,0),vec(17,24,3760));
      loc.walkableAreas!.push({id:id+'_side_'+side,minX:side<0?-678:418,maxX:side<0?-418:678,minZ:-1880,maxZ:1880,yCm:20});
      for(const z of [-1340,-430,480,1390]){
        const x=side*1080,d=545;
        const ord=(z+1340)/910;
        const levels=2+(ord+ (side>0?1:0))%3;
        const top=levels*300;
        const face=x-side*320;
        const color=['#D9BEA7','#B5BFC0','#C6AC93','#ACB2BB'][ord];
        box('foundation','concrete','#AAA59C',vec(x,14,z),vec(656,28,d+20));
        loc.walkableAreas!.push({id:id+'_storey0_'+side+'_'+ord,
          minX:x-328,maxX:x+328,minZ:z-d/2-10,maxZ:z+d/2+10,yCm:28});
        for(let level=0;level<levels;level++){
          const floor=28+level*300;
          const front=[-178,0,178].map(offset=>level===0&&offset===0?entry(z+offset,126):windowAt(z+offset,137,level===0?65:76,221));
          wall(box,'z',z-d/2,z+d/2,face,floor,274,front,color);
          wall(box,'z',z-d/2,z+d/2,x+side*320,floor,274,[windowAt(z,152)],color);
          wall(box,'x',x-320,x+320,z-d/2,floor,274,[windowAt(x,155)],color);
          wall(box,'x',x-320,x+320,z+d/2,floor,274,[windowAt(x,155)],color);
          box('floor','concrete','#867D73',vec(x,floor-9,z),vec(640,18,d),level>0);
          box('facade','concrete','#F0DCC3',vec(face-side*8,floor+277,z),vec(34,23,d+19));
        }
        box('roof','metal',trim,vec(x,top+25,z),vec(668,24,d+30));
        box('facade','wood','#AD7150',vec(face-side*45,247,z),vec(116,14,235));
        for(const dz of [-235,235])box('pillar','concrete',white,vec(face-side*11,148,z+dz),vec(34,252,26),true);
        if(ord%2===0){
          prop('prop_tree_stylized',side*590,z-314,20,ord*23,.83);
          prop('prop_street_lamp',side*449,z+304,20,side*90,.86);
        }
      }
    }
    for(let x=-350;x<=350;x+=80)box('detail','concrete','#F6EAD9',vec(x,4,955),vec(42,2,184));
    zone('Koridor kendaraan',-406,-1870,406,1870,'route');
    zone('Trotoar timur',426,-1870,666,1870,'sidewalk');
    anchors(loc,[
      [id+'_establishing','Jalan · establishing',vec(-160,389,1684),vec(-25,170,-1110)],
      [id+'_medium','Trotoar · medium',vec(256,158,764),vec(524,115,385)],
    ]);
  } else {
    const sky=preset==='sky'||preset==='fantasy';
    const cavern=preset==='underground', below=preset==='underwater';
    loc.environment={theme,finiteGround:sky,hideBaseFloor:sky,hoverCm:preset==='fantasy'?35:below?24:undefined,
      fogRangeCm:below?[550,3600]:cavern?[600,2500]:sky?[3200,13500]:undefined};
    if(sky){
      loc.palette={skyHex:'#92B9EE',fogHex:'#C0D9F3'};
      loc.lightingSpec=smartWorldLighting(lighting==='auto'?'fantasy':lighting);
      form('rock','stone','#777483',vec(0,-550,7),vec(1350,840,1040),vec(10,15,8));
      form('rock','stone','#96978D',vec(-270,-258,41),vec(900,400,794),vec(13,23,3));
      form('rock','soil','#8F795E',vec(210,-222,110),vec(980,339,820),vec(5,14,4));
      box('terrain','grass','#7FA56A',vec(0,-17,0),vec(925,34,650));
      for(const [x,z] of [[-430,-265],[430,-265],[-430,265],[430,265],[0,-314],[0,322]]){
        form('rock','grass','#7C9B5A',vec(x,-30,z),vec(208,78,180),vec(0,40,6));
      }
      loc.walkableAreas!.push({id:id+'_meadow',minX:-441,maxX:441,minZ:-310,maxZ:310,yCm:0});
      for(let i=0;i<28;i++){
        const az=i*2.39996, radius=900+(i%8)*365;
        const x=Math.cos(az)*radius,z=Math.sin(az)*radius;
        for(const [dx,dy,dz,w] of [[0,0,0,510],[-166,48,26,362],[170,-11,35,288],[4,70,-53,304]])
          form('cloud','cloud',i%4===0?'#DFE9F4':'#F2F6FA',vec(x+dx,-670-(i%4)*135+dy,z+dz),vec(w,128+(i%3)*38,w*.58));
      }
      path(0,70,133,532);
      for(const z of [-136,-20,96])box('detail','stone','#DED3B5',vec(0,4,z),vec(135,7,78));
      for(const x of [-169,169]){
        box('foundation','stone','#C8BAA2',vec(x,14,-193),vec(73,28,77));
        box('pillar','stone','#CEC4AC',vec(x,137,-193),vec(47,248,53),true);
        box('facade','stone','#DBCCB0',vec(x,262,-193),vec(62,16,62));
      }
      box('facade','stone','#CCB99F',vec(0,278,-193),vec(392,28,63));
      form('wedge','stone','#E0CDB0',vec(0,313,-193),vec(396,48,63),undefined,'roof');
      prop('prop_tree_stylized',-322,-175,0,22,.78,'#748F62');
      prop('prop_tree_stylized',290,62,0,100,.65,'#829D69');
      prop('prop_street_lamp',-77,222,0,90,.57);
      prop('prop_street_lamp',77,222,0,-90,.57);
      zone('Jalur ke gerbang',-74,-202,74,315,'route');
      anchors(loc,[
        [id+'_establishing','Pulau · establishing',vec(1190,493,1800),vec(0,-132,-3)],
        [id+'_medium','Gerbang · medium',vec(0,153,342),vec(0,105,-20)],
      ]);
    } else if(cavern||below) {
      loc.floorTextureKind='concrete';
      loc.palette={floorHex:below?'#537E75':'#726C67',groundHex:below?'#3B6E70':'#494954',
        skyHex:below?'#16495C':'#222632',fogHex:below?'#267283':'#464252'};
      loc.lightingSpec=smartWorldLighting(lighting==='auto'?'night':lighting);
      for(let i=0;i<20;i++){
        const a=i*2.39996,r=620+(i%6)*142;
        form('rock','stone',i%2?'#435863':'#6C6769',vec(Math.cos(a)*r,110,Math.sin(a)*r),vec(250,250+(i%4)*108,244),vec(12,38*i,17));
        if (cavern)form('rock','stone','#504D56',vec(Math.cos(a)*r,720,Math.sin(a)*r),vec(290,430,340),vec(26,20*i,34));
        else form('rock','plastic',i%2?'#A67D87':'#6C9C89',vec(Math.cos(a)*r*.68,48,Math.sin(a)*r*.68),vec(65,94,70),vec(25,34*i,12));
      }
      prop('prop_street_lamp',-255,-162,0,0,.53);
    } else {
      if(preset==='water'){
        loc.floorTextureKind='none';loc.palette={floorHex:'#C4B797',groundHex:'#BBD0AD'};
        box('terrain','water','#5CA3B3',vec(691,0,-100),vec(1790,6,2900));
        path(-337,120,150,1600);
        zone('Permukaan air',-185,-1450,1550,1300,'no_placement');
      }
      const count=preset==='forest'?20:preset==='mountain'?13:9;
      for(let i=0;i<count;i++){
        const a=i*2.39996,r=555+i*41;
        const x=Math.cos(a)*r,z=Math.sin(a)*r;
        if(preset==='water'&&x>-235)continue;
        prop('prop_tree_stylized',x,z,0,i*27,.63+(i%4)*.14);
      }
      if(preset==='forest')for(let i=0;i<18;i++){
        const a=i*2.39996,r=290+i*42;
        form('rock','grass',i%2?'#608447':'#779459',vec(Math.cos(a)*r,10,Math.sin(a)*r),vec(107,35,76),vec(17,i*31,4));
      }
      if(preset==='mountain')for(const [x,z,h] of [[-920,-1220,940],[-240,-1360,1230],[450,-1320,1080],[1140,-920,820]]){
        form('rock','stone','#819391',vec(x,h*.34,z),vec(960,h,810),vec(14,x*.1,-11));
        form('rock','stone','#C7D2D2',vec(x,h*.70,z-10),vec(448,h*.43,387),vec(18,x*.1,0));
      }
      if(preset==='rural'){
        path(0,24,250,2530);
        for(const x of [-490,487])for(let z=-920;z<980;z+=160)box('terrain','soil','#927358',vec(x,6,z),vec(441,12,86));
      }
    }
  }
  if(!loc.cameraAnchors?.length)anchors(loc,[[id+'_establishing','Lingkungan · establishing',vec(780,450,1400),vec(0,145,-180)]]);
  return {
    location:loc,
    world:{...world,defaultLocationId:world.defaultLocationId??id,locations:[...world.locations,loc],
      propInstances:[...world.propInstances,...props]},
  };
}

import type {Vec3Cm,WorldPropDef,WorldPropPart,WorldTextureKind} from '../types/productionLayout';

export const v=(x:number,y:number,z:number):Vec3Cm=>({x,y,z});
type P=WorldPropPart;
type Shape=P['shape'];
type Cat='road'|'vegetation'|'vehicle'|'exterior'|'interior';
export type PropCatalogEntry={id:string;label:string;category:Cat;propId:string;definition?:WorldPropDef};
const wood='#A27750', dark='#41454E', ash='#BBC1BF', white='#EDE6D7', glass='#81ADBC', leaf='#60904B', stone='#899092';
const part=(shape:Shape,x:number,y:number,z:number,w:number,h:number,d:number,colorHex:string,textureKind:WorldTextureKind='none',rotationDeg?:Vec3Cm):P=>({
  name:shape,shape,positionCm:v(x,y,z),sizeCm:v(w,h,d),colorHex,rotationDeg,
  material:{textureKind,roughness:textureKind==='glass'?.32:textureKind==='wood'?.62:.79,opacity:textureKind==='glass'?.62:1},
});
const b=(x:number,y:number,z:number,w:number,h:number,d:number,color:string,t?:WorldTextureKind,r?:Vec3Cm)=>part('box',x,y,z,w,h,d,color,t,r);
const o=(x:number,y:number,z:number,w:number,h:number,d:number,color:string,t?:WorldTextureKind,r?:Vec3Cm)=>part('ellipsoid',x,y,z,w,h,d,color,t,r);
const c=(x:number,y:number,z:number,w:number,h:number,d:number,color:string,t?:WorldTextureKind,r?:Vec3Cm)=>part('cylinder',x,y,z,w,h,d,color,t,r);
const taper=(x:number,y:number,z:number,w:number,h:number,d:number,color:string)=>part('cone',x,y,z,w,h,d,color);
const reuse=(id:string,label:string,category:Cat,propId:string):PropCatalogEntry=>({id,label,category,propId});
const entry=(id:string,label:string,category:Cat,dimensionsCm:Vec3Cm,parts:P[],options:Partial<WorldPropDef>={}):PropCatalogEntry=>{
  const propId='p25b_'+id;
  return {id,label,category,propId,definition:{
    propId,name:label,category:category==='vehicle'?'vehicle':category==='road'?'road':'generic',
    source:'parametric',shape:'composite',pivot:'bottom_center',dimensionsCm,
    parts:parts.map((p,i)=>({...p,name:id+'_'+(i+1)})),collider:{enabled:category!=='road',shape:category==='road'?'none':'obb',
      layer:category==='interior'?'furniture':'static'},...options,
  }};
};
const footing=(w:number,d:number,h=8,color='#454E56',texture:WorldTextureKind='asphalt')=>b(0,h/2,0,w,h,d,color,texture);
const stripe=(x:number,z:number,w:number,d:number,color='#EBDEAA',y=8.5)=>b(x,y,z,w,1,d,color);
const road=(id:string,label:string,w:number,d:number,parts:P[],h=18)=>entry(id,label,'road',v(w,h,d),parts);
const roadKit=()=>{
  const variations:PropCatalogEntry[]=[
    reuse('road-straight','Jalan aspal lurus','road','prop_road_segment'),
    reuse('walk-concrete','Trotoar beton','road','prop_sidewalk_segment'),
    road('road-two-lane','Jalan dua lajur',680,960,[footing(680,960),...[-350,-120,110,340].map(z=>stripe(0,z,12,104)),
      stripe(-310,0,10,960,'#E2DDD0'),stripe(310,0,10,960,'#E2DDD0')]),
    road('road-four-lane','Jalan empat lajur',1360,960,[footing(1360,960),stripe(-10,0,7,960),stripe(10,0,7,960),
      ...[-320,320].flatMap(x=>[-350,-120,110,340].map(z=>stripe(x,z,9,110,'#ECE6D8')))]),
    road('road-dirt','Jalan tanah pedesaan',440,920,[footing(440,920,8,'#A78A63','concrete'),
      b(-118,8.5,0,57,2,920,'#8F795F','concrete'),b(118,8.5,0,57,2,920,'#8F795F','concrete')]),
    road('road-alley','Gang paving',340,760,[footing(340,760,7,'#9B9188','brick'),b(0,8,0,32,3,760,'#6B6C70','concrete')]),
    road('road-t','Persimpangan T',940,940,[footing(940,450),b(0,4,-347.5,450,8,245,'#454E56','asphalt'),stripe(0,-350,8,227)]),
    road('road-cross','Persimpangan silang',1000,1000,[footing(1000,490),...[-372.5,372.5].map(z=>b(0,4,z,490,8,255,'#454E56','asphalt')),
      ...[-398,398].map(x=>stripe(x,0,140,9)),...[-398,398].map(z=>stripe(0,z,9,140))]),
    road('road-curve','Tikungan 90°',940,940,Array.from({length:11},(_,i)=>{
      const a=i*Math.PI/20;return b(-470+Math.cos(a)*585,4,-470+Math.sin(a)*585,355,8,96,'#454E56','asphalt',v(0,-a*180/Math.PI,0));
    })),
    road('road-roundabout','Bundaran',1110,1110,[c(0,3,0,1110,6,1110,'#454E56','asphalt'),c(0,17,0,475,28,475,'#B5B3AA','concrete'),
      c(0,34,0,435,7,435,'#6D9259','grass')],38),
    road('road-zebra','Penyeberangan zebra',670,176,Array.from({length:9},(_,i)=>stripe((i-4)*74,0,38,176,'#EFEADF',1)),2),
    road('walk-bike','Jalur sepeda',165,710,[footing(165,710,6,'#547E79','concrete'),...[-225,0,225].map(z=>stripe(0,z,5,112,'#D7E6CF',6.5))]),
    road('walk-ramp','Ramp trotoar',170,157,[b(0,7,0,170,12,157,'#C3BCAD','concrete',v(-5,0,0)),
      ...[-38,0,38].map(x=>b(x,13,45,22,3,29,'#D9B465','concrete'))]),
    road('walk-tactile','Paving taktil',54,245,[footing(54,245,5,'#CEA34C','concrete'),...[-15,0,15].flatMap(x=>[-96,-48,0,48,96].map(z=>c(x,5,z,7,4,7,'#E9BD62')))],8),
    road('road-parking','Modul petak parkir',900,510,[footing(900,510),...[-440,-145,145,440].map(x=>stripe(x,0,8,510,'#ECE5CE'))]),
    road('road-bus-bay','Teluk halte',330,1280,[footing(330,1280),stripe(-158,0,7,1280,'#DFBA70'),
      ...[-420,-140,140,420].map(z=>stripe(148,z,8,116,'#EFE7D7'))]),
    road('road-median','Median jalan hijau',126,750,[footing(126,750,16,'#C4C4B7','concrete'),b(0,17,0,103,9,731,'#5B8052','grass')],24),
    road('road-drain','Saluran drainase',56,260,[footing(56,260,7,'#585E61','concrete'),
      ...Array.from({length:12},(_,i)=>b(0,8,-117+i*21,49,5,6,'#313D43'))],12),
    road('road-bridge','Segmen jembatan modular',540,940,[footing(540,940,20,'#92938B','concrete'),
      ...[-248,248].flatMap(x=>[b(x,55,0,12,10,940,dark),...[-432,-218,0,218,432].map(z=>b(x,39,z,10,42,10,dark))])],63),
    road('road-bump','Polisi tidur',368,79,[b(0,4,0,368,8,79,'#3E454D'),...[-144,-48,48,144].map(x=>b(x,9,0,43,2,64,'#DBB760'))],12),
  ];
  return variations;
};

const plant=(id:string,label:string,kind:string,h:number,w:number,color:string,index:number)=>{
  const p:P[]=[];
  const trunk='#76563E', green2=index%2?'#5D814B':'#89A55F';
  if(kind==='fir'){
    p.push(c(0,h*.32,0,w*.11,h*.64,w*.11,trunk,'wood'));
    for(let i=0;i<4;i++)p.push(taper(i%2*4,h*(.43+i*.15),0,w*(1-i*.16),h*.45,w*(1-i*.16),i%2?color:green2));
  } else if(kind==='palm'){
    for(let i=0;i<5;i++)p.push(c(i*10,h*(.1+i*.16),0,w*.12*(1-i*.1),h*.21,w*.105,trunk,'wood',v(0,0,-12)));
    for(let j=0;j<8;j++){
      const a=j*2.39996;
      p.push(o(40+Math.cos(a)*w*.27,h*(.88+(j%3)*.04),Math.sin(a)*w*.27,w*.64,13,w*.18,j%2?color:green2,'grass',v(0,-a*180/Math.PI,12)));
    }
  } else if(kind==='bamboo'){
    for(let i=0;i<7;i++){
      const x=((i%3)-1)*w*.27,z=(i%4-1.5)*w*.16,H=h*(.68+i*.045);
      p.push(c(x,H/2,z,9,H,9,'#758552'));
      for(let y=30;y<H;y+=48)p.push(c(x,y,z,12,3,12,'#5E6D42'));
      for(let j=0;j<3;j++)p.push(o(x+22*(j%2?1:-1),H-24*j,z+8,53,10,32,j%2?color:green2,'grass',v(0,12*j,16)));
    }
  } else if(['grass','fern','flowers','reed','cactus'].includes(kind)){
    for(let i=0;i<11;i++){
      const a=i*2.39996,x=Math.cos(a)*w*(i%5)/11,z=Math.sin(a)*w*(i%5)/11,H=h*(.55+(i%7)*.065);
      if(kind==='grass'||kind==='fern')p.push(o(x,H*.48,z,w*.09,H,w*.085,i%2?color:green2,'grass',v(-17,i*37,(i%7-3)*9)));
      else{
        p.push(c(x,H/2,z,kind==='cactus'?w*.17:3,H,kind==='cactus'?w*.17:3,color));
        p.push(o(x,H,z,w*(kind==='flowers'?.20:.12),kind==='reed'?h*.21:h*.12,w*.13,
          kind==='flowers'?(i%2?'#E0A779':'#DF8292'):kind==='reed'?'#94704C':green2));
      }
    }
  } else {
    const tree=kind!=='shrub'&&kind!=='hedge';
    if(tree)p.push(c(0,h*.32,0,w*.10,h*.64,w*.10,trunk,'wood'));
    for(let i=0;i<(kind==='hedge'?13:9);i++){
      const a=i*2.39996,dr=kind==='hedge'?w*.4:w*.27;
      const x=kind==='hedge'?((i%7)-3)*w*.14:Math.cos(a)*dr,z=Math.sin(a)*dr*(kind==='hedge'?.42:1);
      if(tree&&i<5)p.push(c(x*.46,h*.53,z*.46,9,h*.29,9,trunk,'wood',v(0,-a*180/Math.PI,28)));
      p.push(o(x,h*(tree?.73+(i%5)*.046:.40+(i%4)*.095),z,w*(kind==='hedge'?.28:.47),h*(kind==='cypress'?.57:.34),
        w*.46,i%4===0?green2:color,'grass',v(0,i*14,i%3*9)));
    }
  }
  return entry(id,label,'vegetation',v(w,h,kind==='hedge'?w*.55:w),p,{
    category:'tree',collider:{enabled:['broad','fir','palm','cypress','bamboo','hedge'].includes(kind),shape:'obb',
      sizeCm:v(kind==='hedge'?w*.9:w*.16,h*.65,kind==='hedge'?w*.43:w*.16),layer:'static'},
  });
};
const vegetation:PropCatalogEntry[]=[
  reuse('tree-stylized','Pohon stylized', 'vegetation','prop_tree_stylized'),
  ...([
    ['oak','Ek bertajuk lebar','broad',440,295,'#597D45'],['maple','Mapel musim semi','broad',375,235,'#799547'],
    ['autumn','Mapel musim gugur','broad',383,278,'#AC7147'],['pine','Pinus tinggi','fir',510,228,'#49755D'],
    ['spruce','Cemara alpine','fir',344,230,'#537F75'],['cypress','Cypress ramping','cypress',450,125,'#557449'],
    ['palm','Palem kelapa','palm',495,248,'#698A41'],['date-palm','Palem kurma','palm',380,310,'#94A356'],
    ['bamboo','Rumpun bambu','bamboo',392,106,'#729C57'],['birch','Birch muda','broad',385,178,'#8B9F62'],
    ['shrub','Semak taman','shrub',105,163,'#6A8C51'],['hedge','Pagar hidup','hedge',108,245,'#547748'],
    ['fern','Pakis lantai hutan','fern',69,103,'#689456'],['tall-grass','Rumput liar tinggi','grass',54,89,'#819C50'],
    ['dune-grass','Rumput gumuk','grass',45,75,'#A4AA69'],['wildflowers','Bunga padang','flowers',49,84,'#638758'],
    ['lavender','Rumpun lavender','flowers',71,102,'#66806D'],['reeds','Gelagah tepi air','reed',113,97,'#899D5C'],
    ['cactus','Kaktus bercabang','cactus',153,95,'#779267'],
  ] as const).map(([id,label,kind,height,width,color],i)=>plant(id,label,kind,height,width,color,i)),
];

const vehicle=(id:string,label:string,kind:string,W:number,H:number,D:number,color:string)=>{
  const bus=kind==='bus'||kind==='van',truck=kind==='truck'||kind==='ambulance'||kind==='fire';
  const wheel=H*(bus?.105:.156),cab=truck?D*.37:D*.52,front=D*.32;
  const p:P[]=[b(0,wheel+22,0,W*.91,26,D*.93,dark),
    b(0,H*.34,0,W*.94,H*.30,D*.956,color),
    b(0,H*.35,0,W*.98,H*.12,D*.96,kind==='police'?'#344761':color)];
  const center=truck?front-cab*.24:bus?0:-D*.05;
  const span=truck?cab:bus?D*.84:cab;
  const bottom=H*.50,top=H*.95,half=W*.447,windshield=center+span*.50;
  const role=(part:P,partRole:P['partRole']):P=>({...part,partRole});
  p.push(role(b(0,top,center,W*.88,7,span,color),'cabin_roof'),
    b(0,bottom-1,center,W*.88,5,span,dark),
    b(0,H*.39,D*.38,W*.90,H*.16,D*.23,color),
    b(0,H*.43,-D*.389,W*.90,H*.14,D*.2,color));
  for(const x of [-half,half]){
    for(const z of [center-span*.48,center+span*.48]){
      p.push(b(x,(bottom+top)/2,z,6,top-bottom,7,color));
    }
    const driverSide=x<0;
    const doorZ=center+span*.18;
    const doorLength=span*(bus?.22:.38);
    p.push(role(b(x,H*.56,doorZ,5,H*.17,doorLength,color),'cabin_door'),
      role(b(x,H*.74,doorZ,3,H*.20,doorLength,glass,'glass'),'cabin_door'),
      role(b(x+(driverSide?-4:4),H*.62,doorZ-doorLength*.30,3,4,13,dark),'cabin_door'),
      b(x,H*.69,center-span*.28,3,H*.27,span*.34,glass,'glass'));
    if(bus)for(const z of [-.40,-.28,-.14,0,.30,.42]){
      p.push(b(x,H*.71,center+span*z,4,H*.31,5,color));
    }
  }
  p.push(b(0,H*.73,windshield,W*.86,H*.31,4,glass,'glass'),
    b(0,H*.73,center-span*.5,W*.86,H*.31,4,glass,'glass'),
    b(0,H*.62,windshield-19,W*.79,11,30,dark));
  if(truck)p.push(b(0,H*.60,-D*.275,W*.94,H*(kind==='truck'?.60:.48),D*.405,kind==='fire'?'#A63832':kind==='ambulance'?'#E6E9DE':'#B6B5A6'));
  const seatY=bottom+H*.086,driverZ=center+span*.15;
  const seatPoints=[[-W*.22,driverZ],[W*.22,driverZ]];
  if(bus||!truck)for(const z of (kind==='bus'?[-.35,-.22,-.08]:[-.29])){
    seatPoints.push([-W*.22,center+span*z],[W*.22,center+span*z]);
  }
  for(const [x,z] of seatPoints){
    p.push(b(x,seatY,z,W*.29,H*.10,32,'#69676A','fabric'),
      b(x,seatY+H*.105,z-17,W*.29,H*.25,7,'#565760','fabric',v(9,0,0)));
  }
  p.push(role(part('torus',-W*.22,H*.68,driverZ+30,30,7,30,dark),'steering'),
    b(-W*.22,H*.68,driverZ+40,6,5,21,dark));
  for(const z of [-D*.31,D*.31])for(const x of [-W*.46,W*.46]){
    p.push(role(c(x,wheel,z,wheel*2,wheel*.59,wheel*2,'#292F36','none',v(0,0,90)),'wheel'),
      role(c(x*1.04,wheel,z,wheel*1.18,wheel*.64,wheel*1.18,'#A5AEB0','none',v(0,0,90)),'wheel'));
  }
  for(const x of [-W*.35,W*.35]){
    p.push(b(x,H*.39,D*.485,W*.22,H*.092,5,'#FAE5B2'));
    p.push(b(x,H*.39,-D*.485,W*.20,H*.073,5,'#B75545'));
    if(!bus&&!truck)p.push(b(x*1.41,H*.65,D*.15,W*.10,H*.075,18,dark));
  }
  p.push(b(0,H*.29,D*.482,W*.57,H*.13,6,'#8C9A9B'));
  if(['police','ambulance','fire'].includes(kind)){
    p.push(b(-W*.15,H*.975,D*.13,W*.28,12,26,'#537EC6'),b(W*.15,H*.975,D*.13,W*.28,12,26,'#CE5E50'));
  }
  if(kind==='fire')for(let i=0;i<8;i++)p.push(b(0,H*.88,-D*.48+i*28,W*.51,7,9,'#C3C6BB'));
  const interactionAnchors:NonNullable<WorldPropDef['interactionAnchors']>=seatPoints.map(([x,z],i)=>({
    anchorId:i===0?'driver_seat':`passenger_seat_${i}`,type:'seat',localPositionCm:v(x,seatY+H*.05,z),
    approachPositionCm:v((x<0?-1:1)*(half+38),0,driverZ+12),approachYawDeg:x<0?90:-90,
  }));
  for(const side of [-1,1])interactionAnchors.push({
    anchorId:side>0?'pedal_left':'pedal_right',type:'foot',
    localPositionCm:v(-W*.22+side*12,bottom+(H*.031),driverZ+45),
  });
  for(const side of [-1,1])for(const type of ['entry','exit'] as const){
    interactionAnchors.push({anchorId:(side<0?'driver_':'passenger_')+type,type,localPositionCm:v(side*(half+38),0,driverZ+12)});
  }
  const spec=entry(id,label,'vehicle',v(W,H,D),p,{interactionAnchors,material:{roughness:.40,metalness:.24}});
  return id==='compact'?{...spec,propId:'prop_vehicle_compact',definition:{...spec.definition!,propId:'prop_vehicle_compact'}}:spec;
};
const vehicles=[
  vehicle('compact','Mobil kompak','compact',180,145,380,'#5B82A6'),
  vehicle('sedan','Sedan','sedan',183,149,457,'#6C8293'),vehicle('taxi','Taksi','taxi',180,152,439,'#E0AC4A'),
  vehicle('suv','SUV','suv',197,185,488,'#697769'),vehicle('van','Van pengiriman','van',205,228,505,'#C1B39B'),
  vehicle('bus','Bus kota','bus',249,299,935,'#548F8F'),vehicle('truck','Truk boks','truck',248,330,732,'#6C8C9F'),
  vehicle('ambulance','Ambulans','ambulance',222,266,540,'#F0EBDF'),vehicle('patrol','Mobil patroli','police',188,153,467,'#D8E1DF'),
  vehicle('fire-truck','Mobil pemadam','fire',246,306,689,'#B7423B'),
];

const legs=(w:number,d:number,h:number,color=dark):P[]=>[-1,1].flatMap(x=>[-1,1].map(z=>b(x*(w/2-8),h/2,z*(d/2-8),7,h,7,color)));
const seat=(w:number,h:number,d:number,color:string,arm=false):P[]=>[
  ...legs(w,d,h*.44), b(0,h*.44,0,w,d*.12,d,color,'fabric'),
  b(0,h*.70,-d*.46,w,h*.48,12,color,'fabric'),
  ...(arm?[-1,1].map(x=>b(x*(w/2-5),h*.58,0,12,14,d,color,'fabric')):[]),
];
const exterior=(id:string,label:string,w:number,h:number,d:number,parts:P[])=>entry(id,label,'exterior',v(w,h,d),parts);
const post=(x:number,z:number,h:number,r=8,color=dark)=>c(x,h/2,z,r,h,r,color);
const lamps=(h:number,color=dark)=>[c(0,5,0,34,10,34,stone),post(0,0,h-18,9,color),
  b(0,h-15,0,29,22,29,'#F0CF8E'),b(0,h-4,0,37,7,37,color)];
const walledPlanter=(w:number,h:number,d:number)=>[
  b(0,7,0,w,14,d,stone,'concrete'), ...[-1,1].flatMap(s=>[
    b(s*(w/2-5),h/2,0,10,h,d,stone,'concrete'),b(0,h/2,s*(d/2-5),w,h,10,stone,'concrete')]),
  b(0,h-8,0,w-13,8,d-13,'#8B7458','concrete'),...[-1,0,1].map(i=>o(i*w*.27,h+18,0,w*.31,43,d*.73,leaf,'grass')),
];
const exteriorProps:PropCatalogEntry[]=[
  reuse('lamp-street','Lampu jalan','exterior','prop_street_lamp'),
  reuse('fence','Pagar modul lama','exterior','prop_fence_segment'),
  exterior('bench','Bangku taman',155,91,57,seat(155,88,57,'#987050',true).map(p=>({...p,material:{textureKind:'wood',roughness:.68}}))),
  exterior('bollard','Bollard trotoar',34,87,34,[c(0,5,0,34,10,34,stone),post(0,0,81,18),c(0,65,0,19,8,19,'#E1C570')]),
  exterior('trash-outdoor','Tempat sampah kota',51,104,51,[c(0,44,0,48,82,48,'#547367'),c(0,88,0,51,12,51,dark),b(0,87,19,32,13,11,'#292F35')]),
  exterior('slow-sign','Rambu jalan',62,232,42,[post(0,0,225,7),c(0,198,0,60,6,60,'#CE6953','none',v(90,0,0)),b(0,198,4,39,7,3,white)]),
  exterior('traffic-light','Lampu lalu lintas',54,338,45,[post(-9,0,324),b(0,276,0,30,96,20,dark),...[['#C75445',307],['#DEBD5B',278],['#73A579',248]].map(([color,y])=>c(0,Number(y),11,19,4,19,String(color),'none',v(90,0,0)))]),
  exterior('bus-shelter','Shelter halte',330,270,135,[...[-150,150].map(x=>b(x,120,-56,10,240,10,dark)),
    b(0,187,-60,286,95,6,glass,'glass'),b(0,248,-7,330,20,134,'#698E9D'),
    ...legs(227,43,44),b(0,46,-13,227,7,43,wood,'wood')]),
  exterior('hydrant','Hidran',48,88,48,[c(0,35,0,26,65,26,'#AC554A'),c(0,68,0,34,15,34,'#D77456'),
    ...[-1,1].map(x=>c(x*17,44,0,18,12,18,'#AA5943','none',v(0,0,90)))]),
  exterior('mailbox','Kotak surat luar',51,123,49,[post(0,0,111,8),b(0,102,0,50,38,44,'#526A76'),b(0,106,23,37,7,4,dark),b(0,123,0,47,7,44,'#737C82')]),
  exterior('planter','Pot persegi',110,69,48,walledPlanter(110,39,48)),
  exterior('flowerpot','Pot bunga bulat',58,82,58,[c(0,19,0,48,38,48,'#AC7159'),c(0,38,0,56,7,56,'#C38467'),
    ...[-1,0,1].flatMap(i=>[post(i*11,0,67,3,leaf),o(i*11,69,0,25,16,21,'#E89E86')])]),
  exterior('bike-rack','Rak sepeda',158,63,45,[-55,0,55].flatMap(x=>[
    b(x-14,27,0,7,53,6,dark),b(x+14,27,0,7,53,6,dark),b(x,53,0,33,7,7,ash)])),
  exterior('swing','Ayunan',260,247,157,[...[-1,1].flatMap(x=>[-1,1].map(z=>b(x*112,120,z*36,9,248,9,'#866B58','wood',v(z*14,0,0)))),
    b(0,234,0,256,11,11,dark),...[-68,-24,24,68].map(x=>b(x,145,0,2.6,176,2.6,ash)),
    ...[-46,46].map(x=>b(x,56,0,47,8,32,wood,'wood'))]),
  exterior('slide','Perosotan',134,166,264,[...legs(94,87,122),b(0,123,-22,98,12,78,'#777D80'),
    b(0,72,63,69,6,181,'#D2A253','none',v(34,0,0)),...Array.from({length:6},(_,i)=>b(0,14+i*18,-115+i*16,59,6,22,'#6F8888'))]),
  exterior('fountain','Air mancur taman',290,185,290,[c(0,20,0,288,40,288,stone,'concrete'),
    c(0,41,0,257,5,257,glass,'glass'),c(0,72,0,43,67,43,ash),c(0,104,0,127,15,127,stone,'concrete'),
    c(0,118,0,19,24,19,glass,'glass'),o(0,141,0,19,15,19,glass,'glass')]),
  exterior('barrier','Pembatas beton',202,82,57,[b(0,13,0,202,26,57,stone,'concrete'),b(0,48,0,194,51,31,'#A1998F','concrete'),
    b(0,77,0,180,9,24,'#BDB4A6','concrete')]),
  exterior('cone','Kerucut lalu lintas',42,68,42,[b(0,4,0,42,7,42,dark),taper(0,35,0,32,59,32,'#D4854C'),c(0,33,0,23,9,23,white)]),
  exterior('parcel-bin','Kotak paket',63,151,56,[b(0,66,0,63,133,56,'#6F8B95'),b(0,115,29,53,34,3,'#A4BDC8'),b(10,114,31,22,5,5,dark),b(0,143,0,66,10,59,'#576D76')]),
  exterior('kiosk','Kios kecil',245,255,169,[b(0,13,0,244,26,169,'#A39887','concrete'),b(0,114,-81,236,208,9,wood,'wood'),
    ...[-112,112].map(x=>b(x,116,0,10,221,155,wood,'wood')),b(0,98,76,233,9,29,wood,'wood'),
    ...[-2,-1,0,1,2].map(i=>b(i*47,224,27,47,18,174,i%2?'#CAA676':'#965F53','fabric',v(8,0,0)))]),
  exterior('umbrella','Payung teras',220,223,220,[c(0,9,0,43,18,43,stone),post(0,0,219,7),
    taper(0,195,0,220,49,220,'#BD806D'),c(0,174,0,215,7,215,'#CEA090','fabric')]),
  exterior('signboard','Papan informasi taman',147,174,38,[...[-63,63].map(x=>post(x,0,165,12,wood)),b(0,118,0,143,75,8,wood,'wood'),b(0,118,4,124,61,3,'#A3AC87')]),
  exterior('gate','Gerbang pagar',249,176,28,[...[-117,117].flatMap(x=>[b(x,82,0,14,164,15,dark),o(x,167,0,17,14,17,dark)]),
    ...Array.from({length:11},(_,i)=>b(-100+i*20,72,0,6,130-i%3*5,8,dark)),
    ...[33,101].map(y=>b(0,y,0,220,7,8,dark))]),
  exterior('market-crate','Peti pasar',82,59,58,[b(0,7,0,82,12,58,wood,'wood'),...[-1,1].flatMap(x=>[b(x*37,28,0,7,49,56,wood,'wood'), b(0,28,x*26,81,47,7,wood,'wood')]),
    ...[-23,0,23].map(x=>o(x,48,0,27,22,34,'#C99256'))]),
  exterior('garden-lantern','Lampion taman',45,130,45,lamps(130,'#72675B')),
];

const interior=(id:string,label:string,w:number,h:number,d:number,parts:P[],category:WorldPropDef['category']='generic')=>
  entry(id,label,'interior',v(w,h,d),parts,{category,interactionAnchors:category==='chair'?[{
    anchorId:'seat',type:'seat',localPositionCm:v(0,h*.50,0),approachPositionCm:v(0,0,d*.5+35),approachPose:'sit',
  }]:undefined});
const table=(w:number,h:number,d:number,color=wood)=>[...legs(w,d,h-8,wood),b(0,h-4,0,w,8,d,color,'wood')];
const cabinet=(w:number,h:number,d:number,color=wood)=>[b(0,h/2,0,w,h,d,color,'wood'),
  ...[-1,1].flatMap(x=>[b(x*w*.25,h*.51,d*.51,w*.48,h*.92,3,color,'wood'),b(x*7,h*.5,d*.54,3,h*.16,3,dark)])];
const shelves=(w:number,h:number,d:number,levels:number)=>[
  ...[-1,1].map(x=>b(x*(w/2-4),h/2,0,8,h,d,wood,'wood')),
  b(0,h*.49,-d*.47,w,h*.95,6,'#B99778','wood'),
  ...Array.from({length:levels},(_,i)=>b(0,i*(h-8)/(levels-1)+4,0,w,8,d,wood,'wood')),
];
const counter=(w:number,h:number,d:number,color:string)=>[
  b(0,h*.44,0,w*.98,h*.86,d*.92,color,'wood'),b(0,h-5,0,w,10,d,ash,'concrete'),
  ...[-1,0,1].map(i=>b(i*w*.30,h*.65,d*.47,w*.18,4,4,dark)),
];
const electronics=(w:number,h:number,d:number)=>[b(0,h*.64,0,w,h*.58,d,dark),b(0,h*.64,d*.52,w*.91,h*.52,2,'#5B7888','glass'),
  b(0,h*.23,0,11,h*.32,11,ash),b(0,4,0,w*.47,8,d*.80,dark)];
const interiorProps:PropCatalogEntry[]=[
  reuse('bed-single','Tempat tidur single','interior','prop_bed_single'),
  reuse('nightstand','Meja nakas','interior','prop_nightstand_wood'),
  reuse('desk','Meja tulis','interior','prop_desk_wood'),
  reuse('chair','Kursi kayu','interior','prop_chair_wood'),
  reuse('cup','Cangkir keramik','interior','prop_cup_ceramic'),
  reuse('book','Buku hardcover','interior','prop_book_hardcover'),
  reuse('alarm','Jam weker','interior','prop_alarm_clock_round'),
  interior('sofa','Sofa tiga dudukan',220,96,92,seat(220,92,92,'#537D7C',true)),
  interior('armchair','Kursi santai',87,91,88,seat(87,90,88,'#AD8769',true),'chair'),
  interior('office-chair','Kursi kantor',65,114,63,[...seat(60,108,59,'#565E6E').slice(4),
    c(0,22,0,10,44,10,dark),...[-1,0,1].map(i=>b(0,5,0,62,8,9,dark,'none',v(0,i*60,0)))],'chair'),
  interior('stool','Bangku bar',45,81,45,[...legs(45,43,73),c(0,76,0,44,9,44,'#BB835D')],'chair'),
  interior('dining-table','Meja makan',156,77,84,table(156,77,84),'desk'),
  interior('coffee-table','Meja kopi oval',110,47,68,[...legs(100,63,36),o(0,40,0,110,14,66,wood,'wood')],'desk'),
  interior('teacher-desk','Meja guru',147,81,67,[...table(147,81,67),b(-42,38,5,48,67,57,'#8C6953','wood')],'desk'),
  interior('reception','Meja resepsionis',219,111,89,counter(219,111,89,'#A38063'),'desk'),
  interior('bookshelf','Rak buku isi',118,198,35,[...shelves(118,198,35,5),...[26,73,123,170].flatMap((y,j)=>[-39,-19,4,25,44].map((x,i)=>b(x,y+8,1,12,27+(i%2)*8,22,['#73918C','#C88B61','#7C819C','#A16668','#C7B56D'][(i+j)%5])))]),
  interior('wardrobe','Lemari pakaian',142,211,61,cabinet(142,211,61,'#A98770')),
  interior('filing','Lemari arsip',59,139,61,[...cabinet(59,139,61,'#909C9D'),...[31,67,103].map(y=>b(0,y,32,34,4,4,dark))]),
  interior('kitchen','Kabinet dapur',180,92,65,counter(180,92,65,'#9AADA8')),
  interior('sink','Bak cuci dan keran',102,94,62,[...counter(102,86,62,'#B1B5AD'),b(0,87,0,61,4,35,'#697B84'),
    c(-13,91,-17,6,17,6,ash),b(-13,99,-10,5,5,20,ash)]),
  interior('fridge','Lemari es',79,178,75,[b(0,89,0,77,178,70,'#C4CBC8'),b(0,130,37,77,3,5,dark),
    b(-27,93,42,5,43,7,dark),b(-27,154,42,5,29,7,dark)]),
  interior('stove','Kompor dan oven',72,92,67,[...counter(72,92,67,'#929EA1'),...[-18,18].flatMap(x=>[-15,15].map(z=>c(x,91,z,21,3,21,dark))),
    b(0,38,34,48,36,5,dark,'glass'),b(0,64,36,43,5,7,ash)]),
  interior('television','Televisi layar datar',127,94,27,electronics(127,94,27)),
  interior('computer','Komputer meja',60,47,51,[...electronics(57,43,29),b(0,2,19,47,3,17,dark),o(27,3,17,8,5,12,dark)]),
  interior('lamp-floor','Lampu lantai',46,168,46,lamps(168,'#857260')),
  interior('lamp-desk','Lampu meja',36,53,38,[c(0,4,0,23,8,23,ash),post(0,0,44,4,dark),taper(0,44,0,34,20,34,'#EAC69D')]),
  interior('hospital-bed','Ranjang pasien',105,119,230,[...legs(97,204,39,ash),b(0,41,0,98,11,217,ash),b(0,57,0,97,19,209,'#C5D9D4','fabric'),
    b(0,75,-75,65,16,47,white,'fabric'),...[-48,48].flatMap(x=>[-25,25].map(z=>b(x,79,z,6,45,10,ash))),b(0,82,-110,102,71,9,'#659292')],'bed'),
  interior('iv-stand','Tiang infus',55,172,55,[...[-1,0,1].map(i=>b(0,5,0,53,8,6,ash,'none',v(0,i*60,0))),
    post(0,0,167,8,ash),b(0,165,0,36,5,5,ash),b(-13,143,0,14,25,8,glass,'glass')]),
  interior('hospital-cart','Troli medis',82,100,51,[...legs(78,49,91,ash),...[22,55,91].map(y=>b(0,y,0,78,7,47,'#A7BDBB'))]),
  interior('locker','Loker sekolah',120,182,48,[...cabinet(120,182,48,'#75909E'),
    ...[-39,0,39].flatMap(x=>[b(x,123,25,22,3,3,dark),b(x,116,25,22,3,3,dark),b(x,90,26,4,15,5,ash)])]),
  interior('whiteboard','Papan tulis',222,153,43,[...[-94,94].map(x=>post(x,0,128,8,ash)),b(0,102,0,222,97,8,'#777F87'),
    b(0,103,5,211,86,3,'#E2EADB'),b(0,53,13,203,5,23,ash)]),
  interior('rug','Karpet berpola',220,3,150,[b(0,1,0,220,2,150,'#A88168','fabric'),b(0,2,0,187,1,121,'#6F938E','fabric'),
    ...[-67,0,67].map(x=>b(x,3,0,12,1,98,'#D1BA94','fabric'))]),
  interior('curtain','Tirai lipat',176,210,26,[b(0,204,0,177,8,9,ash),
    ...Array.from({length:12},(_,i)=>o(-78+i*14,102,i%2*4,17,194,14,i%2?'#CCC0AF':'#D8CFBE','fabric'))]),
  interior('wall-clock','Jam ruang',53,51,12,[c(0,25,0,50,8,50,wood,'wood',v(90,0,0)),c(0,25,5,43,4,43,white,'none',v(90,0,0)),
    b(0,31,9,3,15,2,dark),b(5,25,9,13,3,3,dark)]),
  interior('display-shelf','Rak display toko',117,167,49,[...shelves(117,167,48,5),...[32,70,107,146].flatMap((y,j)=>[-39,-20,0,20,39].map((x,i)=>
    b(x,y,3,14,14+(i%2)*5,20,['#B9735F','#708C9C','#A9A26A','#C4A174','#7F8A70'][(i+j)%5]))) ]),
];

export const WORLD_LIBRARY_PROPS:readonly PropCatalogEntry[]=[...roadKit(),...vegetation,...vehicles,...exteriorProps,...interiorProps];

import type {WorldPropDef} from '../types/productionLayout';
import {xyz,box,tube,ellipsoid,wedge,rim,move,rotate,extensionProp,axle,flat,
  charcoal,metallic,cream,glazing,timber,slide,type Part} from './worldExtensionGeometry';

const seats=(positions:readonly (readonly [number,number,number])[],w=44):Part[]=>positions.flatMap(([x,y,z])=>[
  box(x,y-4,z,w,8,42,'#4D5057','fabric'),box(x,y+21,z-19,w,47,7,'#585960','fabric',xyz(7,0,0)),
]);
const wheel=(x:number,y:number,z:number,r:number,w:number)=>{
  const pivot=xyz(x,y,z),axis=rotate('wheelSpinDeg',pivot,xyz(1,0,0));
  return [move(tube(x,y,z,r*2,w,r*2,'#242A30','none',axle),axis),
    move(tube(x,y,z,r*1.22,w+2,r*1.22,metallic,'none',axle),axis),
    move(box(x+(x<0?-1:1)*(w/2+1),y+.42*r,z,2,r*.58,r*.12,cream),axis)];
};
const steering=(x:number,y:number,z:number)=>move(rim(x,y,z,31,5,31,charcoal),rotate('steeringDeg',xyz(x,y,z),xyz(0,0,1)));
const anchorKit=(positions:readonly (readonly [number,number,number])[],access:readonly (readonly [number,number,number])[],
  riding=false):NonNullable<WorldPropDef['interactionAnchors']>=>[
  ...positions.map(([x,y,z],i)=>({anchorId:i===0?'driver_seat':`passenger_seat_${i}`,type:'seat' as const,
    localPositionCm:xyz(x,y,z),approachPositionCm:xyz(...access[i%access.length]),approachPose:riding?'ride':'sit'})),
  ...access.flatMap(([x,y,z],i)=>['entry','exit'].map(type=>({anchorId:`${type}_${i+1}`,type:type as 'entry'|'exit',
    localPositionCm:xyz(x,y,z),approachPositionCm:xyz(x,y,z)}))),
];
function bike(motor:boolean){
  const id=motor?'motorcycle':'bicycle',L=motor?208:178,W=motor?82:62,H=motor?123:114;
  const r=motor?30:32,w=motor?13:5.4,z=L*.34,paint=motor?'#526E79':'#887251';
  const parts=[...wheel(0,r,-z,r,w),...wheel(0,r,z,r,w),
    box(0,49,-15,8,9,94,paint,'none',xyz(-23,0,0)),
    box(0,68,8,8,8,97,paint,'none',xyz(15,0,0)),
    box(0,56,-24,8,68,9,paint,'none',xyz(-14,0,0)),
    ellipsoid(0,84,-22,motor?28:18,9,motor?58:32,charcoal),
    box(W*.31,44,4,18,5,12,metallic),box(-W*.31,44,4,18,5,12,metallic),
    ...[-1,1].map(side=>box(side*7,60,z-8,4,64,6,metallic,'none',xyz(-16,0,0))),
    move(box(0,103,z-20,W*.94,5,7,charcoal),rotate('steeringDeg',xyz(0,103,z-20),xyz(0,1,0))),
    box(0,78,z+5,18,16,18,cream),box(0,63,-z-10,13,9,5,'#BA665D'),
  ];
  if(motor)parts.push(ellipsoid(0,81,13,37,28,66,paint),box(0,50,-3,35,32,42,metallic),
    tube(-21,37,-35,11,58,11,metallic,'none',flat));
  else parts.push(rim(0,46,-11,18,4,18,charcoal,'none',xyz(0,90,0)),box(0,82,-z+4,34,5,36,metallic));
  const riders=([[0,88,motor?1:-22],...(motor?[[0,88,-45] as const]:[])] as const);
  const anchors=anchorKit(riders,[[-W/2-28,0,-27],[W/2+28,0,-27]],true);
  anchors.push({anchorId:'handlebar_left',type:'handGrip',hand:'left',localPositionCm:xyz(-W*.43,103,z-20)},
    {anchorId:'handlebar_right',type:'handGrip',hand:'right',localPositionCm:xyz(W*.43,103,z-20)},
    {anchorId:'pedal_left',type:'foot',localPositionCm:xyz(-W*.31,46,4)},
    {anchorId:'pedal_right',type:'foot',localPositionCm:xyz(W*.31,46,4)});
  return extensionProp(id,motor?'Sepeda motor':'Sepeda','vehicle','Perjalanan dan pose berkendara R15',xyz(W,H,L),parts,{interactionAnchors:anchors});
}

const pickupSeats=[[-39,87,91],[39,87,91]] as const;
const pickupParts:Part[]=[
  box(0,53,0,177,45,479,'#586C79'),box(0,91,174,181,36,129,'#718D9B'),
  box(0,79,-146,171,8,172,charcoal),box(0,111,-233,183,61,9,'#586C79'),
  {...box(0,174,68,178,6,169,'#718D9B'),partRole:'cabin_roof'},box(0,140,149,163,52,5,glazing,'glass',xyz(-14,0,0)),
  box(0,144,-17,167,48,5,glazing,'glass'),box(0,117,125,159,10,24,charcoal),
  ...seats(pickupSeats),steering(-38,129,127),
  ...[-1,1].flatMap(side=>{
    const x=side*91,pivot=xyz(x,111,136),hinge=rotate('doorRatio',pivot,xyz(0,side*74,0));
    return [box(x,111,-143,8,61,172,'#718D9B'),box(x,145,145,7,59,9,'#586C79', 'none',xyz(-13,0,0)),
      move(box(x,116,71,8,40,134,'#718D9B'),hinge),move(box(x,151,71,4,33,130,glazing,'glass'),hinge),
      box(side*67,97,239,39,18,5,cream),box(side*72,101,-238,26,19,5,'#B96056'),
      ...[-148,154].flatMap(z=>wheel(side*87,34,z,33,18))];
  }),
];
const trainSeats=([[-51,130,408],...[260,143,26,-91,-208,-325].flatMap(z=>[[-66,132,z] as const,[66,132,z] as const])] as const);
const trainParts:Part[]=[
  box(0,70,0,259,34,1035,charcoal),box(0,103,0,259,15,1044,metallic),
  box(0,344,0,267,18,1044,'#E1D4BC'),box(0,219,-523,232,214,10,'#64828A'),
  box(0,171,521,246,111,10,'#64828A'),box(0,279,522,228,105,6,glazing,'glass'),
  box(0,121,535,140,22,20,charcoal),box(0,163,449,155,16,53,metallic),
  ...seats(trainSeats,49),steering(-50,198,438),
  ...[-1,1].flatMap(side=>{
    const x=side*130;
    return [box(x,137,0,9,57,1029,'#7E9F9F'),box(x,321,0,9,43,1029,'#D5CCB7'),
      ...[-435,-300,-165,135,270,405].flatMap(z=>[box(x,232,z,7,132,11,'#61848A'),
        box(x,241,z+52,4,86,89,glazing,'glass')]),
      ...[-1,1].map(dir=>move(box(x,227,dir*41,7,166,80,glazing,'glass'),slide('doorRatio',xyz(0,0,dir*74)))),
      box(x+side*16,88,0,26,11,162,metallic),
      ...[-392,-319,319,392].flatMap(z=>wheel(side*105,50,z,49,17))];
  }),
];

const planeSeats=([[-31,135,645],[31,135,645],...[445,327,209,91,-27,-145,-263,-381].flatMap(z=>[
  [-86,132,z] as const,[-35,132,z] as const,[38,132,z] as const,[87,132,z] as const,
])] as const);
const aircraft:Part[]=[
  ellipsoid(0,146,18,271,166,1460,'#E4E5DE'),
  ellipsoid(0,246,-5,272,168,1440,'#DBE0DC'),
  box(0,116,0,246,12,1140,metallic),...seats(planeSeats,43),
  box(0,196,705,190,52,6,glazing,'glass',xyz(-17,0,0)),
  box(0,270,-627,14,174,159,'#608495','none',xyz(42,0,0)),
  ...[-1,1].flatMap(side=>[
    box(side*305,146,-46,370,15,248,'#D4DDDA','none',xyz(0,side*25,0)),
    box(side*163,255,-572,211,10,127,'#7395A1','none',xyz(0,side*22,0)),
    tube(side*240,121,20,76,177,76,'#687B84','none',flat),
    ...[-5,-4,-3,-2,-1,0,1,2,3,4,5].map(i=>box(side*136,224,i*91+45,5,32,47,glazing,'glass')),
    move(box(side*137,198,505,7,156,68,'#C6D7D6'),slide('doorRatio',xyz(0,0,-82))),
    box(side*88,72,18,9,108,11,metallic),...wheel(side*88,25,18,24,15),
  ]),
  ...wheel(0,25,538,24,19),
];
// A longitudinal skin assembled from panels leaves a real occupied passenger cabin.
aircraft.splice(0,2,
  ellipsoid(0,191,636,258,192,290,'#E4E5DE'),ellipsoid(0,192,-589,247,190,303,'#E4E5DE'));
for(const side of [-1,1])for(const [y,x,height,tilt] of [[138,116,55,-18],[175,131,44,0],[255,126,42,14],[288,102,42,49]] as const){
  aircraft.push(box(side*x,y,20,7,height,1090,'#DFE3DD','none',xyz(0,0,side*tilt)));
}
aircraft.push({...box(0,310,15,168,9,1100,'#E5E8E0'),partRole:'cabin_roof'});
for(const p of aircraft)if(p.positionCm.y>234&&p.sizeCm.z===1090)p.partRole='cabin_roof';

const heliSeats=[[-39,99,140],[39,99,140],[-38,98,25],[38,98,25]] as const;
const rotor=rotate('rotorDeg',xyz(0,262,82),xyz(0,1,0));
const tailRotor=rotate('rotorDeg',xyz(15,179,-364),xyz(1,0,0));
const helicopter:Part[]=[
  box(0,76,87,170,15,256,'#64818A'),ellipsoid(0,107,228,166,61,78,'#64818A'),
  ellipsoid(0,225,91,173,47,262,'#839B9C'),box(0,171,217,147,83,6,glazing,'glass',xyz(-20,0,0)),
  box(0,161,-163,58,32,300,'#718E92','none',xyz(-8,0,0)),
  box(0,184,-350,7,94,79,'#769197','none',xyz(18,0,0)),
  tube(0,240,82,9,51,9,metallic),...seats(heliSeats),steering(-37,142,167),
  move(box(0,262,82,628,6,22,charcoal),rotor),move(box(0,262,82,22,6,628,charcoal),rotor),
  move(box(15,179,-364,6,92,10,charcoal),tailRotor),move(box(15,179,-364,6,10,92,charcoal),tailRotor),
  ...[-1,1].flatMap(side=>{
    const x=side*86;
    return [box(x,151,204,7,133,7,'#63818B'),box(x,151,-27,7,133,7,'#63818B'),
      move(box(x,156,95,7,122,191,glazing,'glass'),slide('doorRatio',xyz(0,0,-136))),
      tube(side*104,16,45,11,304,11,metallic,'none',flat),
      box(side*87,43,-32,8,57,9,metallic),box(side*87,43,154,8,57,9,metallic)];
  }),
];

function boat(ship:boolean){
  const W=ship?410:187,L=ship?1330:481,H=ship?615:157;
  const deck=ship?168:57,hull=ship?146:52,shell=ship?'#476779':'#506F7B';
  const positions=ship?([[-58,deck+210,340],...[174,25,-123,-275].flatMap(z=>[[-87,deck+38,z] as const,[87,deck+38,z] as const])] as const)
    :([[-36,deck+31,73],[36,deck+31,73],[-36,deck+31,-77],[36,deck+31,-77]] as const);
  const parts=[
    ellipsoid(0,hull*.50,0,W,hull,L,shell),box(0,deck-6,-L*.075,W*.79,12,L*.78,timber,'wood'),
    ellipsoid(0,deck-7,L*.365,W*.56,13,L*.25,'#C7A582','wood'),...seats(positions,ship?54:42),
    box(-W*.14,deck+(ship?225:56),L*.29,W*.30,37,27,metallic),
    steering(-W*.14,deck+(ship?246:76),L*.267),
    ...[-1,1].flatMap(side=>[
      box(side*W*.45,deck+13,-L*.066,9,32,L*.77,shell),
      box(side*W*.43,deck+45,-L*.066,5,6,L*.74,cream),
      ...[-.39,-.24,-.09,.08,.24].map(z=>box(side*W*.43,deck+28,z*L,6,38,7,metallic)),
    ]),
  ];
  const propeller=rotate('rotorDeg',xyz(0,hull*.34,-L*.504),xyz(0,0,1));
  parts.push(move(box(0,hull*.34,-L*.504,8,ship?60:27,6,metallic),propeller),
    move(box(0,hull*.34,-L*.504,ship?60:27,8,6,metallic),propeller));
  if(ship){
    parts.push(box(0,deck+171,-43,322,14,748,cream),box(0,deck+295,221,295,11,386,cream),
      box(0,deck+254,410,273,78,8,glazing,'glass'),
      ...[-1,1].flatMap(side=>[-356,-218,-80,78,216].flatMap(z=>[
        box(side*159,deck+77,z,7,155,13,cream),box(side*159,deck+102,z+60,5,68,103,glazing,'glass'),
        box(side*159,deck+27,z+57,8,52,111,cream)])),
      tube(-64,deck+325,-53,66,61,66,'#6B7A80'),tube(64,deck+325,-53,66,61,66,'#6B7A80'),
      move(box(160,deck+76,288,7,148,91,cream),slide('doorRatio',xyz(0,0,-92))));
  }else{
    parts.push(box(0,deck+72,L*.235,146,35,5,glazing,'glass',xyz(-18,0,0)),
      box(0,deck+14,-L*.46,42,57,28,charcoal));
  }
  return extensionProp(ship?'passenger-ship':'boat',ship?'Kapal penumpang':'Perahu motor','vehicle',
    ship?'Feri untuk perjalanan penumpang':'Perjalanan air jarak pendek',xyz(W,H,L),parts,
    {interactionAnchors:anchorKit(positions,[[-W/2-38,deck,ship?288:0],[W/2+38,deck,ship?288:0]])});
}

export const EXTENSION_VEHICLES=[
  bike(true),bike(false),
  extensionProp('pickup','Mobil pikap','vehicle','Mengangkut barang di bak terbuka',xyz(198,181,482),pickupParts,
    {interactionAnchors:anchorKit(pickupSeats,[[-134,0,70],[134,0,70]])}),
  extensionProp('train','Kereta api','vehicle','Rangkaian rel, kabin masinis dan kursi penumpang',xyz(290,356,1063),trainParts,
    {interactionAnchors:anchorKit(trainSeats,[[-173,82,0],[173,82,0]])}),
  extensionProp('passenger-plane','Pesawat penumpang','vehicle','Pesawat lorong tunggal dengan kabin dan sayap',xyz(985,398,1550),aircraft,
    {interactionAnchors:anchorKit(planeSeats,[[-177,116,505],[177,116,505]])}),
  extensionProp('helicopter','Helikopter','vehicle','Rotor utama dan ekor, kabin empat kursi',xyz(628,272,910),helicopter,
    {interactionAnchors:anchorKit(heliSeats,[[-128,77,88],[128,77,88]])}),
  boat(false),boat(true),
];

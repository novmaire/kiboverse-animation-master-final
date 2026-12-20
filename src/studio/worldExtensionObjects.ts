import {xyz,box,tube,ellipsoid,rim,canopyPanel,rock,move,rotate,slide,grip,trigger,extensionProp,flat,axle,
  metallic,charcoal,cream,timber,glazing,type Part,type ExtensionProp} from './worldExtensionGeometry';

const ivory='#E6E5DD',water='#93B5BE',green='#788E5B',leather='#846652',card='#AC875F',screen='#536D82';
const pane=(x:number,y:number,z:number,w:number,h:number,d:number)=>box(x,y,z,w,h,d,glazing,'glass');
const fittings=(x:number,y:number,z:number)=>[
  tube(x,y-7,z,5,14,5,metallic),tube(x,y,z+6,5,14,5,metallic,'none',flat),
  tube(x,y-3,z+12,5,7,5,metallic),
];
const sinkBowl=(y:number,w:number,d:number)=>[
  ellipsoid(0,y-7,2,w-12,13,d-13,ivory),tube(0,y,2,w,3,d,cream),
  rim(0,y+1,2,w,6,d,ivory,'none',flat),tube(0,y+2,2,5,1,5,metallic),
];
const washerDoor=rotate('openRatio',xyz(-21,59,32),xyz(0,103,0));
const liftDoorA=slide('openRatio',xyz(-49,0,0)),liftDoorB=slide('openRatio',xyz(49,0,0));
const liftRaise=slide('liftRatio',xyz(0,160,0));
const escalatorAngle=-31;
const escalatorSteps=Array.from({length:12},(_,i)=>{
  const phase=i/12,z=-136+phase*279,y=19+phase*165;
  return move(box(0,y,z,96,15,27,'#737A81'),{channel:'stepRatio',translationCm:xyz(0,165,279),cyclePhase:phase});
});
export const EXTENSION_INTERIORS=[
  extensionProp('toilet','Toilet duduk','interior','Sanitasi dan pose duduk',xyz(43,82,69),[
    ellipsoid(0,17,9,33,33,41,ivory),ellipsoid(0,34,11,43,18,49,ivory),
    rim(0,43,10,41,6,49,ivory,'none',flat),tube(0,37,9,25,3,30,water),
    box(0,58,-21,37,43,21,ivory),box(0,80,-21,40,4,23,cream),
    ...[-7,7].map(x=>tube(x,83,-20,7,3,7,metallic)),
    move(ellipsoid(0,46,11,42,4,49,cream),rotate('openRatio',xyz(0,46,-13),xyz(-99,0,0))),
  ],{interactionAnchors:[{anchorId:'seat',type:'seat',localPositionCm:xyz(0,44,11)},trigger('flush',0,83,-20)]}),
  extensionProp('shower','Shower bilik','interior','Bilik mandi dengan panel kaca dan keran',xyz(99,220,93),[
    box(0,4,0,98,8,92,ivory),box(0,9,0,83,2,78,'#BCC9C6','tile'),
    tube(0,11,0,12,2,12,metallic),
    ...[-45,45].flatMap(x=>[box(x,109,-43,5,216,5,metallic),pane(x,96,-2,3,176,83)]),
    pane(0,100,-44,87,184,3),box(0,205,-43,94,6,6,metallic),
    tube(0,147,-39,4,95,4,metallic),tube(0,195,-28,4,26,4,metallic,'none',flat),
    tube(0,192,-17,26,4,26,metallic),tube(0,107,-37,12,9,12,metallic,'none',flat),
    move(pane(15,100,44,57,185,4),slide('openRatio',xyz(-42,0,0))),
    move(box(33,101,48,4,22,6,metallic),slide('openRatio',xyz(-42,0,0))),
  ],{interactionAnchors:[trigger('water_control',0,107,-34),{anchorId:'entry',type:'entry',localPositionCm:xyz(0,0,72)}]}),
  extensionProp('bathroom-basin','Wastafel kamar mandi','interior','Wastafel porselen dengan pedestal',xyz(54,94,44),[
    ellipsoid(0,37,-4,23,75,24,ivory),ellipsoid(0,6,-4,39,9,30,cream),...sinkBowl(81,54,44),...fittings(0,93,-17),
  ],{interactionAnchors:[trigger('tap',0,92,-7)]}),
  extensionProp('mirror','Cermin berbingkai','interior','Cermin dinding dengan logam reflektif',xyz(64,87,7),[
    box(0,43,0,64,86,6,timber,'wood'),{...box(0,43,3,57,78,3,'#BCD3DC'),material:{roughness:.07,metalness:.99}},
    box(0,5,6,60,6,10,metallic),
  ],{interactionAnchors:[{anchorId:'view',type:'foot',localPositionCm:xyz(0,0,52)}]}),
  extensionProp('double-bed','Tempat tidur double','interior','Tempat tidur dua orang dan dua titik duduk',xyz(169,108,207),[
    ...[-1,1].flatMap(x=>[-1,1].map(z=>box(x*76,9,z*92,9,18,9,timber,'wood'))),
    box(0,25,0,168,23,206,timber,'wood'),box(0,65,-101,168,86,9,leather,'fabric'),
    box(0,43,0,159,17,200,cream,'fabric'),box(0,53,26,159,10,149,'#789697','fabric'),
    ...[-43,43].map(x=>ellipsoid(x,60,-71,60,16,31,ivory,'fabric')),
  ],{interactionAnchors:[-1,1].map((n,i)=>({anchorId:'seat_'+i,type:'seat',localPositionCm:xyz(55*n,57,38),approachPositionCm:xyz(n*118,0,38)}))}),
  extensionProp('washing-machine','Mesin cuci','interior','Mesin cuci bukaan depan, engsel dan kontrol',xyz(62,88,65),[
    box(-25,41,0,11,81,62,ivory),box(25,41,0,11,81,62,ivory),box(0,78,0,62,17,62,ivory),
    box(0,10,0,62,20,62,ivory),box(0,42,-23,54,64,13,ivory),
    tube(0,46,4,45,22,45,metallic,'none',flat),tube(0,46,17,36,8,36,charcoal,'none',flat),
    move(rim(0,46,32,49,9,49,metallic),washerDoor),move(tube(0,46,33,36,4,36,glazing,'glass',flat),washerDoor),
    ...[-18,21].map(x=>tube(x,78,32,8,4,8,charcoal,'none',flat)),
  ],{interactionAnchors:[trigger('control',19,78,34),...grip(48,21,36)]}),
  extensionProp('checkout','Meja kasir','interior','Konter toko, laci uang dan pemindai',xyz(166,130,79),[
    box(-70,42,0,16,80,70,timber,'wood'),box(63,43,0,35,83,70,timber,'wood'),box(0,42,-31,138,82,7,timber,'wood'),
    box(0,86,0,165,8,77,charcoal),box(-30,92,12,91,5,41,metallic),
    box(49,107,-10,28,22,28,charcoal),box(49,122,-13,35,20,5,screen,'none',xyz(-11,0,0)),
    move(box(41,97,26,45,12,25,metallic),slide('slideRatio',xyz(0,0,27))),
  ],{interactionAnchors:[trigger('scanner',43,115,18),...grip(99,41,41)]}),
  extensionProp('elevator','Lift','interior','Kabin lift, pintu geser dan platform',xyz(250,440,179),[
    box(-120,219,0,10,438,176,metallic),box(120,219,0,10,438,176,metallic),
    box(0,219,-86,233,438,8,'#9BA4A6'),box(0,433,0,249,12,177,metallic),
    box(0,225,89,245,19,8,metallic),box(-101,102,89,13,43,7,charcoal),box(101,130,90,15,51,7,charcoal),
    move(box(-30,109,86,59,213,6,'#B3BCC1'),liftDoorA),move(box(30,109,86,59,213,6,'#B3BCC1'),liftDoorB),
    move(box(0,7,0,207,13,169,'#707F87'),liftRaise),move(box(0,96,-63,160,7,7,metallic),liftRaise),
    move(box(0,214,-4,203,7,160,cream),liftRaise),
  ],{collider:{enabled:true,shape:'obb',layer:'static',sizeCm:xyz(249,438,10),offsetCm:xyz(0,0,-83)},
    interactionAnchors:[trigger('call_button',101,128,90),{anchorId:'entry',type:'entry',localPositionCm:xyz(0,0,120)},
      {anchorId:'inside',type:'foot',localPositionCm:xyz(0,14,0)}]}),
  extensionProp('escalator','Eskalator','interior','Tangga berjalan dengan anak tangga berulang',xyz(139,265,335),[
    box(0,13,-137,135,26,48,metallic),box(0,172,144,135,14,47,metallic),
    ...[-1,1].flatMap(x=>[box(x*52,82,140,15,164,23,metallic),box(x*51,34,35,13,68,13,metallic),
      box(x*58,97,0,11,47,325,metallic,'none',xyz(escalatorAngle,0,0)),
      box(x*59,145,0,5,63,322,glazing,'glass',xyz(escalatorAngle,0,0)),
      box(x*60,183,0,8,8,330,charcoal,'none',xyz(escalatorAngle,0,0))]),...escalatorSteps,
  ],{collider:{enabled:true,shape:'obb',layer:'static',sizeCm:xyz(136,25,332),offsetCm:xyz(0,0,0)},
    interactionAnchors:[{anchorId:'step_on',type:'entry',localPositionCm:xyz(0,18,-162)},
      {anchorId:'step_off',type:'exit',localPositionCm:xyz(0,178,165)}]}),
  extensionProp('automatic-door','Pintu otomatis','interior','Sensor masuk dan daun kaca geser',xyz(290,247,16),[
    box(-141,120,0,8,240,14,metallic),box(141,120,0,8,240,14,metallic),
    box(0,239,0,290,16,16,charcoal),box(0,229,10,26,8,6,screen),
    ...[-1,1].flatMap(dir=>[
      pane(dir*110,115,0,57,227,6),
      ...[pane(dir*40,115,2,78,226,5),box(dir*1.5,114,4,5,224,6,metallic),
        box(dir*40,226,4,79,5,7,metallic),box(dir*78,114,4,5,224,6,metallic)]
        .map(p=>move(p,slide('openRatio',xyz(dir*65,0,0)))),
    ]),
  ],{interactionAnchors:[trigger('sensor',0,229,10),{anchorId:'entry',type:'entry',localPositionCm:xyz(0,0,46)}]}),
];

function story(id:string,label:string,fn:string,w:number,h:number,d:number,parts:Part[],gripY=h*.55,carry=false){
  const anchors=grip(gripY);
  if(carry)anchors.push({anchorId:'back_socket',type:'back',localPositionCm:xyz(0,h*.58,-d*.45)},
    {anchorId:'shoulder_socket',type:'shoulder',localPositionCm:xyz(0,h*.78,0)});
  return extensionProp(id,label,'story',fn,xyz(w,h,d),parts,{interactionAnchors:anchors});
}
const phoneKick=rotate('openRatio',xyz(0,1,-4.5),xyz(49,0,0));
const laptopHinge=rotate('openRatio',xyz(0,3,-11),xyz(-107,0,0));
const caseHinge=rotate('openRatio',xyz(0,6,-11),xyz(-78,0,0));
const walletHinge=rotate('openRatio',xyz(0,1,-3.5),xyz(-154,0,0));
const money='#7E9474';
const variant=(parts:Part[],name:string)=>parts.map(p=>({...p,variant:name}));
const food=[
  tube(0,1,0,24,2,24,ivory),
  ...variant([ellipsoid(0,4,0,15,6,15,'#BB8D55'),tube(0,7,0,15,2,15,'#75523F'),
    tube(0,9,0,16,1,16,green),ellipsoid(0,12,0,14,6,14,'#CE9B5C'),
    ...[-3,0,3].map(x=>ellipsoid(x,14.7,x*.6,.9,1,.8,cream))],'burger'),
  ...variant([tube(0,3,0,20,2,20,'#BE8456'),tube(0,4.5,0,18,2,18,'#E0BA6F'),
    ...[[-4,3],[2,1],[-3,-4],[4,-2],[5,5]].map(([x,z])=>tube(x,5.9,z,3,1,3,'#9D5D4B'))],'pizza'),
  ...variant([ellipsoid(0,5,0,17,8,16,ivory),...[[-4,4],[4,2],[0,-4]].map(([x,z])=>ellipsoid(x,7,z,6,4,5,'#73975D')),
    ellipsoid(4,8,-4,6,4,6,'#C38057')],'nasi'),
];
export const EXTENSION_STORY=[
  story('smartphone','Smartphone','Telepon, pesan, dan penyangga lipat',8,7,16,[
    box(0,1,0,7.8,1.7,15.8,charcoal),box(0,2,0,7.2,.4,14.4,screen),box(0,2.3,-6,2.1,.2,.4,metallic),
    box(4,1,2,.5,.9,3,metallic),move(box(0,.35,-2,5,.5,5,metallic),phoneKick),
  ],1.4),
  story('laptop','Laptop','Layar berengsel, keyboard dan trackpad',35,28,27,[
    box(0,1.6,0,35,3,26,metallic),box(0,3.25,-3,30,.9,13,charcoal),
    ...[0,1,2,3].flatMap(row=>Array.from({length:11},(_,i)=>box(-13+i*2.6,3.85,-8+row*3,2,.5,2,screen))),
    box(0,3.2,7,12,.6,6,'#A3B5BC'),
    move(box(0,4,-.2,35,2,24,charcoal),laptopHinge),move(box(0,5,-.2,32,.5,21,screen),laptopHinge),
  ],3),
  story('school-backpack','Tas sekolah','Tas ritsleting dengan tali dan titik punggung',39,47,24,[
    ellipsoid(0,23,0,38,45,23,'#527885','fabric'),box(0,15,10,26,20,5,'#729499','fabric'),
    box(0,24,13,27,2,3,metallic),...[-12,12].map(x=>box(x,25,-11,5,40,4,charcoal,'fabric',xyz(13,0,0))),
    rim(0,42,0,15,4,15,charcoal),
  ],41,true),
  story('suitcase','Koper','Bagasi dengan roda, pegangan, dan penutup berengsel',43,76,27,[
    box(0,29,-6,42,49,12,'#636F86'),box(0,54,-6,42,5,13,charcoal),
    ...[-19,19].map(x=>tube(x,4,-7,7,4,7,charcoal,'none',axle)),
    ...[-11,11].map(x=>move(box(x,62,-8,3,26,3,metallic),slide('slideRatio',xyz(0,19,0)))),
    move(box(0,74,-8,24,4,4,charcoal),slide('slideRatio',xyz(0,19,0))),
    move(box(0,29,6,42,49,12,'#7889A0'),rotate('openRatio',xyz(-20,28,0),xyz(0,95,0))),
    ...[-12,0,12].map(x=>move(box(x,29,12,2,40,2,metallic),rotate('openRatio',xyz(-20,28,0),xyz(0,95,0)))),
  ],72),
  story('wallet','Dompet','Dompet lipat dengan saku kartu',13,13,12,[
    box(0,.7,0,13,1.4,9,leather,'fabric'),box(.8,1.55,-1,10,.5,5,card),
    box(2,1.8,0,6,.35,3,cream),
    move(box(0,2,0,13,1.6,9,'#977968','fabric'),walletHinge),
    move(box(0,3,2,11,.5,1,timber),walletHinge),
  ],2),
  story('cash','Uang kertas dan koin','Pembayaran dengan uang kertas dan koin',21,3,12,[
    ...[0,1,2].map(i=>box(-2,.25+i*.30,0,14,.31,6.9,money,'none',xyz(0,i*7,0))),
    box(-2,1.12,0,7,.1,2.5,'#ACB692'),box(-7,1.13,-1,2,.1,2,cream),
    ...[[7,4],[8,-2],[5,-4]].flatMap(([x,z],i)=>[tube(x,.45+i*.13,z,2.8,.9,2.8,'#BA9F6A'),
      rim(x,1.0+i*.13,z,2.2,.5,2.2,'#D2BD89','none',flat)]),
  ],1),
  story('plate','Piring','Sajian makanan dan properti meja',26,4,26,[
    ellipsoid(0,1.3,0,25,2.6,25,ivory),tube(0,2.6,0,21,1,21,cream),
    rim(0,2.8,0,26,4.5,26,'#A9B7B1','none',flat),
  ],2),
  story('spoon','Sendok','Alat makan dengan gagang melengkung',5,2,19,[
    ellipsoid(0,.7,-5.6,4.9,1.4,7.1,metallic),ellipsoid(0,.8,3,2,1.5,12,'#9DA9AE'),
    box(0,1.2,6,.6,.2,4,cream),
  ],1),
  story('drink-bottle','Botol minuman','Minuman dengan leher, label dan tutup',8,24,8,[
    tube(0,9,0,7.8,18,7.8,'#8EA9B0'),ellipsoid(0,18,0,7.8,5,7.8,'#91AFAD'),
    tube(0,21,0,3.8,6,3.8,glazing,'glass'),tube(0,23.3,0,4.6,2,4.6,'#547E7A'),
    tube(0,10.2,0,8.1,8,8.1,cream),box(0,11,4.1,4,3,.2,'#738B73'),
  ],12),
  extensionProp('food','Makanan','story','Pilihan burger, pizza dan nasi untuk sajian',xyz(24,16,24),food,
    {interactionAnchors:grip(3),variants:['burger','pizza','nasi']}),
  story('tv-remote','Remote televisi','Kendali televisi dengan tombol fisik',6,3,19,[
    ellipsoid(0,.9,0,6,1.8,18.7,charcoal),box(0,1.3,0,5.4,1.4,17.2,charcoal),tube(1.6,2.45,6.4,1.2,.8,1.2,'#B56B5B'),
    ...[-1.5,0,1.5].flatMap(x=>[-5,-3,-1,2.5].map(z=>tube(x,2.2,z,1.2,.5,1.2,metallic))),
    rim(0,2.1,4.5,3,1,3,cream,'none',flat),
  ],1.6),
  story('gamepad','Stik game','Gamepad analog dua grip dan tombol muka',19,5,13,[
    ellipsoid(0,2,0,19,4,10,charcoal),...[-1,1].map(x=>ellipsoid(x*6.6,2,-3,6,4,10,screen,'none',xyz(0,x*24,0))),
    ...[-3,3].map(x=>tube(x,4,-1,2.5,2,2.5,metallic)),
    box(-5,3.8,2.8,4,1,1.2,cream),box(-5,3.8,2.8,1.2,1,4,cream),
    ...[[7,1],[5,1],[6,2.4],[6,-.4]].map(([x,z],i)=>tube(x,3.9,z,1.3,1,1.3,['#AF8770','#6F9D97','#D1B877','#879CC3'][i])),
  ],3),
  story('cardboard-carton','Kardus','Kardus berongga dengan empat flap lipat',48,63,38,[
    box(0,2,0,48,4,37,card),...[-1,1].flatMap(dir=>[
      box(dir*22,16,0,3,31,37,card),box(0,16,dir*17,44,31,3,card),
      move(box(dir*11,32,0,23,2,35,card),rotate('openRatio',xyz(dir*22,32,0),xyz(0,0,-dir*112))),
      move(box(0,33,dir*12,43,1.5,12,'#BA986E'),rotate('openRatio',xyz(0,33,dir*17),xyz(dir*102,0,0))),
    ]),box(15,17,19,12,8,1,cream),
  ],16),
  story('handheld-umbrella','Payung','Payung genggam dengan kanopi bersegmen dan engsel radial',102,87,102,[
    tube(0,43,0,2.6,79,2.6,metallic),rim(0,7,0,13,4,13,charcoal),tube(0,82,0,5,5,5,charcoal),
    ...Array.from({length:8},(_,i)=>{
      const a=i*Math.PI/4,x=Math.sin(a),z=Math.cos(a),pivot=xyz(0,77,0);
      const movement=rotate('openRatio',pivot,xyz(z*71,0,-x*71));
      const span=50*Math.cos(Math.PI/8),width=100*Math.sin(Math.PI/8)+.35;
      return [move(canopyPanel(x*span/2,71,z*span/2,width,12,span,i%2?'#788FA5':'#627A94','fabric',xyz(0,i*45,0)),movement),
        move(box(x*23,70,z*23,1.2,1.3,48,metallic,'none',xyz(-12,i*45,0)),movement)];
    }).flat(),
  ],10),
  story('key','Kunci','Kunci rumah bertangkai, cincin dan gerigi',5,2,11,[
    rim(0,1,-3,5,1.2,5,metallic,'none',flat),box(0,1,1.2,2.1,1.7,7,metallic),
    box(1.35,1,4,1.5,1.5,1.2,metallic),box(1.2,1,2.6,1.2,1.5,1,metallic),
  ],1),
];

export const EXTENSION_ENVIRONMENT:ExtensionProp[]=[
  extensionProp('rock-set','Bebatuan','environment-component','Formasi batu bulat, pipih, atau runcing',xyz(218,140,180),[
    ...variant([rock(-35,43,0,105,86,134,'#899394','concrete',xyz(7,23,6)),
      rock(44,61,-15,97,122,105,'#778486','concrete'),rock(55,24,49,91,46,54,'#9FA4A0','concrete')],'bulat'),
    ...variant([rock(0,33,0,195,67,140,'#8B8982','concrete',xyz(6,20,6)),
      rock(-31,65,0,128,28,88,'#A5A193','concrete')],'pipih'),
    ...variant([rock(-30,51,0,95,119,111,'#818A8E','concrete',xyz(0,44,7)),
      rock(40,65,1,121,129,114,'#707E83','concrete',xyz(5,11,-13))],'runcing'),
  ],{variants:['bulat','pipih','runcing']}),
  extensionProp('modular-cliff','Tebing modular','environment-component','Bibir tebing batu dan muka berlapis untuk pengulangan',xyz(572,360,365),[
    ...[-1,0,1].flatMap((x,i)=>[
      rock(x*173,143+i*9,29,203,314+i*10,289,['#838B8A','#8D938B','#747F80'][i],'concrete',xyz(11,i*17,6)),
      rock(x*160,274+i*13,-20,211,105,210,'#83927C','grass',xyz(10,i*15,-7)),
      rock(x*157,74,126,167,100,91,'#A0A29C','concrete'),
    ]),
  ]),
  extensionProp('modular-hill','Bukit modular','environment-component','Bukit tanah bertajuk rumput untuk lapisan lanskap',xyz(920,270,720),[
    ellipsoid(0,65,0,920,130,720,'#899B71','grass'),
    ellipsoid(-125,111,-74,635,220,589,'#839663','grass'),
    ellipsoid(194,88,125,476,171,398,'#91A375','grass'),
    rock(-294,69,151,165,86,153,'#828B78','concrete'),
  ]),
  extensionProp('rice-field','Petak sawah','environment-component','Sawah berair, pematang dan baris padi',xyz(484,38,572),[
    box(0,5,0,482,10,571,'#887B55'),{...box(0,11,0,423,3,514,'#7A9D9A'),material:{roughness:.22,metalness:.12}},
    ...[-1,1].flatMap(dir=>[box(dir*229,14,0,27,28,568,green,'grass'),box(0,14,dir*272,484,28,27,green,'grass')]),
    ...[-164,-108,-51,6,63,120,177].flatMap(x=>[-203,-128,-53,22,97,172].map(z=>
      ellipsoid(x,20,z,13,23,16,'#91A65C','grass'))),
  ],{walkableTopCm:10,collider:{enabled:true,shape:'obb',layer:'static'}}),
  {id:'wood-fence',label:'Pagar kayu',category:'environment-component',propId:'prop_fence_segment',reused:true},
  extensionProp('utility-pole','Tiang listrik','environment-component','Tiang dengan palang dan isolator kabel',xyz(148,548,56),[
    tube(0,233,0,26,466,26,timber,'wood'),tube(0,35,0,36,70,36,'#9B9A92','concrete'),
    box(0,460,0,147,11,14,metallic),
    ...[-52,0,52].flatMap(x=>[tube(x,485,0,14,40,14,charcoal),...[473,486,499].map(y=>tube(x,y,0,27,6,27,cream))]),
    box(14,412,0,26,51,27,metallic),
  ],{interactionAnchors:[-52,0,52].map((x,i)=>({anchorId:'line_'+i,type:'connection',localPositionCm:xyz(x,504,0)}))}),
  extensionProp('power-line','Kabel listrik','environment-component','Segmen kabel melendut dengan soket sambungan',xyz(9,57,610),[
    ...Array.from({length:12},(_,i)=>{
      const z=-280+i*51,y=8+(z*z)*.00049;
      return tube(0,y,z,3.1,55,3.1,charcoal,'none',xyz(90-Math.atan(.00098*z)*180/Math.PI,0,0));
    }),
  ],{collider:{enabled:false,shape:'none'},interactionAnchors:[-1,1].map(z=>({anchorId:z<0?'start':'end',
    type:'connection',localPositionCm:xyz(0,51,z*305)}))}),
  extensionProp('billboard','Papan reklame','environment-component','Panel reklame berbingkai, tiang dan lampu',xyz(488,432,67),[
    ...[-140,140].flatMap(x=>[box(x,143,0,22,286,24,metallic),box(x,8,0,50,16,52,'#A9A291','concrete')]),
    box(0,337,0,488,175,19,metallic),box(0,337,11,469,158,5,'#69828E'),
    box(0,396,15,425,28,3,'#A2BDBD'),
    ...[-139,0,139].flatMap(x=>[box(x,242,24,8,31,41,metallic),box(x,253,35,45,9,25,cream)]),
    ...[-178,-60,60,178].map(x=>box(x,335,-14,7,163,8,charcoal)),
  ]),
  extensionProp('wood-bridge','Jembatan kayu','environment-component','Modul jembatan pejalan kaki dengan balok dan pagar',xyz(210,141,624),[
    ...[-76,76].map(x=>box(x,15,0,16,30,623,timber,'wood')),
    ...Array.from({length:24},(_,i)=>box(0,33,-298+i*26,202,7,25,i%3?'#A88461':'#B0906E','wood')),
    ...[-98,98].flatMap(x=>[box(x,128,0,10,10,622,timber,'wood'),
      ...[-293,-149,0,149,293].map(z=>box(x,77,z,10,107,10,timber,'wood'))]),
  ],{walkableTopCm:36.5,collider:{enabled:true,shape:'obb',layer:'static'}}),
  extensionProp('road-guardrail','Pagar pembatas jalan','environment-component','Pengaman jalan bergelombang dengan penyangga',xyz(256,85,34),[
    ...[-104,0,104].flatMap(x=>[box(x,38,0,10,76,14,metallic),box(x,5,0,19,10,33,charcoal)]),
    ...[59,68,75].map((y,i)=>box(0,y,8+i%2*4,256,9,7,metallic)),
    ...[-101,-4,97].map(x=>tube(x,69,17,6,3,6,'#DDD0A6','none',flat)),
  ]),
];

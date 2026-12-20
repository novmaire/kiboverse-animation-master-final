export type CreatureFamily='quadruped'|'biped'|'winged'|'swimmer'|'amorphous'|'arachnid'|'plant';
export type CreatureMotion='idle'|'walk'|'run'|'hop'|'fly'|'swim'|'hover'|'prowl'|'bloom'|'react';
export interface CreatureDefinition {
  id:string;
  name:string;
  category:'animal'|'monster';
  family:CreatureFamily;
  anatomy:string;
  dimensionsCm:readonly [number,number,number];
  colors:readonly [string,string,string];
  naturalMotion:CreatureMotion;
}
export const CREATURE_MOTIONS=['idle','walk','run','hop','fly','swim','hover','prowl','bloom','react'] as const;
export const CREATURE_EXPRESSIONS=['neutral','happy','alert','sleepy'] as const;
export type CreatureExpression=typeof CREATURE_EXPRESSIONS[number];
export interface CreatureLook {
  assetId:string;
  color?:string;
  scale?:number;
  expression?:CreatureExpression;
}
const animal=(id:string,name:string,family:CreatureFamily,anatomy:string,dimensionsCm:CreatureDefinition['dimensionsCm'],
  colors:CreatureDefinition['colors'],naturalMotion:CreatureMotion):CreatureDefinition=>
  ({id,name,category:'animal',family,anatomy,dimensionsCm,colors,naturalMotion});
const monster=(id:string,name:string,family:CreatureFamily,dimensionsCm:CreatureDefinition['dimensionsCm'],
  colors:CreatureDefinition['colors'],naturalMotion:CreatureMotion):CreatureDefinition=>
  ({id,name,category:'monster',family,anatomy:id,dimensionsCm,colors,naturalMotion});

export const CREATURES:readonly CreatureDefinition[]=[
  animal('cat-tabby','Kucing belang','quadruped','cat-tabby',[25,37,63],['#BE8B53','#684D35','#F1D4A9'],'walk'),
  animal('cat-siamese','Kucing siam','quadruped','cat-siamese',[22,38,65],['#DEC5A0','#5D4945','#9DD7E3'],'walk'),
  animal('cat-persian','Kucing persia','quadruped','cat-persian',[31,35,63],['#BBC4CC','#73818E','#F0E0CB'],'walk'),
  animal('dog-shiba','Anjing shiba','quadruped','dog-shiba',[35,51,78],['#CB8950','#F2D9AE','#714D39'],'run'),
  animal('dog-corgi','Anjing corgi','quadruped','dog-corgi',[35,37,72],['#CE985E','#F0DBB7','#6A4C3D'],'run'),
  animal('dog-retriever','Anjing retriever','quadruped','dog-retriever',[39,65,107],['#B77B49','#7D5138','#E5B477'],'run'),
  animal('bird-sparrow','Burung pipit','winged','sparrow',[39,18,26],['#A77D52','#604839','#E3C497'],'fly'),
  animal('bird-kingfisher','Burung raja udang','winged','kingfisher',[46,23,37],['#3A8EAE','#305979','#D89454'],'fly'),
  animal('bird-parrot','Burung nuri','winged','parrot',[66,36,54],['#63955B','#C35D51','#E2B85F'],'fly'),
  animal('chicken','Ayam','biped','chicken',[38,53,65],['#E4D1AD','#B75142','#DB9D51'],'walk'),
  animal('duck','Bebek','biped','duck',[37,49,64],['#DCD4B4','#568677','#DDA55B'],'walk'),
  animal('rabbit','Kelinci','quadruped','rabbit',[25,56,48],['#D4C3B3','#B28888','#EFE2D8'],'hop'),
  animal('mouse','Tikus','quadruped','mouse',[15,20,40],['#8C858D','#AE858C','#CFC1B4'],'run'),
  animal('cow','Sapi','quadruped','cow',[71,133,204],['#E4DAD0','#504D4A','#BD9188'],'walk'),
  animal('goat','Kambing','quadruped','goat',[45,88,129],['#C2B6A1','#765845','#E5D7BD'],'walk'),
  animal('horse','Kuda','quadruped','horse',[65,166,228],['#916047','#4E3C37','#D0A278'],'run'),
  animal('butterfly','Kupu-kupu','winged','butterfly',[37,12,18],['#C87654','#493F65','#E6AC5D'],'fly'),
  animal('frog','Katak','quadruped','frog',[26,21,32],['#6E9D55','#4E754E','#D0BA6F'],'hop'),
  animal('fish-koi','Ikan koi','swimmer','koi',[27,20,65],['#E2D5C0','#C7614E','#827B74'],'swim'),
  animal('fish-angelfish','Ikan manfish','swimmer','angelfish',[22,38,53],['#D6B167','#4B6075','#E8D9A1'],'swim'),
  monster('slime','Slime','amorphous',[110,82,102],['#69A983','#B5D39F','#48766E'],'hop'),
  monster('shadow-being','Makhluk bayangan','amorphous',[76,163,70],['#453951','#7A6F96','#DBAD87'],'hover'),
  monster('cyclops','Monster mata satu','biped',[88,176,70],['#7F9B66','#B1BC80','#BF9A74'],'walk'),
  monster('floating-ghost','Hantu melayang','amorphous',[87,143,74],['#B0C3D3','#DDE8E9','#8675A5'],'hover'),
  monster('mimic','Peti mimic','amorphous',[105,100,77],['#946C55','#CBA56C','#8C5563'],'react'),
  monster('alien','Alien antena','biped',[63,145,61],['#7DAEC1','#A4D6C4','#8680A7'],'walk'),
  monster('golem','Monster batu','biped',[123,200,108],['#838782','#A6A392','#79B6AC'],'walk'),
  monster('giant-spider','Laba-laba raksasa','arachnid',[185,99,158],['#625466','#92758C','#D39C7C'],'prowl'),
  monster('living-plant','Tanaman hidup','plant',[112,158,89],['#6D965B','#A7B36F','#BB786D'],'bloom'),
  monster('floating-eye','Mata melayang','amorphous',[94,94,98],['#D7CFB2','#8A718C','#70A9B0'],'hover'),
];
export const CREATURE_BY_ID=new Map(CREATURES.map(asset=>[asset.id,asset]));
export function sanitizeCreatureLook(value:unknown):CreatureLook|undefined {
  if(!value||typeof value!=='object')return;
  const look=value as Partial<CreatureLook>;
  if(typeof look.assetId!=='string'||!CREATURE_BY_ID.has(look.assetId))return;
  return {assetId:look.assetId,color:typeof look.color==='string'&&/^#[0-9a-f]{6}$/i.test(look.color)?look.color:undefined,
    scale:typeof look.scale==='number'&&Number.isFinite(look.scale)?Math.min(4,Math.max(.25,look.scale)):1,
    expression:CREATURE_EXPRESSIONS.includes(look.expression!)?look.expression:'neutral'};
}
export function isCreatureMotion(value:unknown):value is CreatureMotion {
  return CREATURE_MOTIONS.some(m=>m===value);
}

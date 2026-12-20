import type {Vec3Cm,WorldPropDef,WorldPropPart,WorldTextureKind} from '../types/productionLayout';

export type ExtensionCategory='vehicle'|'interior'|'story'|'environment-component';
export type ExtensionProp={id:string;label:string;category:ExtensionCategory;propId:string;definition?:WorldPropDef;reused?:boolean};
export type Part=WorldPropPart;
export const xyz=(x:number,y:number,z:number):Vec3Cm=>({x,y,z});
export const metallic='#858F97',charcoal='#394049',cream='#EAE1D1',timber='#AA7C56',glazing='#8FB6C8';
const form=(shape:Part['shape'])=>(x:number,y:number,z:number,w:number,h:number,d:number,colorHex:string,
  textureKind:WorldTextureKind='none',rotationDeg?:Vec3Cm):Part=>({
    name:shape,shape,positionCm:xyz(x,y,z),sizeCm:xyz(w,h,d),colorHex,rotationDeg,
    material:{textureKind,roughness:textureKind==='none'?.48:.73,metalness:textureKind==='none'?.23:.03,
      opacity:textureKind==='glass'?.40:1},
  });
export const box=form('box'),ellipsoid=form('ellipsoid'),tube=form('cylinder'),rim=form('torus'),
  wedge=form('wedge'),rock=form('rock'),canopyPanel=form('canopy-panel');
export const move=(part:Part,motion:NonNullable<Part['motion']>):Part=>({...part,motion});
export const rotate=(channel:NonNullable<Part['motion']>['channel'],pivotCm:Vec3Cm,rotationDeg:Vec3Cm)=>({channel,pivotCm,rotationDeg});
export const slide=(channel:NonNullable<Part['motion']>['channel'],translationCm:Vec3Cm)=>({channel,translationCm});

export function extensionProp(id:string,label:string,category:ExtensionCategory,storyFunction:string,dims:Vec3Cm,
  parts:Part[],options:Partial<WorldPropDef>={}):ExtensionProp{
  const propId='p25bx_'+id;
  return {id,label,category,propId,definition:{propId,name:label,storyFunction,dimensionsCm:dims,pivot:'bottom_center',
    colorHex:parts[0]?.colorHex,category:category==='vehicle'?'vehicle':'generic',source:'parametric',shape:'composite',
    parts:parts.map((p,i)=>({...p,name:id+'_'+(i+1)})),
    collider:{enabled:true,shape:'obb',layer:category==='story'?'pickup':category==='interior'?'furniture':'static'},...options}};
}

export const flat=xyz(90,0,0);
export const axle=xyz(0,0,90);
export function grip(y:number,x=0,z=0):NonNullable<WorldPropDef['interactionAnchors']>{
  return [{anchorId:'grip_right',type:'handGrip',hand:'right',localPositionCm:xyz(x,y,z)},
    {anchorId:'grip_left',type:'handGrip',hand:'left',localPositionCm:xyz(-x,y,z)}];
}
export function trigger(anchorId:string,x:number,y:number,z:number):NonNullable<WorldPropDef['interactionAnchors']>[number]{
  return {anchorId,type:'button',localPositionCm:xyz(x,y,z),approachPositionCm:xyz(x,0,z+55)};
}

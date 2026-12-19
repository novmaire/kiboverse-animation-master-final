import type { HeadConfig } from '../../src/studio/headEngine';

export const head: HeadConfig = {
  shape:'classic_rounded', width:.82, height:.74, depth:.76, topCurve:.76, cornerRadius:.165,
};
export const skins = [
  ['Ivory','#F5DFC8'], ['Light Peach','#EBC8AC'], ['Natural Beige','#DDB99A'],
  ['Warm Beige','#C99C76'], ['Golden Tan','#B58259'], ['Warm Brown','#996746'],
  ['Deep Brown','#754B35'], ['Dark Brown','#54372B'],
] as const;
export const faces = [
  { id:'adult-male', name:'Laki-laki dewasa', body:'male_adult', hair:'npc-swept' },
  { id:'adult-female', name:'Perempuan dewasa', body:'female_adult', hair:'npc-layered' },
  { id:'boy', name:'Anak laki-laki', body:'boy_child', hair:'npc-swept' },
  { id:'girl', name:'Anak perempuan', body:'girl_child', hair:'npc-layered' },
] as const;
export type Face = typeof faces[number];

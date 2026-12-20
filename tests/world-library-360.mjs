import assert from 'node:assert/strict';
import {Vector3,Box3} from 'three';
import {BUILDING_LIBRARY,addLibraryBuilding} from '../src/studio/worldLibraryBuildings.ts';
import {createEmptyEpisodeWorldState,evaluateWorldState,sampleWalkableHeightCm,sanitizeEpisodeWorldState,getResolvedPropDef} from '../src/studio/worldEngine.ts';
import {findWorldRoute} from '../src/studio/smartWorldPlacement.ts';
import {buildLocationGroup,buildParametricPropGroup} from '../src/studio/worldBuilder.ts';
import {WORLD_LIBRARY_PROPS,v} from '../src/studio/worldLibraryProps.ts';

const empty=createEmptyEpisodeWorldState();
const buildings=[];
let testedFlights=0;
for(const [key,,width,depth,floors,style] of BUILDING_LIBRARY){
  const {location,world}=addLibraryBuilding(empty,key);
  const [loc]=sanitizeEpisodeWorldState(world).locations;
  const W=width/2,D=depth/2,H=style==='work'?385:305;
  assert.equal(loc.modules.length,location.modules.length,key);
  for(let level=0;level<floors;level++){
    const story=loc.modules.filter(m=>m.centerCm.y>level*H&&m.centerCm.y<(level+1)*H);
    for(const [axis,wall,spanAxis,min,max] of [
      ['x',-W,'z',-D,D+15],['x',W,'z',-D,D+15],
      ['z',-D,'x',-W,W],['z',D+15,'x',-W,W],
    ]){
      const panel=story.filter(m=>m.centerCm[axis]===wall);
      const glass=panel.filter(m=>m.role==='window'&&m.material==='glass');
      const shell=panel.filter(m=>m.role==='wall'&&m.solid);
      assert.ok(glass.length&&glass.every(m=>m.sizeCm[axis]>=4),key+' window on '+axis+wall);
      assert.ok(panel.filter(m=>m.role==='window'&&m.material==='metal').every(m=>m.sizeCm[axis]>=14),key+' frames');
      assert.ok(shell.length&&shell.every(m=>m.sizeCm[axis]>=18),key+' wall thickness');
      assert.ok(panel.some(m=>m.role==='facade'),key+' perimeter detail');
      for(const offset of [min+12,(min+max)/2,max-12]){
        assert.ok(panel.some(m=>['wall','window','door'].includes(m.role)&&
          Math.abs(m.centerCm[spanAxis]-offset)<=m.sizeCm[spanAxis]/2),key+' shell coverage');
      }
    }
    assert.ok(story.some(m=>m.role==='ceiling'&&m.sizeCm.x>=width&&m.sizeCm.z>=depth),key+' ceiling');
    assert.ok(story.some(m=>m.role==='wall'&&Math.abs(m.centerCm.x)<W-20&&Math.abs(m.centerCm.z)<D-20),key+' partition');
    assert.ok(world.propInstances.some(p=>p.positionCm.y===level*H&&Math.abs(p.positionCm.x)<W&&Math.abs(p.positionCm.z)<D),key+' furnished');
  }
  assert.ok(loc.modules.some(m=>m.role==='roof'&&m.sizeCm.x>=width&&m.sizeCm.z>=depth),key+' roof');
  assert.equal(loc.stairs.length,floors-1,key);
  const model=buildLocationGroup(loc);
  const bounds=new Box3().setFromObject(model);
  assert.ok(bounds.getSize(new Vector3()).toArray().every(s=>s>0),key+' render mesh');
  for(const [axis,front] of [['front',D+15],['rear',-D]]){
    const side=axis==='front'?1:-1;
    assert.ok(findWorldRoute(world,loc,v(0,0,front+side*170),v(0,0,front-side*150)),key+' '+axis+' entrance');
  }
  let previousLanding;
  for(const stair of loc.stairs){
    const forward=stair.direction==='north',x=(stair.minX+stair.maxX)/2;
    const start=v(x,stair.startYCm,forward?stair.minZ:stair.maxZ);
    const end=v(x,stair.endYCm,forward?stair.maxZ:stair.minZ);
    const interior=v(W-105,stair.endYCm,end.z+(forward?27:-27));
    if(stair.startYCm>0){
      assert.equal(sampleWalkableHeightCm(loc,x,(stair.minZ+stair.maxZ)/2,0),0,stair.stairId+' no snap from ground');
    }
    if(previousLanding)assert.ok(findWorldRoute(world,loc,previousLanding,start),stair.stairId+' same-level stair transfer');
    assert.ok(findWorldRoute(world,loc,start,end),stair.stairId+' ascent');
    assert.ok(findWorldRoute(world,loc,end,start),stair.stairId+' descent');
    assert.ok(findWorldRoute(world,loc,end,interior),stair.stairId+' landing doorway');
    assert.ok(findWorldRoute(world,loc,interior,end),stair.stairId+' exit from upper storey');
    previousLanding=end;
    testedFlights++;
  }
  buildings.push({key,floors,modules:loc.modules.length});
}
const {location,world}=addLibraryBuilding(empty,'modern-house');
const instances=WORLD_LIBRARY_PROPS.map(({id,propId})=>({
  instanceId:id,propId,locationId:location.locationId,positionCm:v(0,0,0),
}));
const objects=evaluateWorldState({...world,propInstances:instances},location.locationId,0).props;
assert.equal(objects.length,110);
for(const prop of objects){
  assert.ok(getResolvedPropDef(world,prop.propId),prop.instanceId);
  const group=buildParametricPropGroup(prop);
  let solidParts=0;
  group.traverse(child=>{
    if(!child.isMesh)return;
    child.geometry.computeBoundingBox();
    if(child.geometry.boundingBox.getSize(new Vector3()).toArray().every(s=>s>1e-5))solidParts++;
  });
  assert.ok(solidParts>0&&!prop.isMissingAsset,prop.instanceId+' 3D volume');
}
console.log(JSON.stringify({buildings,validatedStoreys:buildings.reduce((sum,b)=>sum+b.floors,0),
  testedFlights,propsWithVolumetricMesh:objects.length},null,2));

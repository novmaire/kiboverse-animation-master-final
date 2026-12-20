import {WorldExpansionPanel} from './WorldExpansionPanel';
import {CREATURE_BY_ID,type CreatureLook} from '../studio/creatureCatalog';
import {sanitizeFantasyCue,type SpecialEnvironmentId} from '../studio/fantasyCatalog';
import {addSpecialEnvironment} from '../studio/specialEnvironment';
import {FantasyShotControls} from './FantasyShotControls';
import { addFacilityLayout, duplicateProductionLocation, FACILITY_LAYOUTS } from '../studio/worldProductionLayouts';
import { WorldLibraryPanel } from './WorldLibraryPanel';
import type {TowerOptions} from '../studio/worldExtensionBuildings';
import { addCatalogBuilding, addLibraryEnvironment, applyLibrarySky, LIGHT_LIBRARY, type EnvironmentKey, type LibraryEntry } from '../studio/worldLibrary';
import { addSmartWorld, smartWorldLighting, worldCameraFromAnchor, WORLD_LIGHTS, WORLD_MODULE_KIT, WORLD_PRESETS, type SmartWorldLight, type SmartWorldPreset } from '../studio/smartWorldPresets';
import { findWorldRoute, fitWorldProp } from '../studio/smartWorldPlacement';
import { useMemo, useRef, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronRight, MapPin, Plus, Trash2, Upload } from 'lucide-react';
import type {
  EpisodeWorldState,
  EpisodeCastMember,
  Vec3Cm,
  StoryboardSceneSkeleton,
  WorldModule,
  WorldPropCue,
  WorldMechanicalControl,
  WorldLocationDef,
  WorldPropDef,
  WorldPropInstance,
  WorldWallSide,
} from '../types/productionLayout';
import { generateUniqueEntityId, saveEpisodeMediaBinary } from '../studio/episodeStorage';
import { computeSha256Hex, isValidGltfOrGlbBuffer } from '../studio/gltfAssetUtils';
import {
  buildLocationWallSegments,
  buildWorldAssetManifestEntries,
  createEmptyEpisodeWorldState,
  DEFAULT_CEILING_HEIGHT_CM,
  DEFAULT_WALL_THICKNESS_CM,
  getResolvedPropDef,
  resolveSceneLocation,
  WORLD_PROP_REGISTRY,
  type WorldValidationIssue,
} from '../studio/worldEngine';

interface SceneWorldPanelProps {
  episodeId: string;
  scene: StoryboardSceneSkeleton;
  world: EpisodeWorldState | undefined;
  worldIssues: WorldValidationIssue[];
  npcCastIds?: string[];
  cast: EpisodeCastMember[];
  onAddCreature: (id:string,shotId:string,positionCm:Vec3Cm)=>void;
  onCreatureLook: (castId:string,look:CreatureLook)=>void;
  onChangeWorld: (next: EpisodeWorldState, locationId?: string) => void;
  onChangeShots: (shots: StoryboardSceneSkeleton['shots']) => void;
  onChangeSceneLocationId: (locationId: string | undefined) => void;
  onNotice?: (msg: string) => void;
  onError?: (msg: string) => void;
}

function makeUniqueId(prefix: string, existing: Iterable<string>): string {
  const used = new Set(existing);
  let n = 1;
  while (used.has(`${prefix}_${n}`)) n += 1;
  return `${prefix}_${n}`;
}

function parseFiniteInput(raw: string, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function summarizePropState(inst: WorldPropInstance, isMissing: boolean): { text: string; tone: 'muted' | 'gold' | 'green' | 'red' } {
  if (isMissing) return { text: 'ASET HILANG', tone: 'red' };
  if (inst.visible === false || inst.initialState?.visible === false) return { text: 'tersembunyi', tone: 'muted' };
  const st = inst.initialState;
  if (!st) return { text: 'siap', tone: 'muted' };
  if (st.ownerActorId) return { text: `dibawa:${st.ownerActorId}`, tone: 'gold' };
  if (typeof st.ringing === 'boolean') return st.ringing ? { text: 'ON (berdering)', tone: 'gold' } : { text: 'OFF', tone: 'green' };
  if (typeof st.pressedRatio === 'number' && st.pressedRatio > 0.05) return { text: 'tertekan', tone: 'green' };
  if (typeof st.openRatio === 'number' && st.openRatio > 0.02) return { text: `buka ${Math.round(st.openRatio * 100)}%`, tone: 'gold' };
  if (typeof st.slideRatio === 'number' && st.slideRatio > 0.02) return { text: `geser ${Math.round(st.slideRatio * 100)}%`, tone: 'gold' };
  if (typeof st.active === 'boolean') return st.active ? { text: 'aktif', tone: 'gold' } : { text: 'nonaktif', tone: 'muted' };
  return { text: 'siap', tone: 'muted' };
}

function wallOpeningCoords(
  loc: WorldLocationDef,
  wall: WorldWallSide,
  range: [number, number]
): { x1: number; z1: number; x2: number; z2: number } {
  const ox = loc.originCm.x;
  const oz = loc.originCm.z;
  const sx = loc.sizeCm.x;
  const sz = loc.sizeCm.z;
  const [a, b] = range;
  switch (wall) {
    case 'south':
      return { x1: ox + a, z1: oz, x2: ox + b, z2: oz };
    case 'north':
      return { x1: ox + a, z1: oz + sz, x2: ox + b, z2: oz + sz };
    case 'west':
      return { x1: ox, z1: oz + a, x2: ox, z2: oz + b };
    case 'east':
      return { x1: ox + sx, z1: oz + a, x2: ox + sx, z2: oz + b };
  }
}

export function SceneWorldPanel({
  episodeId,
  scene,
  world,
  worldIssues,
  npcCastIds = [],
  cast,onAddCreature,onCreatureLook,
  onChangeWorld,
  onChangeShots,
  onChangeSceneLocationId,
  onNotice,
  onError,
}: SceneWorldPanelProps) {
  const [open, setOpen] = useState(false);
  const [preset,setPreset] = useState<SmartWorldPreset>('house');
  const [lighting,setLighting] = useState<SmartWorldLight>('auto');
  const [grid,setGrid] = useState(20);
  const [surface,setSurface] = useState('');
  const [moduleId,setModuleId] = useState('');
  const [moduleToolsOpen,setModuleToolsOpen] = useState(false);
  const [kitIndex,setKitIndex] = useState(0);
  const [shotId,setShotId] = useState('');
  const [cameraId,setCameraId] = useState('');
  const [actorId,setActorId] = useState('');
  const [facility,setFacility]=useState<typeof FACILITY_LAYOUTS[number][0]>('school');
  const [npcDensity,setNpcDensity]=useState(0);
  const [layoutRoute,setLayoutRoute]=useState('');
  const [carrySocket,setCarrySocket]=useState('grip_right');
  const [routeEnd,setRouteEnd] = useState({x:0,y:0,z:0});
  const [selectedPropId, setSelectedPropId] = useState<string>(WORLD_PROP_REGISTRY[0]?.propId ?? 'prop_generic_box');
  const [uploadingGlb, setUploadingGlb] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const safeWorld = world ?? createEmptyEpisodeWorldState();
  const activeLocation = useMemo(
    () => (scene.locationId ? safeWorld.locations.find((l) => l.locationId === scene.locationId) ?? null : resolveSceneLocation(world, scene.locationId)),
    [safeWorld.locations, scene.locationId, world]
  );

  const locProps = useMemo(() => {
    if (!activeLocation) return [];
    return safeWorld.propInstances.filter((p) => p.locationId === activeLocation.locationId);
  }, [safeWorld.propInstances, activeLocation]);

  const selectedSurface=locProps.some(p=>p.instanceId===surface)?surface:undefined;

  const locPropIdSet = useMemo(() => new Set(locProps.map((p) => p.instanceId)), [locProps]);

  const locCues = useMemo(() => {
    return safeWorld.propCues.filter((c) => locPropIdSet.has(c.targetInstanceId) || c.sceneId === scene.id);
  }, [safeWorld.propCues, locPropIdSet, scene.id]);

  const scopedIssues = useMemo(() => {
    return worldIssues.filter((issue) => {
      if (issue.severity === 'info') return false;
      if (issue.sceneId && issue.sceneId === scene.id) return true;
      if (activeLocation && issue.locationId && issue.locationId === activeLocation.locationId) return true;
      if (scene.locationId && issue.locationId === scene.locationId) return true;
      if (issue.instanceId && locPropIdSet.has(issue.instanceId)) return true;
      return false;
    });
  }, [worldIssues, scene.id, scene.locationId, activeLocation, locPropIdSet]);

  const missingInstanceIds = useMemo(() => {
    const s = new Set<string>();
    for (const iss of scopedIssues) {
      if (iss.code === 'missing_asset' && iss.instanceId) s.add(iss.instanceId);
    }
    return s;
  }, [scopedIssues]);

  const allSelectableDefs = useMemo(() => {
    const byId = new Map<string, WorldPropDef>();
    for (const d of WORLD_PROP_REGISTRY) byId.set(d.propId, d);
    for (const d of safeWorld.propDefinitions) byId.set(d.propId, d);
    return Array.from(byId.values());
  }, [safeWorld.propDefinitions]);

  const wallSegments = useMemo(
    () => (activeLocation ? buildLocationWallSegments(activeLocation) : []),
    [activeLocation]
  );

  const errorCount = scopedIssues.filter((i) => i.severity === 'error').length;
  const warningCount = scopedIssues.filter((i) => i.severity === 'warning').length;
  const statusLabel =
    errorCount > 0
      ? `${errorCount} error`
      : warningCount > 0
      ? `${warningCount} peringatan`
      : activeLocation
      ? 'Valid'
      : 'Netral';

  const commitWorld = (next: EpisodeWorldState, locationId?:string) => {
    const withManifest: EpisodeWorldState = {
      ...next,
      assetRefs: buildWorldAssetManifestEntries(next),
    };
    onChangeWorld(withManifest,locationId);
  };

  const handleCreateLocation = (kind: 'interior' | 'exterior') => {
    const locId = makeUniqueId(
      kind === 'interior' ? 'loc_interior' : 'loc_exterior',
      safeWorld.locations.map((l) => l.locationId)
    );
    const isInt = kind === 'interior';
    const sx = isInt ? 420 : 1800;
    const sy = isInt ? DEFAULT_CEILING_HEIGHT_CM : 800;
    const sz = isInt ? 360 : 1400;
    const newLoc: WorldLocationDef = {
      locationId: locId,
      name: isInt ? `Ruang Interior ${safeWorld.locations.length + 1}` : `Area Eksterior ${safeWorld.locations.length + 1}`,
      kind,
      originCm: { x: 0, y: 0, z: 0 },
      sizeCm: { x: sx, y: sy, z: sz },
      axes: { right: '+X', up: '+Y', forward: '+Z' },
      facingDeg: 0,
      bounds: { minCm: { x: 0, y: 0, z: 0 }, maxCm: { x: sx, y: sy, z: sz } },
      floorLevelCm: 0,
      wallThicknessCm: isInt ? DEFAULT_WALL_THICKNESS_CM : 0,
      hasCeiling: isInt,
      ceilingHeightCm: sy,
      floorTextureKind: isInt ? 'wood' : 'grass',
      palette: isInt
        ? { wallHex: '#E5DCD0', floorHex: '#92785F', ceilingHex: '#F2EFEA', trimHex: '#D8CFC2', skyHex: '#D8DCE2' }
        : { floorHex: '#6E8F5E', groundHex: '#6E8F5E', skyHex: '#CFE3F6', fogHex: '#D8E6F2' },
      openings: [],
    };
    commitWorld({
      ...safeWorld,
      defaultLocationId: safeWorld.defaultLocationId ?? locId,
      locations: [...safeWorld.locations, newLoc],
    },locId);
    onNotice?.(`Lokasi "${newLoc.name}" (${sx}×${sy}×${sz} cm) ditambahkan.`);
  };

  const updateLocation=(updater:(loc:WorldLocationDef)=>WorldLocationDef)=>{
    if(!activeLocation)return;
    commitWorld({...safeWorld,locations:safeWorld.locations.map(loc=>loc.locationId===activeLocation.locationId?updater(loc):loc)});
  };
  const activeModule=activeLocation?.modules?.find(m=>m.id===moduleId);
  const selectedShot=scene.shots.find(s=>s.id===shotId)??scene.shots[0];
  const selectedActor=selectedShot?.castPlacements?.find(p=>(p.actorId??p.castId)===actorId)??selectedShot?.castPlacements?.[0];
  const appendPropCue=(inst:WorldPropInstance,action:Partial<WorldPropCue> & Pick<WorldPropCue,'operation'|'startSec'|'endSec'>)=>{
    if(!selectedShot)return;
    const suffix=action.mechanicalControl??action.operation;
    const cueId=`${selectedShot.id}_${inst.instanceId}_${suffix}_${action.startSec}`;
    const cue:WorldPropCue={cueId,targetInstanceId:inst.instanceId,shotId:selectedShot.id,sceneId:scene.id,
      timeBase:'shot',...action};
    commitWorld({...safeWorld,propCues:[...safeWorld.propCues.filter(c=>c.cueId!==cueId),cue]});
  };
  const animateControl=(inst:WorldPropInstance,channel:WorldMechanicalControl)=>{
    if(!selectedShot)return;
    const range=channel.endsWith('Ratio');
    appendPropCue(inst,{operation:'mechanical',mechanicalControl:channel,startSec:0,endSec:selectedShot.durationSec,
      from:0,to:range?1:channel==='steeringDeg'?35:360,ikEnabled:false});
  };
  const carryProp=(inst:WorldPropInstance,def:WorldPropDef,operation:'pickup'|'pass'|'drop')=>{
    if(!selectedShot||!selectedActor)return;
    const other=selectedShot.castPlacements?.find(p=>p!==selectedActor&&p.visible!==false);
    const actor=operation==='pass'?other:selectedActor;
    if(!actor)return;
    const duration=selectedShot.durationSec;
    const time=duration*(operation==='pickup'?.18:operation==='pass'?.50:.74);
    const canUseSocket=def.interactionAnchors?.some(a=>a.anchorId===carrySocket);
    const anchorId=operation==='pass'?'grip_right':canUseSocket?carrySocket:'grip_right';
    const point=actor.positionCm;
    const yaw=(actor.yawDeg??actor.facingDeg??0)*Math.PI/180;
    appendPropCue(inst,{
      operation:operation==='drop'?'detach':'attach',actorId:actor.actorId??actor.castId,
      startSec:time,endSec:time+duration*.12,contactTimeSec:time+duration*.07,anchorId,
      hand:anchorId==='grip_left'?'left':'right',
      targetPositionCm:operation==='drop'&&point?{x:point.x+Math.sin(yaw)*65,y:point.y,z:point.z+Math.cos(yaw)*65}:undefined,
    });
  };
  const moduleChange=(fn:(m:WorldModule)=>WorldModule)=>{
    if(!activeModule)return;
    updateLocation(loc=>({...loc,modules:loc.modules?.map(m=>m.id===activeModule.id?fn(m):m)}));
  };
  const addModule=()=>{
    const part=WORLD_MODULE_KIT[kitIndex];
    if(!activeLocation||!part)return;
    const id=makeUniqueId(activeLocation.locationId+'_manual',(activeLocation.modules??[]).map(m=>m.id));
    const x=Math.round((activeLocation.originCm.x+activeLocation.sizeCm.x/2)/grid)*grid;
    const z=Math.round((activeLocation.originCm.z+activeLocation.sizeCm.z/2)/grid)*grid;
    const footprint:WorldPropDef={propId:id,name:part.role,source:'parametric',dimensionsCm:part.sizeCm};
    const fitted=fitWorldProp(safeWorld,activeLocation,footprint,{
      instanceId:id,propId:id,locationId:activeLocation.locationId,positionCm:{x,y:activeLocation.floorLevelCm,z},
    },{gridCm:grid,relocate:true,sceneId:scene.id});
    if(!fitted.ok){onError?.(fitted.reason);return;}
    const position=fitted.instance.positionCm;
    updateLocation(loc=>({...loc,modules:[...(loc.modules??[]),{
      ...part,id,centerCm:{...position,y:position.y+part.sizeCm.y/2},
    }]}));
    setModuleId(id);
  };
  const applyCamera=()=>{
    if(!selectedShot)return;
    const anchor=activeLocation?.cameraAnchors?.find(a=>a.anchorId===cameraId)??activeLocation?.cameraAnchors?.[0];
    if(!anchor)return;
    onChangeShots(scene.shots.map(shot=>shot.id===selectedShot.id ? {...shot,
      cameraSpec:{...worldCameraFromAnchor(anchor),
        fallbackWaypointsCm:activeLocation?.cameraAnchors?.filter(a=>a.anchorId!==anchor.anchorId).map(a=>a.positionCm)},
    }:shot));
  };
  const applyRoute=()=>{
    if(!activeLocation||!selectedShot||!selectedActor?.positionCm)return;
    const start=selectedActor.positionCm;
    const route=findWorldRoute(safeWorld,activeLocation,start,routeEnd,scene.id);
    if(!route){onError?.('Rute bebas tidak ditemukan. Periksa posisi awal, pintu, dan tujuan.');return;}
    onChangeShots(scene.shots.map(shot=>shot.id===selectedShot.id?{...shot,
      castPlacements:shot.castPlacements?.map(placement=>placement===selectedActor?{...placement,pathWaypointsCm:route}:placement),
    }:shot));
    onNotice?.(`Rute ${route.length} titik disimpan pada shot.`);
  };

  const trafficProps=locProps.filter(p=>p.initialState?.custom?.layoutTraffic===true);
  const trafficCount=activeLocation?.trafficDensityByScene?.[scene.id]??trafficProps.filter(p=>p.visible!==false).length;
  const hiddenTrafficIds=new Set(trafficProps.slice(trafficCount).map(p=>p.instanceId));
  const setTrafficCount=(count:number)=>updateLocation(loc=>({...loc,
    trafficDensityByScene:{...loc.trafficDensityByScene,[scene.id]:count},
  }));
  const placeBackgroundCast=()=>{
    if(!activeLocation||!selectedShot)return;
    const points=(activeLocation.productionRoutes??[]).filter(r=>r.kind==='pedestrian').flatMap(r=>r.pointsCm.flatMap((p,i)=>{
      const last=r.pointsCm[i-1];
      if(!last)return [p];
      const steps=Math.max(1,Math.floor(Math.hypot(p.x-last.x,p.z-last.z)/185));
      return Array.from({length:steps},(_,j)=>({
        x:last.x+(p.x-last.x)*(j+1)/steps,y:last.y+(p.y-last.y)*(j+1)/steps,z:last.z+(p.z-last.z)*(j+1)/steps,
      }));
    })).filter(point=>findWorldRoute(safeWorld,activeLocation,point,point,scene.id));
    const idPrefix='world_background_'+activeLocation.locationId+'_';
    const current=selectedShot.castPlacements??[];
    const manual=current.filter(p=>!p.actorId?.startsWith(idPrefix));
    const used=new Set([...manual.map(p=>p.castId),...(selectedShot.castRefs??[]).filter(id=>!current.some(p=>p.castId===id&&p.actorId?.startsWith(idPrefix)))]);
    const available=npcCastIds.filter(id=>!used.has(id)).slice(0,Math.min(npcDensity,points.length));
    const added=available.map((castId,i)=>({castId,actorId:idPrefix+castId,
      positionCm:points[Math.floor(i*points.length/available.length)],visible:true,motionId:'idle'}));
    onChangeShots(scene.shots.map(shot=>shot.id===selectedShot.id?{...shot,
      castRefs:[...used,...available],castPlacements:[...manual,...added],
    }:shot));
    onNotice?.(`${added.length} NPC latar diterapkan pada shot.`);
  };

  const useLibraryAsset=(item:LibraryEntry,tower?:TowerOptions)=>{
    if(item.category==='special-environment'){
      const result=addSpecialEnvironment(safeWorld,item.id as SpecialEnvironmentId);
      commitWorld(result.world,result.location.locationId);setSurface('');setModuleId('');
      return;
    }
    if(item.category==='building'||item.category==='environment'){
      const result=item.category==='building'
        ? addCatalogBuilding(safeWorld,item.id,tower)
        : addLibraryEnvironment(safeWorld,item.id as EnvironmentKey);
      commitWorld(result.world,result.location.locationId);setSurface('');setModuleId('');
      return;
    }
    if(!activeLocation)return;
    if(item.category==='animal'||item.category==='monster'||item.category==='weather'||item.category==='vfx'){
      if(!selectedShot||!activeLocation){onError?.('Pilih shot dengan lokasi aktif.');return;}
      const origin={x:activeLocation.originCm.x+activeLocation.sizeCm.x*.5,y:activeLocation.floorLevelCm,
        z:activeLocation.originCm.z+activeLocation.sizeCm.z*.5};
      if(item.category==='animal'||item.category==='monster'){
        const motion=CREATURE_BY_ID.get(item.id)?.naturalMotion;
        if(motion==='fly'||motion==='hover')origin.y+=100;
        if(motion==='swim')origin.y+=35;
        onAddCreature(item.id,selectedShot.id,origin);
      }else{
        const cue=sanitizeFantasyCue({id:generateUniqueEntityId("fantasy_cue"),presetId:item.id,shotId:selectedShot.id,
          locationId:activeLocation.locationId,positionCm:{...origin,y:origin.y+(item.category==='weather'?230:64)},
          durationSec:selectedShot.durationSec});
        if(cue && (safeWorld.fantasyCues?.length??0)<128)commitWorld({...safeWorld,
          fantasyCues:[...(safeWorld.fantasyCues??[]),cue]});
        else onError?.('Maksimum 128 cue cuaca dan VFX per episode.');
      }
      return;
    }
    if(item.category==='sky'){
      updateLocation(loc=>applyLibrarySky(loc,item.id));
      return;
    }
    if(item.category==='lighting'){
      const light=LIGHT_LIBRARY.find(preset=>preset[0]===item.id);
      if(light)updateLocation(loc=>({...loc,lightingSpec:{...light[2]}}));
      return;
    }
    if(item.propId)handleAddProp(item.propId);
  };

  const handleAddProp = (selectedId=selectedPropId, copy?:WorldPropInstance) => {
    if (!activeLocation) return;
    const def = getResolvedPropDef(safeWorld,selectedId);
    if (!def) return;
    const instanceId = makeUniqueId(
      def.propId.replace(/^prop_/, 'inst_'),
      safeWorld.propInstances.map((p) => p.instanceId)
    );
    const offset = (locProps.length % 5) * 35;
    const nextInst: WorldPropInstance = {
      ...copy,
      instanceId,
      propId: def.propId,
      locationId: activeLocation.locationId,
      name: def.name,
      positionCm: {
        x: (copy?.positionCm.x??Math.round(activeLocation.originCm.x + activeLocation.sizeCm.x * 0.5 + offset - 70)),
        y: copy?.positionCm.y??activeLocation.floorLevelCm,
        z: copy?.positionCm.z??Math.round(activeLocation.originCm.z + activeLocation.sizeCm.z * 0.5),
      },
      rotationDeg: copy?.rotationDeg??{ x: 0, y: 0, z: 0 },
      scale: copy?.scale??{ x: 1, y: 1, z: 1 },
      visible: true,
      sceneRefs: [scene.id],
    };
    const fitted=fitWorldProp(safeWorld,activeLocation,def,nextInst,{gridCm:grid,relocate:true,sceneId:scene.id,surfaceId:selectedSurface});
    if(!fitted.ok){onError?.(fitted.reason);return;}
    commitWorld({...safeWorld,propInstances:[...safeWorld.propInstances,fitted.instance]});
  };

  const handleUploadGlb = async (file: File) => {
    if (!activeLocation) return;
    if (!episodeId) {
      onError?.('Pilih atau buat episode aktif sebelum mengimpor aset GLB.');
      return;
    }
    setUploadingGlb(true);
    try {
      const buf = await file.arrayBuffer();
      if (!isValidGltfOrGlbBuffer(buf, file.name)) {
        onError?.(`File "${file.name}" bukan biner GLB/GLTF yang valid.`);
        return;
      }
      const sha256 = await computeSha256Hex(buf);
      const mediaId = `wglb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

      const baseName = file.name.replace(/\.(glb|gltf)$/i, '').slice(0, 32) || 'Properti GLB';
      const propId = makeUniqueId('prop_glb', allSelectableDefs.map((d) => d.propId));
      const newDef: WorldPropDef = {
        propId,
        name: baseName,
        category: 'generic',
        source: 'glb',
        dimensionsCm: { x: 60, y: 60, z: 60 },
        pivot: 'bottom_center',
        assetRef: {
          assetId: propId,
          fileName: file.name,
          mediaId,
          hash: sha256,
          version: 1,
        },
        collider: { enabled: true, shape: 'obb', layer: 'furniture' },
      };
      const instanceId = makeUniqueId('inst_glb', safeWorld.propInstances.map((p) => p.instanceId));
      const newInst: WorldPropInstance = {
        instanceId,
        propId,
        locationId: activeLocation.locationId,
        name: baseName,
        positionCm: {
          x: Math.round(activeLocation.originCm.x + activeLocation.sizeCm.x * 0.5),
          y: activeLocation.floorLevelCm,
          z: Math.round(activeLocation.originCm.z + activeLocation.sizeCm.z * 0.5),
        },
        rotationDeg: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        visible: true,
        sceneRefs: [scene.id],
      };
      const fitted=fitWorldProp(safeWorld,activeLocation,newDef,newInst,{gridCm:grid,relocate:true,sceneId:scene.id,surfaceId:selectedSurface});
      if(!fitted.ok){onError?.(fitted.reason);return;}
      await saveEpisodeMediaBinary({
        mediaId,
        episodeId,
        role: 'world_glb',
        fileName: file.name,
        mimeType: file.name.toLowerCase().endsWith('.gltf') ? 'model/gltf+json' : 'model/gltf-binary',
        buffer: buf,
        byteLength: buf.byteLength,
        sha256,
        createdAt: Date.now(),
      });
      commitWorld({
        ...safeWorld,
        propDefinitions: [...safeWorld.propDefinitions, newDef],
        propInstances: [...safeWorld.propInstances, fitted.instance],
      });
      onNotice?.(`Aset GLB "${file.name}" disimpan ke episode (${Math.round(buf.byteLength / 1024)} KB).`);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Gagal mengimpor aset GLB.');
    } finally {
      setUploadingGlb(false);
    }
  };

  const handlePatchProp = (instanceId: string, updater: (p: WorldPropInstance) => WorldPropInstance) => {
    commitWorld({
      ...safeWorld,
      propInstances: safeWorld.propInstances.map((p) => (p.instanceId === instanceId ? updater(p) : p)),
    });
  };

  const handleRemoveProp = (instanceId: string) => {
    commitWorld({
      ...safeWorld,
      propInstances: safeWorld.propInstances.filter((p) => p.instanceId !== instanceId),
      propCues: safeWorld.propCues.filter((c) => c.targetInstanceId !== instanceId),
    });
  };

  // Top-down SVG blueprint geometry (+X right, +Z up)
  const blueprintSvg = useMemo(() => {
    if (!activeLocation) return null;
    const ox = activeLocation.originCm.x;
    const oz = activeLocation.originCm.z;
    const sx = Math.max(50, activeLocation.sizeCm.x);
    const sz = Math.max(50, activeLocation.sizeCm.z);
    const pad = Math.max(sx, sz) * 0.08 + 20;
    const vbX = ox - pad;
    const vbW = sx + pad * 2;
    const vbH = sz + pad * 2;
    const mapZ = (z: number) => oz + sz + pad - z;
    const strokeW = Math.max(3, Math.max(sx, sz) * 0.009);
    const labelSize = Math.max(12, Math.min(48, Math.min(sx, sz) * 0.042));

    return (
      <div className="rounded border border-[#26262E] bg-[#0B0B0D] p-1.5 space-y-1">
        <svg
          viewBox={`${vbX} 0 ${vbW} ${vbH}`}
          className="w-full h-[128px] block"
          role="img"
          aria-label={`Denah ringkas ${activeLocation.name}`}
          preserveAspectRatio="xMidYMid meet"
        >
          <rect
            x={ox}
            y={mapZ(oz + sz)}
            width={sx}
            height={sz}
            fill={activeLocation.kind === 'exterior' ? '#1A241A' : '#1E1A16'}
            stroke="#3A3A44"
            strokeWidth={strokeW * 0.6}
          />
          {activeLocation.productionRoutes?.map(route=><polyline key={route.id}
            points={route.pointsCm.map(p=>[p.x,mapZ(p.z)].join(',')).join(' ')}
            fill="none" stroke={route.kind==='vehicle'?'#E9AD63':'#79CEAD'} strokeWidth={strokeW*.75}
            strokeDasharray={route.kind==='vehicle'?`${strokeW*2} ${strokeW}`:undefined}><title>{route.label}</title></polyline>)}
          {wallSegments.map((seg, idx) => (
            <rect
              key={`ws_${idx}`}
              x={seg.centerCm.x - seg.sizeCm.x * 0.5}
              y={mapZ(seg.centerCm.z + seg.sizeCm.z * 0.5)}
              width={seg.sizeCm.x}
              height={seg.sizeCm.z}
              fill="#C7BEB0"
            />
          ))}
          {(activeLocation.zones??[]).filter(zone=>zone.kind==='route'||zone.kind==='living'||zone.kind==='bedroom').map(zone=>(
            <rect key={zone.zoneId} x={zone.minCm.x} y={mapZ(zone.maxCm.z)}
              width={zone.maxCm.x-zone.minCm.x} height={zone.maxCm.z-zone.minCm.z}
              fill={zone.kind==='route'?'#90AF87':'#76634E'} opacity=".27"><title>{zone.name}</title></rect>
          ))}
          {(activeLocation.modules??[]).filter(m=>m.centerCm.y<290 && (m.role==='wall'||m.role==='window'||m.role==='door')).map(m=>(
            <rect key={m.id} x={m.centerCm.x-m.sizeCm.x/2} y={mapZ(m.centerCm.z+m.sizeCm.z/2)}
              width={m.sizeCm.x} height={m.sizeCm.z} transform={`rotate(${-(m.rotationDeg?.y??0)} ${m.centerCm.x} ${mapZ(m.centerCm.z)})`}
              fill={m.id===moduleId?'#E5B454':m.role==='window'?'#60A5FA':'#C7BEB0'} onClick={()=>setModuleId(m.id)}>
              <title>{m.id}</title></rect>
          ))}
          {(activeLocation.openings ?? []).map((op) => {
            const c = wallOpeningCoords(activeLocation, op.wall, op.rangeCm);
            const color = op.kind === 'door' ? '#E5B454' : op.kind === 'window' ? '#60A5FA' : '#9CA3AF';
            return (
              <line
                key={op.openingId}
                x1={c.x1}
                y1={mapZ(c.z1)}
                x2={c.x2}
                y2={mapZ(c.z2)}
                stroke={color}
                strokeWidth={strokeW * 1.9}
                strokeLinecap="square"
              />
            );
          })}
          {locProps.map((inst) => {
            if (inst.visible === false||hiddenTrafficIds.has(inst.instanceId)) return null;
            const def = getResolvedPropDef(safeWorld, inst.propId);
            const dim = inst.dimensionsOverrideCm ?? def?.dimensionsCm ?? { x: 40, y: 40, z: 40 };
            const sc = inst.scale ?? { x: 1, y: 1, z: 1 };
            const w = Math.max(8, dim.x * sc.x);
            const d = Math.max(8, dim.z * sc.z);
            const missing = !def || missingInstanceIds.has(inst.instanceId);
            const fill = missing ? '#D99B26' : inst.colorOverrideHex || def?.colorHex || '#8C8B86';
            const cx = inst.positionCm.x;
            const cz = inst.positionCm.z;
            const rotY = -(inst.rotationDeg?.y ?? 0);
            const pivotX = def?.pivot === 'hinge' && def.hingeSide === 'maxX' ? cx - w * 0.5 : def?.pivot === 'hinge' && def.hingeSide === 'minX' ? cx + w * 0.5 : cx;
            const isRound = def?.category === 'alarm_clock' || def?.category === 'tree' || def?.category === 'cup' || def?.category === 'lamp';
            return (
              <g key={inst.instanceId} transform={`rotate(${rotY} ${cx} ${mapZ(cz)})`}>
                {isRound ? (
                  <circle
                    cx={pivotX}
                    cy={mapZ(cz)}
                    r={Math.max(w, d) * 0.5}
                    fill={fill}
                    fillOpacity={missing ? 0.55 : 0.85}
                    stroke={missing ? '#F87171' : '#0B0B0D'}
                    strokeWidth={strokeW * 0.5}
                  />
                ) : (
                  <rect
                    x={pivotX - w * 0.5}
                    y={mapZ(cz + d * 0.5)}
                    width={w}
                    height={d}
                    fill={fill}
                    fillOpacity={missing ? 0.55 : 0.8}
                    stroke={missing ? '#F87171' : '#0B0B0D'}
                    strokeDasharray={missing ? `${strokeW * 2} ${strokeW}` : undefined}
                    strokeWidth={strokeW * 0.5}
                  />
                )}
              </g>
            );
          })}
          <text x={ox} y={mapZ(oz) + labelSize * 1.15} fill="#8C8B86" fontSize={labelSize} fontFamily="monospace">
            0,0 · +X→ · +Z↑
          </text>
        </svg>
        <div className="flex items-center justify-between gap-2 text-[9px] font-mono text-[#8C8B86] px-0.5 flex-wrap">
          <span>
            {activeLocation.kind} · {Math.round(activeLocation.sizeCm.x)}×{Math.round(activeLocation.sizeCm.y)}×
            {Math.round(activeLocation.sizeCm.z)} cm
          </span>
          <span>
            dinding {activeLocation.wallThicknessCm} cm · {(activeLocation.openings ?? []).length} bukaan
          </span>
        </div>
      </div>
    );
  }, [activeLocation, wallSegments, locProps, trafficCount, safeWorld, missingInstanceIds,moduleId]);

  return (
    <div className="rounded-lg border border-[#26262E] bg-[#131318] overflow-hidden text-[11px]">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full min-h-[36px] px-2.5 py-1.5 flex items-center justify-between gap-2 text-left hover:bg-[#191920] cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5 min-w-0 text-[#F4F3EF] font-medium truncate">
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 text-[#E5B454] shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-[#8C8B86] shrink-0" />
          )}
          <MapPin className="w-3 h-3 text-[#E5B454] shrink-0" aria-hidden="true" />
          <span className="truncate">
            Lokasi &amp; Properti (
            {activeLocation ? `${activeLocation.name} · ${locProps.length} prop` : 'lantai netral'})
          </span>
        </span>
        <span
          className={`font-mono text-[10px] shrink-0 ${
            errorCount > 0
              ? 'text-[#F87171]'
              : warningCount > 0
              ? 'text-[#F2BA59]'
              : activeLocation
              ? 'text-[#4ADE80]'
              : 'text-[#8C8B86]'
          }`}
        >
          {statusLabel}
        </span>
      </button>

      {open && (
        <div className="p-2.5 border-t border-[#26262E] bg-[#0E0E13] space-y-2.5">
          {scopedIssues.length > 0 && (
            <div className="space-y-1">
              {scopedIssues.map((issue, idx) => (
                <div
                  key={`${issue.code}_${issue.instanceId ?? idx}`}
                  className={`rounded border px-2 py-1 flex items-start gap-1.5 text-[10px] ${
                    issue.severity === 'error'
                      ? 'border-[#F87171]/50 bg-[#2A1215] text-[#F87171]'
                      : 'border-[#F2BA59]/50 bg-[#2A1D0D] text-[#F2BA59]'
                  }`}
                >
                  <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                  <span className="leading-snug break-words min-w-0">
                    [{issue.code}] {issue.message}
                  </span>
                </div>
              ))}
            </div>
          )}

          <section className="space-y-2 rounded border border-[#2C2A2A] bg-[#17171C] p-2">
            <h3 className="font-semibold text-[#E5B454]">Smart World Builder</h3>
            <div className="flex flex-wrap gap-2">
              <select aria-label="Jenis lingkungan" className="min-h-8 rounded bg-[#101015] px-2" value={preset}
                onChange={e=>setPreset(e.target.value as SmartWorldPreset)}>
                {WORLD_PRESETS.map(([id,label])=><option key={id} value={id}>{label}</option>)}
              </select>
              <select aria-label="Preset pencahayaan dunia" className="min-h-8 rounded bg-[#101015] px-2" value={lighting}
                onChange={e=>setLighting(e.target.value as SmartWorldLight)}>
                {WORLD_LIGHTS.map(([id,label])=><option key={id} value={id}>{label}</option>)}
              </select>
              <button type="button" className="min-h-8 rounded bg-[#E5B454] px-3 font-semibold text-[#121214]"
                onClick={()=>{
                  const result=addSmartWorld(safeWorld,preset,lighting);
                  commitWorld(result.world,result.location.locationId);setSurface('');setModuleId('');
                }}>Bangun lokasi</button>
              {activeLocation&&<button type="button" className="min-h-8 rounded border border-[#464246] px-2"
                onClick={()=>updateLocation(loc=>({...loc,lightingSpec:smartWorldLighting(lighting)}))}>Terapkan cahaya</button>}
            </div>
          </section>
          {/* Location link + quick creation */}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-semibold text-[#E5B454]">Lokasi Adegan</label>
            <div className="flex items-center gap-1.5 flex-wrap">
              <select
                value={scene.locationId ?? activeLocation?.locationId ?? ''}
                onChange={(e) => onChangeSceneLocationId(e.target.value || undefined)}
                aria-label="Pilih lokasi adegan"
                className="flex-1 min-w-[140px] min-h-[32px] px-2 rounded border border-[#26262E] bg-[#131318] text-[#F4F3EF] text-[11px]"
              >
                <option value="">— Default / Lantai netral —</option>
                {scene.locationId && !safeWorld.locations.some((l) => l.locationId === scene.locationId) && (
                  <option value={scene.locationId}>{scene.locationId} (TIDAK DITEMUKAN)</option>
                )}
                {safeWorld.locations.map((loc) => (
                  <option key={loc.locationId} value={loc.locationId}>
                    {loc.name} ({loc.kind})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleCreateLocation('interior')}
                className="min-h-[32px] px-2 rounded border border-[#26262E] bg-[#131318] text-[#F4F3EF] hover:border-[#E5B454] inline-flex items-center gap-1 text-[10px] cursor-pointer shrink-0"
              >
                <Plus className="w-3 h-3 text-[#E5B454]" />
                <span>Interior</span>
              </button>
              <button
                type="button"
                onClick={() => handleCreateLocation('exterior')}
                className="min-h-[32px] px-2 rounded border border-[#26262E] bg-[#131318] text-[#F4F3EF] hover:border-[#E5B454] inline-flex items-center gap-1 text-[10px] cursor-pointer shrink-0"
              >
                <Plus className="w-3 h-3 text-[#E5B454]" />
                <span>Eksterior</span>
              </button>
            </div>
          </div>

          <WorldLibraryPanel hasLocation={Boolean(activeLocation)} onUse={useLibraryAsset} />
          {activeLocation&&<WorldExpansionPanel key={activeLocation.locationId} world={safeWorld} location={activeLocation}
            commit={next=>commitWorld(next)}/>}
          {activeLocation && selectedShot && <FantasyShotControls shot={selectedShot} cast={cast}
            cues={(safeWorld.fantasyCues??[]).filter(c=>c.locationId===activeLocation.locationId&&(!c.shotId||c.shotId===selectedShot.id))}
            props={locProps} onLook={onCreatureLook}
            onPlacement={placement=>onChangeShots(scene.shots.map(shot=>shot.id===selectedShot.id?{...shot,
              castPlacements:shot.castPlacements?.map(p=>(p.actorId??p.castId)===(placement.actorId??placement.castId)?placement:p)}:shot))}
            onCue={(id,next)=>{
              const sanitized=next&&sanitizeFantasyCue(next);
              commitWorld({...safeWorld,fantasyCues:(safeWorld.fantasyCues??[]).flatMap(cue=>cue.id!==id?[cue]:sanitized?[sanitized]:[])});
            }}/> }

          <div className="flex flex-wrap items-center gap-2">
            <label>Kawasan fasilitas <select aria-label="Kawasan fasilitas" value={facility}
              onChange={e=>setFacility(e.target.value as typeof facility)} className="rounded bg-[#131318] p-1">
              {FACILITY_LAYOUTS.map(([id,name])=><option key={id} value={id}>{name}</option>)}
            </select></label>
            <button type="button" className="rounded border border-[#464246] px-2" onClick={()=>{
              const result=addFacilityLayout(safeWorld,facility);
              commitWorld(result.world,result.location.locationId);setModuleId('');setSurface('');
            }}>Tambah kawasan</button>
            {activeLocation&&<button type="button" className="rounded border border-[#464246] px-2" onClick={()=>{
              const result=duplicateProductionLocation(safeWorld,activeLocation,scene.id);
              commitWorld(result.world,result.location.locationId);setModuleId('');setSurface('');
            }}>Duplikat lokasi</button>}
          </div>
          {Boolean(activeLocation?.productionRoutes?.length)&&<div className="flex flex-wrap items-center gap-3">
            {trafficProps.length>0&&<label>Kendaraan {trafficCount}
              <input aria-label="Kepadatan kendaraan" type="range" min="0" max={trafficProps.length}
                value={trafficCount} onChange={e=>setTrafficCount(Number(e.target.value))}/>
            </label>}
            {selectedShot&&<label>NPC latar <input aria-label="Jumlah NPC latar" type="number" min="0"
              max={Math.min(12,npcCastIds.length)} value={npcDensity} className="w-12 rounded bg-[#131318]"
              onChange={e=>setNpcDensity(Math.min(12,npcCastIds.length,Math.max(0,Number(e.target.value))))}/></label>}
            {selectedShot&&<button type="button" onClick={placeBackgroundCast}
              className="rounded border border-[#464246] px-2">Terapkan ke shot</button>}
            {selectedShot&&selectedActor&&<label>Rute pejalan kaki <select aria-label="Rute lokasi" value={layoutRoute}
              onChange={e=>setLayoutRoute(e.target.value)} className="rounded bg-[#131318] p-1">
              <option value="">Pilih rute</option>
              {activeLocation?.productionRoutes?.filter(r=>r.kind==='pedestrian').map(r=>
                <option key={r.id} value={r.id}>{r.label}</option>)}
            </select></label>}
            {selectedShot&&selectedActor&&activeLocation?.productionRoutes?.some(r=>r.id===layoutRoute)&&
              <button type="button" onClick={()=>{
                const points=activeLocation.productionRoutes!.find(r=>r.id===layoutRoute)!.pointsCm;
                const segments=points.slice(1).map((point,index)=>findWorldRoute(safeWorld,activeLocation,points[index],point,scene.id));
                if(segments.some(segment=>!segment)){onError?.('Rute terhalang. Sesuaikan denah atau pilih rute lain.');return;}
                onChangeShots(scene.shots.map(shot=>shot.id===selectedShot.id?{...shot,castPlacements:shot.castPlacements?.map(p=>
                  p===selectedActor?{...p,positionCm:points[0],pathWaypointsCm:segments.flatMap(segment=>segment??[]),motionId:'walk'}:p)}:shot));
              }} className="rounded border border-[#464246] px-2">Pakai rute lokasi</button>}
            {npcCastIds.length===0&&<span>Tambahkan NPC ke cast episode untuk mengisi latar.</span>}
          </div>}
          {blueprintSvg}

          {activeLocation && <details className="space-y-2 rounded border border-[#26262E] p-2"
            onToggle={e=>setModuleToolsOpen(e.currentTarget.open)}>
            <summary className="cursor-pointer text-[#E5B454]">Modul, kamera, dan rute</summary>
            {moduleToolsOpen&&<>
            <div className="flex flex-wrap gap-2 pt-1">
              <label>Grid cm <select className="rounded bg-[#131318] p-1" value={grid} onChange={e=>setGrid(Number(e.target.value))}>
                {[5,10,20,25,50,100].map(size=><option key={size}>{size}</option>)}
              </select></label>
              <label>Komponen <select className="rounded bg-[#131318] p-1" value={kitIndex} onChange={e=>setKitIndex(Number(e.target.value))}>
                {['Dinding','Lantai','Pilar','Kaca','Atap','Balkon'].map((label,i)=><option key={label} value={i}>{label}</option>)}
              </select></label>
              <button type="button" className="rounded border border-[#464246] px-2" onClick={addModule}>Tambah modul</button>
            </div>
            {(activeLocation.modules?.length??0)>0&&<select aria-label="Pilih modul" value={moduleId} className="max-w-full rounded bg-[#131318] p-1"
                onChange={e=>setModuleId(e.target.value)}>
                <option value="">Pilih modul dari denah</option>
                {activeLocation.modules?.map(m=><option key={m.id} value={m.id}>{m.role} · {m.id}</option>)}
            </select>}
            {activeModule && <div className="flex flex-wrap gap-1">
              {(['centerCm','sizeCm'] as const).flatMap(field=>(['x','y','z'] as const).map(axis=><label key={field+axis}>
                {field==='centerCm'?'Posisi':'Ukuran'} {axis.toUpperCase()}
                <input type="number" className="ml-1 w-16 rounded bg-[#131318] p-1" step={grid} value={activeModule[field][axis]}
                  onChange={e=>moduleChange(m=>({...m,[field]:{...m[field],[axis]:Math.max(field==='sizeCm'?1:-100000,parseFiniteInput(e.target.value,m[field][axis]))}}))}/>
              </label>))}
              <label>Rot Y° <input type="number" className="w-16 rounded bg-[#131318] p-1" value={activeModule.rotationDeg?.y??0}
                onChange={e=>moduleChange(m=>({...m,rotationDeg:{x:m.rotationDeg?.x??0,y:parseFiniteInput(e.target.value,0),z:m.rotationDeg?.z??0}}))}/></label>
              <button type="button" className="rounded border border-[#464246] px-2" onClick={()=>{
                updateLocation(loc=>({...loc,modules:loc.modules?.filter(m=>m.id!==moduleId)}));setModuleId('');
              }}>Hapus modul</button>
            </div>}
            {selectedShot&&<div className="flex flex-wrap gap-2">
              <select aria-label="Shot untuk kamera atau rute" className="rounded bg-[#131318] p-1" value={selectedShot.id}
                onChange={e=>setShotId(e.target.value)}>
                {scene.shots.map(s=><option key={s.id} value={s.id}>{s.title||s.id}</option>)}
              </select>
              {Boolean(activeLocation.cameraAnchors?.length)&&<>
                <select aria-label="Anchor kamera" className="rounded bg-[#131318] p-1"
                  value={activeLocation.cameraAnchors?.some(a=>a.anchorId===cameraId)?cameraId:activeLocation.cameraAnchors?.[0]?.anchorId}
                  onChange={e=>setCameraId(e.target.value)}>
                  {activeLocation.cameraAnchors?.map(a=><option key={a.anchorId} value={a.anchorId}>{a.label}</option>)}
                </select>
                <button type="button" className="rounded border border-[#464246] px-2" onClick={applyCamera}>Pakai kamera</button>
              </>}
              {selectedActor?.positionCm&&<>
                <select aria-label="Pemeran untuk rute" className="rounded bg-[#131318] p-1"
                  value={selectedActor.actorId??selectedActor.castId} onChange={e=>setActorId(e.target.value)}>
                  {selectedShot.castPlacements?.map(p=><option key={p.actorId??p.castId} value={p.actorId??p.castId}>{p.castId}</option>)}
                </select>
                {(['x','y','z'] as const).map(axis=><label key={axis}>Tujuan {axis.toUpperCase()} <input type="number"
                  className="w-16 rounded bg-[#131318] p-1" value={routeEnd[axis]}
                  onChange={e=>setRouteEnd({...routeEnd,[axis]:parseFiniteInput(e.target.value,routeEnd[axis])})}/></label>)}
                <button type="button" className="rounded border border-[#464246] px-2" onClick={applyRoute}>Hitung rute</button>
              </>}
            </div>}
            {activeLocation.environment&&<label className="flex items-center gap-2">
              Jarak melayang karakter (cm)
              <input type="number" min="0" max="150" step="5" className="w-16 rounded bg-[#131318] p-1"
                value={activeLocation.environment.hoverCm??0}
                onChange={event=>{
                  const hoverCm=Math.min(150,Math.max(0,Number(event.target.value)||0));
                  updateLocation(loc=>loc.environment?{...loc,environment:{...loc.environment,hoverCm}}:loc);
                }}/>
            </label>}
            </>}
          </details>}

          {activeLocation && (
            <>
              {/* Add prop / upload GLB */}
              <div className="space-y-1.5">
                <span className="block text-[10px] font-semibold text-[#E5B454]">
                  Properti 3D ({locProps.length})
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <select aria-label="Permukaan properti" className="min-h-8 rounded border border-[#26262E] bg-[#131318] px-1"
                    value={selectedSurface??''} onChange={e=>setSurface(e.target.value)}>
                    <option value="">Lantai</option>
                    {locProps.filter(p=>['desk','nightstand','box'].includes(getResolvedPropDef(safeWorld,p.propId)?.category??''))
                      .map(p=><option key={p.instanceId} value={p.instanceId}>{p.name??p.instanceId}</option>)}
                  </select>
                  <select
                    value={selectedPropId}
                    onChange={(e) => setSelectedPropId(e.target.value)}
                    aria-label="Pilih properti untuk ditambahkan"
                    className="flex-1 min-w-[130px] min-h-[32px] px-2 rounded border border-[#26262E] bg-[#131318] text-[#F4F3EF] text-[10px]"
                  >
                    {allSelectableDefs.map((d) => (
                      <option key={d.propId} value={d.propId}>
                        {d.name} ({Math.round(d.dimensionsCm.x)}×{Math.round(d.dimensionsCm.y)}×{Math.round(d.dimensionsCm.z)} cm)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={()=>handleAddProp()}
                    className="min-h-[32px] px-2 rounded border border-[#E5B454]/60 bg-[#E5B454] text-[#0B0B0D] font-semibold inline-flex items-center gap-1 text-[10px] cursor-pointer shrink-0"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Tambah</span>
                  </button>
                  <label className="min-h-[32px] px-2 rounded border border-[#26262E] bg-[#131318] text-[#F4F3EF] hover:border-[#E5B454] inline-flex items-center gap-1 text-[10px] cursor-pointer shrink-0">
                    <Upload className="w-3 h-3 text-[#E5B454]" />
                    <span>{uploadingGlb ? 'Memuat…' : 'GLB'}</span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".glb,.gltf"
                      disabled={uploadingGlb}
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void handleUploadGlb(f);
                      }}
                    />
                  </label>
                </div>

                {locProps.length === 0 ? (
                  <p className="text-[10px] text-[#8C8B86]">Belum ada properti pada lokasi ini.</p>
                ) : (
                  <div className="space-y-1.5">
                    {locProps.map((inst) => {
                      const def = getResolvedPropDef(safeWorld, inst.propId);
                      const isMissing = !def || missingInstanceIds.has(inst.instanceId);
                      const dim = inst.dimensionsOverrideCm ?? def?.dimensionsCm;
                      const badge = summarizePropState(inst, isMissing);
                      const badgeCls =
                        badge.tone === 'red'
                          ? 'text-[#F87171] border-[#F87171]/50 bg-[#2A1215]'
                          : badge.tone === 'gold'
                          ? 'text-[#E5B454] border-[#E5B454]/40 bg-[#231B0E]'
                          : badge.tone === 'green'
                          ? 'text-[#4ADE80] border-[#4ADE80]/40 bg-[#102418]'
                          : 'text-[#8C8B86] border-[#26262E] bg-[#131318]';
                      const anchorCount = def?.interactionAnchors?.length ?? 0;
                      return (
                        <div
                          key={inst.instanceId}
                          className="rounded border border-[#26262E] bg-[#131318] p-2 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-1.5 min-w-0">
                            <div className="min-w-0 flex-1">
                              <div className="text-[11px] font-medium text-[#F4F3EF] truncate">
                                {inst.name || def?.name || inst.propId}
                              </div>
                              <div className="text-[9px] font-mono text-[#8C8B86] truncate">
                                {dim ? `${Math.round(dim.x)}×${Math.round(dim.y)}×${Math.round(dim.z)} cm` : 'dim ?'}
                                {` · ${anchorCount} anchor · ${def?.collider?.enabled ? def.collider.shape : 'no-col'}`}
                              </div>
                            </div>
                            <span className={`px-1.5 py-0.5 rounded border text-[9px] font-mono shrink-0 ${badgeCls}`}>
                              {badge.text}
                            </span>
                            {def&&<button type="button" className="min-h-7 rounded border border-[#464246] px-1"
                              onClick={()=>{
                                const result=fitWorldProp(safeWorld,activeLocation,def,inst,{gridCm:grid,surfaceId:selectedSurface,sceneId:scene.id});
                                if(result.ok)handlePatchProp(inst.instanceId,()=>result.instance);
                                else onError?.(result.reason);
                              }}>Snap</button>}
                            {def&&<button type="button" className="min-h-7 rounded border border-[#464246] px-1"
                              onClick={()=>handleAddProp(inst.propId,inst)}>Duplikat</button>}
                            <button
                              type="button"
                              onClick={() => handleRemoveProp(inst.instanceId)}
                              aria-label={`Hapus ${inst.name || inst.instanceId}`}
                              className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center rounded border border-[#26262E] text-[#8C8B86] hover:text-[#F87171] cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>

                          <div className="grid grid-cols-4 gap-1 text-[10px]">
                            <label className="min-w-0">
                              <span className="block text-[9px] text-[#8C8B86]">X cm</span>
                              <input
                                type="number"
                                step="1"
                                value={inst.positionCm.x}
                                onChange={(e) =>
                                  handlePatchProp(inst.instanceId, (p) => ({
                                    ...p,
                                    positionCm: { ...p.positionCm, x: parseFiniteInput(e.target.value, p.positionCm.x) },
                                  }))
                                }
                                className="w-full min-w-0 min-h-[26px] px-1 rounded border border-[#26262E] bg-[#0E0E13] font-mono text-[#F4F3EF]"
                              />
                            </label>
                            <label className="min-w-0">
                              <span className="block text-[9px] text-[#8C8B86]">Y cm</span>
                              <input
                                type="number"
                                step="1"
                                value={inst.positionCm.y}
                                onChange={(e) =>
                                  handlePatchProp(inst.instanceId, (p) => ({
                                    ...p,
                                    positionCm: { ...p.positionCm, y: parseFiniteInput(e.target.value, p.positionCm.y) },
                                  }))
                                }
                                className="w-full min-w-0 min-h-[26px] px-1 rounded border border-[#26262E] bg-[#0E0E13] font-mono text-[#F4F3EF]"
                              />
                            </label>
                            <label className="min-w-0">
                              <span className="block text-[9px] text-[#8C8B86]">Z cm</span>
                              <input
                                type="number"
                                step="1"
                                value={inst.positionCm.z}
                                onChange={(e) =>
                                  handlePatchProp(inst.instanceId, (p) => ({
                                    ...p,
                                    positionCm: { ...p.positionCm, z: parseFiniteInput(e.target.value, p.positionCm.z) },
                                  }))
                                }
                                className="w-full min-w-0 min-h-[26px] px-1 rounded border border-[#26262E] bg-[#0E0E13] font-mono text-[#F4F3EF]"
                              />
                            </label>
                            <label className="min-w-0">
                              <span className="block text-[9px] text-[#8C8B86]">Rot Y°</span>
                              <input
                                type="number"
                                step="5"
                                value={inst.rotationDeg?.y ?? 0}
                                onChange={(e) =>
                                  handlePatchProp(inst.instanceId, (p) => ({
                                    ...p,
                                    rotationDeg: {
                                      x: p.rotationDeg?.x ?? 0,
                                      y: parseFiniteInput(e.target.value, p.rotationDeg?.y ?? 0),
                                      z: p.rotationDeg?.z ?? 0,
                                    },
                                  }))
                                }
                                className="w-full min-w-0 min-h-[26px] px-1 rounded border border-[#26262E] bg-[#0E0E13] font-mono text-[#F4F3EF]"
                              />
                            </label>
                          </div>
                          {def?.propId.startsWith('p25bx_')&&<details className="text-[10px]">
                            <summary className="cursor-pointer text-[#C5BCAA]">Interaksi, warna, dan mekanisme</summary>
                            <div className="flex flex-wrap gap-2 pt-1">
                              {def.variants?.length&&<label>Varian <select value={String(inst.initialState?.custom?.variant??def.variants[0])}
                                className="bg-[#101015]" onChange={e=>handlePatchProp(inst.instanceId,p=>({...p,initialState:{...p.initialState,
                                  custom:{...p.initialState?.custom,variant:e.target.value}}}))}>
                                {def.variants.map(variant=><option key={variant}>{variant}</option>)}
                              </select></label>}
                              {def.colorHex&&<label>Warna <input type="color" value={inst.colorOverrideHex??def.colorHex}
                                onChange={e=>handlePatchProp(inst.instanceId,p=>({...p,colorOverrideHex:e.target.value}))}/></label>}
                              {[...new Set(def.parts?.flatMap(part=>part.motion?[part.motion.channel]:[])??[])].map(channel=>{
                                const range=channel.endsWith('Ratio');
                                const titles={openRatio:'Bukaan',slideRatio:'Geser',doorRatio:'Pintu',liftRatio:'Platform lift',
                                  stepRatio:'Siklus tangga',wheelSpinDeg:'Roda',steeringDeg:'Kemudi',rotorDeg:'Rotor'};
                                return <div key={channel}><label>{titles[channel]} <input type="number" step={range ? 0.05 : 5}
                                  min={range?0:undefined} max={range?1:undefined}
                                  value={Number(inst.initialState?.custom?.[channel]??0)} className="w-14 rounded bg-[#0E0E13] p-1"
                                  onChange={e=>handlePatchProp(inst.instanceId,p=>({...p,initialState:{...p.initialState,
                                    custom:{...p.initialState?.custom,[channel]:range?Math.max(0,Math.min(1,Number(e.target.value))):Number(e.target.value)||0}}}))}/></label>
                                  {selectedShot&&<button type="button" className="ml-1 rounded border border-[#464246] px-1"
                                    onClick={()=>animateControl(inst,channel)}>Animasikan</button>}</div>;
                              })}
                            </div>
                            {selectedActor&&def.interactionAnchors?.some(a=>a.anchorId==='grip_right')&&
                              <div className="flex flex-wrap gap-2 pt-1">
                                <select aria-label="Titik bawa" value={def.interactionAnchors.some(a=>a.anchorId===carrySocket)?carrySocket:'grip_right'}
                                  className="bg-[#101015]" onChange={e=>setCarrySocket(e.target.value)}>
                                  {def.interactionAnchors.filter(a=>['grip_right','grip_left','back_socket','shoulder_socket'].includes(a.anchorId))
                                    .map(a=><option value={a.anchorId} key={a.anchorId}>
                                      {({grip_right:'Tangan kanan',grip_left:'Tangan kiri',back_socket:'Punggung',shoulder_socket:'Bahu'} as Record<string,string>)[a.anchorId]}
                                    </option>)}
                                </select>
                                <button type="button" onClick={()=>carryProp(inst,def,'pickup')}>Ambil</button>
                                <button type="button" onClick={()=>carryProp(inst,def,'drop')}>Letakkan</button>
                                {selectedShot?.castPlacements?.some(a=>a!==selectedActor&&a.visible!==false)&&
                                  <button type="button" onClick={()=>carryProp(inst,def,'pass')}>Serahkan</button>}
                              </div>}
                            <p>{def.storyFunction}</p>
                            <p>{def.interactionAnchors?.map(a=>a.anchorId).join(' · ')}</p>
                          </details>}
                          {def?.category==='vehicle'&&!def.propId.startsWith('p25bx_')&&<details className="text-[10px]">
                            <summary className="cursor-pointer text-[#C5BCAA]">Kabin dan kontrol kendaraan</summary>
                            <label><input type="checkbox" checked={inst.initialState?.custom?.cabinCutaway===true}
                              onChange={e=>handlePatchProp(inst.instanceId,p=>({...p,initialState:{...p.initialState,
                                custom:{...p.initialState?.custom,cabinCutaway:e.target.checked}}}))}/> Lihat kabin</label>
                            {([['steeringDeg','Sudut kemudi'],['wheelSpinDeg','Rotasi roda']] as const).map(([key,label])=>
                              <label key={key} className="mx-1">{label}
                                <input type="number" value={Number(inst.initialState?.custom?.[key]??0)} className="w-16 rounded bg-[#0E0E13] p-1"
                                  onChange={e=>handlePatchProp(inst.instanceId,p=>({...p,initialState:{...p.initialState,
                                    custom:{...p.initialState?.custom,[key]:parseFiniteInput(e.target.value,0)}}}))}/></label>)}
                          </details>}
                          {dim&&<details className="text-[10px]">
                            <summary className="cursor-pointer text-[#C5BCAA]">Ukuran dan rotasi tambahan</summary>
                            <div className="grid grid-cols-3 gap-1 pt-1">
                              {(['x','y','z'] as const).map(axis=><label key={axis}>
                                Ukuran {axis.toUpperCase()} cm
                                <input type="number" min="1" step="1" value={dim[axis]} className="w-full rounded bg-[#0E0E13] p-1"
                                  onChange={e=>handlePatchProp(inst.instanceId,p=>({...p,
                                    dimensionsOverrideCm:{...dim,[axis]:Math.max(1,parseFiniteInput(e.target.value,dim[axis]))},
                                  }))}/>
                              </label>)}
                              {(['x','z'] as const).map(axis=><label key={axis}>
                                Rot {axis.toUpperCase()}°
                                <input type="number" step="5" value={inst.rotationDeg?.[axis]??0} className="w-full rounded bg-[#0E0E13] p-1"
                                  onChange={e=>handlePatchProp(inst.instanceId,p=>({...p,
                                    rotationDeg:{...p.rotationDeg??{x:0,y:0,z:0},[axis]:parseFiniteInput(e.target.value,0)},
                                  }))}/>
                              </label>)}
                            </div>
                          </details>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Prop cues (IK / state / contact summary) */}
              {locCues.length > 0 && (
                <div className="space-y-1">
                  <span className="block text-[10px] font-semibold text-[#E5B454]">
                    Cue Interaksi / IK / State ({locCues.length})
                  </span>
                  <div className="space-y-1">
                    {locCues.map((cue) => {
                      const propName =
                        locProps.find((p) => p.instanceId === cue.targetInstanceId)?.name ?? cue.targetInstanceId;
                      return (
                        <div
                          key={cue.cueId}
                          className="rounded border border-[#26262E] bg-[#131318] px-2 py-1 text-[10px] font-mono text-[#F4F3EF] flex items-center justify-between gap-2 flex-wrap"
                        >
                          <span className="truncate">
                            <span className="text-[#E5B454]">{cue.operation}</span> · {propName}
                            {cue.actorId ? ` (${cue.actorId}${cue.hand ? `/${cue.hand}` : ''})` : ''}
                          </span>
                          <span className="text-[#8C8B86] shrink-0">
                            {cue.startSec.toFixed(2)}–{cue.endSec.toFixed(2)}s
                            {typeof cue.contactTimeSec === 'number' ? ` · k:${cue.contactTimeSec.toFixed(2)}s` : ''}
                            {typeof cue.contactFrame === 'number' ? ` · f${cue.contactFrame}` : ''}
                            {cue.ikEnabled === false ? ' · no-IK' : ''}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

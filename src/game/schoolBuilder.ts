import * as THREE from 'three';
import { CharacterId, InventoryItem, LevelDef, MissionDef } from '../types/game';
import { buildWhiteDressApparition } from './ghostBuilder';
import { DynamicLightingSystem } from './lightingSystem';
import {
  createClassroomSignTexture,
  createLockerTexture,
  createSchoolFloorTexture,
  createSchoolWallTexture,
  createWoodTexture,
} from './textures';

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface HidingLocker {
  id: string;
  position: THREE.Vector3;
  exitPosition: THREE.Vector3;
  lookAngle: number;
  doorMesh: THREE.Mesh;
}

export interface SwingDoor {
  pivot: THREE.Group;
  position: THREE.Vector3;
  isOpen: boolean;
  targetAngle: number;
  colliderIdx: number | null;
}

export interface MissionTargetNode {
  missionIndex: number; // 0, 1, 2
  mission: MissionDef;
  position: THREE.Vector3;
  mesh: THREE.Group;
  beaconLight: THREE.PointLight;
  completed: boolean;
}

export interface WallAsset {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  isPerimeter: boolean;
}

export interface FindableItemNode {
  id: string;
  item: InventoryItem;
  position: THREE.Vector3;
  mesh: THREE.Group;
  collected: boolean;
  batteryBoost?: number;
  staminaBoost?: number;
  lifeBoost?: number;
  fullHeal?: boolean;
  gunPiece?: boolean;
  truthBoost?: number;
}

export interface BuiltSchoolLevel {
  group: THREE.Group;
  colliders: AABB[];
  wallAssets: WallAsset[];
  lockers: HidingLocker[];
  doors: SwingDoor[];
  missionTargets: MissionTargetNode[];
  findableItems: FindableItemNode[];
  patrolWaypoints: THREE.Vector3[];
  playerSpawn: THREE.Vector3;
  checkpointSpawn: THREE.Vector3;
  monsterSpawn: THREE.Vector3;
  dustPoints: THREE.Points;
  rainPoints: THREE.Points | null;
  apparition: ReturnType<typeof buildWhiteDressApparition> | null;
  dispose: () => void;
}

function addBoxCollider(colliders: AABB[], cx: number, cz: number, w: number, d: number) {
  colliders.push({
    minX: cx - w / 2,
    maxX: cx + w / 2,
    minZ: cz - d / 2,
    maxZ: cz + d / 2,
  });
}

function buildCompositeDesk(woodMat: THREE.Material, metalMat: THREE.Material, x: number, z: number, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  const top = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.65), woodMat);
  top.position.y = 0.75;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  const legGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.72, 6);
  [
    [-0.48, -0.26],
    [0.48, -0.26],
    [-0.48, 0.26],
    [0.48, 0.26],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, metalMat);
    leg.position.set(lx, 0.36, lz);
    leg.castShadow = true;
    g.add(leg);
  });

  // Chair tucked slightly askew for realism
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.42), woodMat);
  seat.position.set(0.04, 0.44, 0.48);
  seat.rotation.y = 0.14;
  seat.castShadow = true;
  g.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.04), woodMat);
  back.position.set(0.06, 0.68, 0.67);
  back.rotation.y = 0.14;
  back.castShadow = true;
  g.add(back);

  return g;
}

function buildCompositeNpc(id: CharacterId, x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const jacketColor =
    id === 'maya' ? 0x263547 : id === 'rahul' ? 0x3b2c24 : id === 'priya' ? 0x3a2433 : 0x181a1f;
  const hairColor = id === 'principal' ? 0x6b7280 : 0x111217;

  const bodyMat = new THREE.MeshStandardMaterial({ color: jacketColor, roughness: 0.75 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc2987c, roughness: 0.58 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.85 });

  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.82, 8), new THREE.MeshStandardMaterial({ color: 0x17191e, roughness: 0.85 }));
  legs.position.y = 0.41;
  legs.castShadow = true;
  g.add(legs);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.62, 10), bodyMat);
  torso.position.y = 1.12;
  torso.castShadow = true;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 16), skinMat);
  head.position.y = 1.58;
  head.castShadow = true;
  g.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hair.position.y = 1.6;
  hair.castShadow = true;
  g.add(hair);

  // Warm subtle rim indicator so NPCs are recognizable in dark chapters
  const aura = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.34, 24),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.03;
  g.add(aura);

  return g;
}

type CollectiblePropKind = 'key' | 'notebook' | 'photo' | 'tape' | 'note' | 'battery' | 'medkit' | 'flashlight' | 'gun_part';

function inferCollectibleKind(text: string): CollectiblePropKind {
  const low = text.toLowerCase();
  if (low.includes('key')) return 'key';
  if (low.includes('battery')) return 'battery';
  if (low.includes('flashlight') || low.includes('torch')) return 'flashlight';
  if (low.includes('photo') || low.includes('picture')) return 'photo';
  if (low.includes('tape') || low.includes('record') || low.includes('cctv') || low.includes('voice')) return 'tape';
  if (low.includes('notebook') || low.includes('diary') || low.includes('book') || low.includes('record')) return 'notebook';
  if (low.includes('med') || low.includes('aid') || low.includes('charm')) return 'medkit';
  return 'note';
}

function buildCollectibleMesh(kind: CollectiblePropKind, glowHex = 0xfbbf24): THREE.Group {
  const g = new THREE.Group();
  const metalGold = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: new THREE.Color(glowHex),
    emissiveIntensity: 0.7,
    roughness: 0.25,
    metalness: 0.85,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: new THREE.Color(glowHex),
    emissiveIntensity: 0.28,
    roughness: 0.45,
    metalness: 0.4,
  });

  if (kind === 'key') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 8, 16), metalGold);
    ring.position.x = -0.1;
    g.add(ring);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 8), metalGold);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.x = 0.06;
    g.add(shaft);
    const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.055, 0.02), metalGold);
    tooth1.position.set(0.14, -0.03, 0);
    g.add(tooth1);
    const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.04, 0.02), metalGold);
    tooth2.position.set(0.09, -0.025, 0);
    g.add(tooth2);
  } else if (kind === 'notebook') {
    const cover = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.045, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x451a1d, emissive: glowHex, emissiveIntensity: 0.28, roughness: 0.65 })
    );
    g.add(cover);
    const pages = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.032, 0.31),
      new THREE.MeshStandardMaterial({ color: 0xe7dfd0, roughness: 0.85 })
    );
    pages.position.x = 0.012;
    g.add(pages);
  } else if (kind === 'photo') {
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.014, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xe6e0d4, emissive: glowHex, emissiveIntensity: 0.22, roughness: 0.7 })
    );
    g.add(frame);
    const shot = new THREE.Mesh(
      new THREE.PlaneGeometry(0.22, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.5 })
    );
    shot.rotation.x = -Math.PI / 2;
    shot.position.set(0, 0.009, -0.025);
    g.add(shot);
  } else if (kind === 'tape') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.055, 0.17), trimMat);
    g.add(body);
    [-0.06, 0.06].forEach((sx) => {
      const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 12), metalGold);
      spool.position.set(sx, 0, 0);
      g.add(spool);
    });
    const recDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.016, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.2 })
    );
    recDot.position.set(0.09, 0.028, 0.055);
    g.add(recDot);
  } else if (kind === 'battery') {
    const cell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.22, 12),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, emissive: 0x38bdf8, emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.5 })
    );
    g.add(cell);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.055, 12), metalGold);
    cap.position.y = 0.095;
    g.add(cap);
  } else if (kind === 'medkit') {
    const kit = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.09, 0.2),
      new THREE.MeshStandardMaterial({ color: 0xdcd7ce, emissive: 0x991b1b, emissiveIntensity: 0.35, roughness: 0.45 })
    );
    g.add(kit);
    const crossH = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.015, 0.032),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xef4444, emissiveIntensity: 1.2 })
    );
    crossH.position.y = 0.05;
    g.add(crossH);
    const crossV = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.015, 0.11),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xef4444, emissiveIntensity: 1.2 })
    );
    crossV.position.y = 0.05;
    g.add(crossV);
  } else if (kind === 'flashlight') {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.28, 12), trimMat);
    tube.rotation.z = Math.PI / 2;
    g.add(tube);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.038, 0.08, 12), metalGold);
    head.rotation.z = Math.PI / 2;
    head.position.x = 0.16;
    g.add(head);
  } else if (kind === 'gun_part') {
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: new THREE.Color(glowHex),
      emissiveIntensity: 0.42,
      roughness: 0.28,
      metalness: 0.88,
    });
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.06), steelMat);
    slide.position.y = 0.025;
    g.add(slide);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.18, 10), steelMat);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(0.11, 0.028, 0);
    g.add(barrel);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.044), trimMat);
    grip.position.set(-0.07, -0.045, 0);
    grip.rotation.z = 0.24;
    g.add(grip);
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.018, 0.066),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.4 })
    );
    core.position.y = 0.026;
    g.add(core);
  } else {
    // Torn letter / warning note with crimson wax seal
    const sheet = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.012, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xe3dac5, emissive: glowHex, emissiveIntensity: 0.25, roughness: 0.85 })
    );
    g.add(sheet);
    const seal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.016, 12),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0xb91c1c, emissiveIntensity: 0.8 })
    );
    seal.position.set(0.05, 0.01, 0.08);
    g.add(seal);
  }

  return g;
}

export function buildSchoolLevel(
  level: LevelDef,
  scene: THREE.Scene,
  lighting: DynamicLightingSystem,
  maxAniso: number
): BuiltSchoolLevel {
  const group = new THREE.Group();
  const isNurseOffice = level.theme === 'nurses_office';
  const isDark = level.theme !== 'daylight_school' && !isNurseOffice;
  const colliders: AABB[] = [];
  const wallAssets: WallAsset[] = [];
  const lockers: HidingLocker[] = [];
  const doors: SwingDoor[] = [];
  const missionTargets: MissionTargetNode[] = [];
  const findableItems: FindableItemNode[] = [];
  const texturesToDispose: THREE.Texture[] = [];

  const floorTex = createSchoolFloorTexture(isDark, maxAniso);
  const wallTex = createSchoolWallTexture(isDark, maxAniso);
  const lockerTex = createLockerTexture(maxAniso);
  const woodTex = createWoodTexture(maxAniso);
  texturesToDispose.push(
    floorTex.map,
    floorTex.roughnessMap,
    floorTex.normalMap,
    wallTex.map,
    wallTex.bumpMap,
    wallTex.normalMap,
    lockerTex,
    woodTex
  );

  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex.map,
    roughnessMap: floorTex.roughnessMap,
    normalMap: floorTex.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: isDark ? 0.22 : 0.68,
    metalness: isDark ? 0.18 : 0.08,
    envMapIntensity: isDark ? 1.55 : 0.9,
  });

  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex.map,
    bumpMap: wallTex.bumpMap,
    bumpScale: 0.03,
    normalMap: wallTex.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.84,
    metalness: 0.04,
  });

  const ceilingMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x121518 : 0x525049,
    roughness: 0.9,
  });

  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.68, metalness: 0.06 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3b4248, roughness: 0.38, metalness: 0.82 });
  const lockerMat = new THREE.MeshStandardMaterial({ map: lockerTex, roughness: 0.42, metalness: 0.68 });

  // Deterministic pseudo-random variation per level ID so all 100 levels feel distinct
  const seedOffset = ((level.id * 37) % 10) * 0.25;

  // Main Floor (38m x 26m total footprint)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(38, 26), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Glossy 3D blood pools & dragged trails in haunted chapters (catches flashlight reflections!)
  if (isDark) {
    const bloodMat = new THREE.MeshStandardMaterial({
      color: 0x450305,
      roughness: 0.12,
      metalness: 0.08,
      envMapIntensity: 1.5,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const puddleCoords = [
      [-10.2, 0.3, 1.35],
      [-4.8, -0.6, 1.1],
      [2.4, 0.4, 1.55],
      [8.2, -5.2, 1.25],
      [0.2, 6.4, 1.4],
    ];
    puddleCoords.forEach(([bx, bz, rad], i) => {
      const puddle = new THREE.Mesh(new THREE.CircleGeometry(rad, 18), bloodMat);
      puddle.rotation.x = -Math.PI / 2;
      puddle.scale.set(1.3, 0.72 + (i % 2) * 0.35, 1);
      puddle.rotation.z = i * 0.7;
      puddle.position.set(bx, 0.022, bz);
      puddle.receiveShadow = true;
      group.add(puddle);
    });
  }

  // Ceiling (except open rooftop/courtyard feel still has dark rafters)
  if (level.theme !== 'rooftop_belltower') {
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(38, 26), ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 3.6;
    group.add(ceiling);
  }

  const wallH = 3.6;
  const makeWall = (x: number, z: number, w: number, d: number, addCol = true, isPerimeter = false) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), wallMat);
    m.position.set(x, wallH / 2, z);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    if (addCol) addBoxCollider(colliders, x, z, w, d);
    wallAssets.push({ mesh: m, x, z, width: w, depth: d, height: wallH, isPerimeter });
    return m;
  };

  // Outer perimeter walls
  makeWall(0, -13, 38, 0.5, true, true); // North outer
  makeWall(0, 13, 38, 0.5, true, true); // South outer
  makeWall(-19, 0, 0.5, 26, true, true); // West outer
  makeWall(19, 0, 0.5, 26, true, true); // East outer

  // Central Corridor runs X: -18..18, Z: -2.8..2.8
  // North Corridor Wall (with 2 room doorways at x=-8 and x=+6)
  makeWall(-14.2, -2.8, 7.6, 0.35);
  makeWall(-1.0, -2.8, 10.6, 0.35);
  makeWall(13.2, -2.8, 9.6, 0.35);

  // South Corridor Wall (with 1 large wing doorway at x=0 and windows letting moonlight/rain shadows in)
  makeWall(-10.5, 2.8, 16.5, 0.35);
  makeWall(10.5, 2.8, 16.5, 0.35);

  // Room Dividers (North West Room: x -18..-1, z -13..-2.8 | North East Room: x -1..18, z -13..-2.8)
  makeWall(-1, -7.9, 0.35, 10.2);

  // South Wing Dividers (with 2.4m doorway gaps at z=7.2..9.6 so SW & SE chambers are reachable)
  makeWall(-7, 5.0, 0.35, 4.4);
  makeWall(-7, 11.3, 0.35, 3.4);
  makeWall(7, 5.0, 0.35, 4.4);
  makeWall(7, 11.3, 0.35, 3.4);

  // Swinging Doors in the 3 doorways with frames & frosted glass windows (cast dynamic moving shadows!)
  const glassPaneMat = new THREE.MeshPhysicalMaterial({
    color: 0x9bb0bd,
    roughness: 0.35,
    metalness: 0.05,
    transparent: true,
    opacity: 0.45,
  });
  const addDoor = (x: number, z: number) => {
    const frameLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.8, 0.42), woodMat);
    frameLeft.position.set(x - 0.9, 1.4, z);
    group.add(frameLeft);
    const frameRight = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.8, 0.42), woodMat);
    frameRight.position.set(x + 0.9, 1.4, z);
    group.add(frameRight);
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.14, 0.42), woodMat);
    frameTop.position.set(x, 2.77, z);
    group.add(frameTop);

    const pivot = new THREE.Group();
    pivot.position.set(x - 0.85, 0, z);
    const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.7, 0.1), woodMat);
    doorMesh.position.set(0.85, 1.35, 0);
    doorMesh.castShadow = true;
    doorMesh.receiveShadow = true;
    pivot.add(doorMesh);

    const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.12), glassPaneMat);
    doorGlass.position.set(0.85, 1.85, 0);
    pivot.add(doorGlass);

    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), metalMat);
    handle.position.set(1.52, 1.2, 0.08);
    pivot.add(handle);

    group.add(pivot);
    doors.push({
      pivot,
      position: new THREE.Vector3(x, 0, z),
      isOpen: false,
      targetAngle: 0,
      colliderIdx: null,
    });
  };

  addDoor(-9.4, -2.8);
  addDoor(5.4, -2.8);
  addDoor(-0.9, 2.8);

  // Hiding Lockers along the corridor walls (players can slip inside!)
  const addLocker = (id: string, x: number, z: number, rotY: number) => {
    const lg = new THREE.Group();
    lg.position.set(x, 0, z);
    lg.rotation.y = rotY;

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.25, 0.72), lockerMat);
    body.position.y = 1.125;
    body.castShadow = true;
    body.receiveShadow = true;
    lg.add(body);

    const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.88, 2.12, 0.05), lockerMat);
    doorMesh.position.set(0, 1.12, 0.37);
    doorMesh.castShadow = true;
    lg.add(doorMesh);

    group.add(lg);
    addBoxCollider(colliders, x, z, 0.95, 0.75);

    const exitOffset = new THREE.Vector3(0, 0, 1.15).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    lockers.push({
      id,
      position: new THREE.Vector3(x, 0, z),
      exitPosition: new THREE.Vector3(x + exitOffset.x, 1.68, z + exitOffset.z),
      lookAngle: rotY,
      doorMesh,
    });
  };

  addLocker('locker-1', -14.5, -2.2, 0);
  addLocker('locker-2', -4.2, -2.2, 0);
  addLocker('locker-3', 11.4, -2.2, 0);
  addLocker('locker-4', 4.6, 2.2, Math.PI);

  // Populate Classrooms / Archive / Lab Props with shadow casting
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const dx = -14.5 + col * 3.4;
      const dz = -9.5 + row * 3.2;
      group.add(buildCompositeDesk(woodMat, metalMat, dx, dz, (level.id + col) % 3 === 0 ? 0.12 : 0));
      addBoxCollider(colliders, dx, dz, 1.15, 0.75);
    }
  }

  // East Room: Bookshelves / Archive / Lab Counters
  for (let i = 0; i < 3; i++) {
    const sx = 3.5 + i * 4.5;
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 0.65), woodMat);
    shelf.position.set(sx, 1.2, -10.5);
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    group.add(shelf);
    addBoxCollider(colliders, sx, -10.5, 2.6, 0.7);
  }

  // South Chamber: Pillars / Chalkboard / Generator Console
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 1.4, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x16261d, roughness: 0.75 })
  );
  board.position.set(0, 1.65, 12.6);
  group.add(board);

  // Wall-mounted Analog School Clock frozen at 11:58
  const clockGroup = new THREE.Group();
  clockGroup.position.set(-1.2, 2.75, -2.58);
  const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 20), metalMat);
  clockRim.rotation.x = Math.PI / 2;
  clockGroup.add(clockRim);
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.24, 20),
    new THREE.MeshStandardMaterial({ color: 0xcbc4b4, roughness: 0.65 })
  );
  clockFace.position.z = 0.035;
  clockGroup.add(clockFace);
  const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.01), new THREE.MeshBasicMaterial({ color: 0x111111 }));
  hourHand.position.set(0, 0.05, 0.04);
  clockGroup.add(hourHand);
  const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.19, 0.01), new THREE.MeshBasicMaterial({ color: 0x7f1d1d }));
  minHand.position.set(-0.04, 0.06, 0.042);
  minHand.rotation.z = 0.45;
  clockGroup.add(minHand);
  group.add(clockGroup);

  // Scattered Torn Notebook Pages & Overturned Chairs in Haunted Levels
  const paperMat = new THREE.MeshStandardMaterial({
    color: 0xd9d2c0,
    roughness: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  [
    [-12.4, 0.7, 0.3],
    [-6.1, -0.9, 1.1],
    [1.8, 0.8, -0.6],
    [7.4, -4.6, 0.8],
    [-8.5, -5.8, -0.4],
  ].forEach(([px, pz, rot]) => {
    const page = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.32), paperMat);
    page.rotation.x = -Math.PI / 2;
    page.rotation.z = rot;
    page.position.set(px, 0.025, pz);
    page.receiveShadow = true;
    group.add(page);
  });

  if (isNurseOffice) {
    const bedFrameMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.75 });
    const mattressMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 });
    const blanketMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.82 });
    const pillowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 });
    [
      [-14.2, -9.2],
      [-10.2, -9.2],
      [7.4, -9.0],
      [11.6, -9.0],
    ].forEach(([bx, bz]) => {
      const bed = new THREE.Group();
      bed.position.set(bx, 0, bz);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 2.05), bedFrameMat);
      frame.position.y = 0.35;
      frame.castShadow = true;
      bed.add(frame);
      const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.16, 1.98), mattressMat);
      mattress.position.y = 0.56;
      bed.add(mattress);
      const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 1.15), blanketMat);
      blanket.position.set(0, 0.62, 0.38);
      bed.add(blanket);
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.1, 0.36), pillowMat);
      pillow.position.set(0, 0.68, -0.72);
      bed.add(pillow);
      group.add(bed);
      addBoxCollider(colliders, bx, bz, 1.15, 2.08);
    });

    // Glowing Red Medical Cross emblem on central hallway wall
    const crossMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.6 });
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.24, 0.08), crossMat);
    crossH.position.set(-1.2, 2.05, -2.56);
    group.add(crossH);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.84, 0.08), crossMat);
    crossV.position.set(-1.2, 2.05, -2.56);
    group.add(crossV);
  } else if (isDark) {
    const overturned = buildCompositeDesk(woodMat, metalMat, 9.2, 0.85, 0.65);
    overturned.rotation.z = 1.25;
    overturned.position.y = 0.42;
    group.add(overturned);
    addBoxCollider(colliders, 9.2, 0.85, 1.1, 0.9);
  }

  // Rusted Metal Classroom Corridor Signs above lockers & doorways
  const sign101Tex = createClassroomSignTexture(maxAniso, isNurseOffice ? "NURSE'S WARD →" : 'CLASSROOM 101 →');
  const sign102Tex = createClassroomSignTexture(maxAniso, isNurseOffice ? 'MEDICAL ROOM →' : 'CLASSROOM 102 →');
  texturesToDispose.push(sign101Tex, sign102Tex);

  const addWallSign = (tex: THREE.CanvasTexture, x: number, y: number, z: number, rotY = 0) => {
    const signFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.06, 0.56, 0.04),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.45 })
    );
    signFrame.position.set(x, y, z);
    signFrame.rotation.y = rotY;
    signFrame.castShadow = true;
    group.add(signFrame);
  };
  addWallSign(sign101Tex, -12.6, 2.32, -2.59, 0);
  addWallSign(sign102Tex, 1.8, 2.32, -2.59, 0);

  // Moonlit Corridor Window Bays along the South Wall (cold mist blue glow + dark mullions)
  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: 0x3b6088,
    emissive: new THREE.Color(isDark ? 0x1c3a5e : 0x89a9cc),
    emissiveIntensity: isDark ? 1.15 : 0.7,
    roughness: 0.25,
    metalness: 0.1,
  });
  const mullionMat = new THREE.MeshStandardMaterial({ color: 0x0d1116, roughness: 0.65, metalness: 0.4 });
  [-13.8, -7.5, 8.2, 14.5].forEach((wx) => {
    const winGroup = new THREE.Group();
    winGroup.position.set(wx, 1.85, 2.61);

    const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.5), windowGlassMat);
    pane.rotation.y = Math.PI;
    winGroup.add(pane);

    [-1.55, -0.52, 0.52, 1.55].forEach((mx) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.56, 0.06), mullionMat);
      bar.position.set(mx, 0, -0.02);
      winGroup.add(bar);
    });
    [-0.75, 0, 0.75].forEach((my) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.08, 0.06), mullionMat);
      bar.position.set(0, my, -0.02);
      winGroup.add(bar);
    });
    group.add(winGroup);
  });

  // Structural Corridor Pillars & Ceiling Cross-Beams (cast crisp dramatic shadows!)
  [-14, -8, -2, 4, 10, 15].forEach((bx) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 5.6), ceilingMat);
    beam.position.set(bx, wallH - 0.12, 0);
    beam.castShadow = true;
    beam.receiveShadow = true;
    group.add(beam);
  });
  [-12, -4, 4, 12].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, wallH, 0.45), wallMat);
    pillar.position.set(px, wallH / 2, 2.35);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);
    addBoxCollider(colliders, px, 2.35, 0.5, 0.5);
  });

  // Distant haunting white-dress corridor apparition in dark levels
  const apparition = isDark ? buildWhiteDressApparition(maxAniso) : null;
  if (apparition) {
    apparition.group.position.set(8.8, 0, 1.15);
    group.add(apparition.group);
  }

  // Dynamic Lighting Placement (lean PointLight count + glowing bloom meshes for 60fps lag-free play)
  lighting.addSwingingSuspenseLamp(0, 3.55, 0);
  lighting.addFluorescentFixture(-11, 3.5, 0, true, true, true);
  lighting.addFluorescentFixture(-3, 3.5, 0, false, false, false);
  lighting.addFluorescentFixture(6, 3.5, 0, true, true, true);
  lighting.addFluorescentFixture(13, 3.5, 0, true, false, false);
  lighting.addFluorescentFixture(-9, 3.5, -8, true, true, true);
  lighting.addFluorescentFixture(9, 3.5, -8, true, false, true);
  lighting.addFluorescentFixture(0, 3.5, 8.5, true, true, true);

  lighting.addEmergencyBulkhead(-16.5, 2.6, -2.55, true);
  lighting.addEmergencyBulkhead(0, 2.6, 2.55, false);
  lighting.addEmergencyBulkhead(16.5, 2.6, -2.55, true);

  // Place 3 Sequential Mission Target Nodes across the 3 school sectors
  const missionCoords = [
    new THREE.Vector3(-9.5 + seedOffset, 0, -7.8), // Mission 1: North-West Room
    new THREE.Vector3(8.5 - seedOffset, 0, -8.2), // Mission 2: North-East Room
    new THREE.Vector3(0, 0, 10.6), // Mission 3: South Chamber / Final Gate
  ];

  level.missions.forEach((m, idx) => {
    const pos = missionCoords[idx];
    const nodeGroup = new THREE.Group();
    nodeGroup.position.copy(pos);

    if (m.type === 'talk_npc') {
      const npcId: CharacterId = m.text.toLowerCase().includes('rahul')
        ? 'rahul'
        : m.text.toLowerCase().includes('principal')
        ? 'principal'
        : m.text.toLowerCase().includes('librarian') || m.text.toLowerCase().includes('priya')
        ? 'priya'
        : 'maya';
      nodeGroup.add(buildCompositeNpc(npcId, 0, 0));
    } else if (m.type === 'solve_puzzle') {
      const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.35, 0.55), metalMat);
      consoleBox.position.y = 0.675;
      consoleBox.castShadow = true;
      nodeGroup.add(consoleBox);

      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.62, 0.42),
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          emissive: new THREE.Color(idx === 2 ? 0xd97706 : 0x38bdf8),
          emissiveIntensity: 1.4,
        })
      );
      screen.position.set(0, 1.05, 0.285);
      nodeGroup.add(screen);
    } else if (m.type === 'unlock_exit') {
      const gateFrame = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 2.7, 0.24),
        new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.4, metalness: 0.85 })
      );
      gateFrame.position.y = 1.35;
      gateFrame.castShadow = true;
      nodeGroup.add(gateFrame);

      const exitSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.28, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xef4444, emissiveIntensity: 1.6 })
      );
      exitSign.position.set(0, 2.95, 0.08);
      nodeGroup.add(exitSign);
    } else {
      // Pedestal + distinct physical 3D clue/key/photo/notebook/tape item
      const table = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.8, 0.85), woodMat);
      table.position.y = 0.4;
      table.castShadow = true;
      table.receiveShadow = true;
      nodeGroup.add(table);

      const propKind = inferCollectibleKind(m.text);
      const artifact = buildCollectibleMesh(propKind, 0xf59e0b);
      artifact.position.y = 1.05;
      artifact.name = 'floatingArtifact';
      nodeGroup.add(artifact);
    }

    const beaconLight = new THREE.PointLight(idx === 2 ? 0xf59e0b : 0xfcd34d, 1.1, 6.5, 2);
    beaconLight.position.set(0, 1.7, 0);
    nodeGroup.add(beaconLight);

    // Subtle ground ring only visible for active mission
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 0.88, 28),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    ring.name = 'missionRing';
    nodeGroup.add(ring);

    group.add(nodeGroup);
    missionTargets.push({
      missionIndex: idx,
      mission: m,
      position: pos.clone(),
      mesh: nodeGroup,
      beaconLight,
      completed: false,
    });
  });

  // Place 7 Discoverable Horror & Survival Items across every room & hallway corner of the level
  interface FindableBlueprint {
    key: string;
    name: string;
    prop: CollectiblePropKind;
    kind: InventoryItem['kind'];
    desc: string;
    x: number;
    y: number;
    z: number;
    glow: number;
    batteryBoost?: number;
    staminaBoost?: number;
    lifeBoost?: number;
    fullHeal?: boolean;
    gunPiece?: boolean;
    truthBoost?: number;
  }

  const findableBlueprints: FindableBlueprint[] = [
    {
      key: 'battery',
      name: 'Spare Flashlight Battery',
      prop: 'battery',
      kind: 'tool',
      desc: `Fresh heavy-duty cell found on a desk in Level ${level.id}. Restores +35% flashlight battery.`,
      x: -14.5 + (level.id % 2) * 3.4,
      y: 0.92,
      z: -9.5,
      glow: 0x38bdf8,
      batteryBoost: 35,
    },
    {
      key: 'diary',
      name: `1998 Torn Diary Page #${level.id}`,
      prop: 'notebook',
      kind: 'clue',
      desc: `Handwritten margin note mentioning St. Jude High's sealed wing during "${level.title}".`,
      x: -16.4,
      y: 0.95,
      z: -5.2 - seedOffset * 0.4,
      glow: 0xfbbf24,
      truthBoost: 2,
    },
    {
      key: 'key',
      name: `Rusted Locker Key #${level.id}`,
      prop: 'key',
      kind: 'key',
      desc: `Stamped with tag #10${(level.id % 9) + 1}. Dropped beside the blood-stained corridor lockers.`,
      x: -6.8 + seedOffset * 0.5,
      y: 0.95,
      z: 1.65,
      glow: 0xf59e0b,
      truthBoost: 1,
    },
    {
      key: 'photo',
      name: `Haunted Polaroid #${level.id}`,
      prop: 'photo',
      kind: 'photo',
      desc: `Faded 1998 photograph showing an empty corridor—with a shadow standing behind Classroom 101.`,
      x: 13.6,
      y: 0.95,
      z: -6.2,
      glow: 0xfbbf24,
      truthBoost: 2,
    },
    {
      key: 'tape',
      name: `Cassette Recording #${level.id}`,
      prop: 'tape',
      kind: 'recording',
      desc: `Microcassette recovered near the archive shelves containing whispered hallway static.`,
      x: 3.6 + (level.id % 3) * 4.2,
      y: 0.95,
      z: -9.2,
      glow: 0xef4444,
      truthBoost: 2,
    },
    {
      key: 'stamina',
      name: 'First-Aid & Stamina Kit',
      prop: 'medkit',
      kind: 'tool',
      desc: `Emergency nurse station pouch. Restores +50% sprint stamina immediately.`,
      x: -11.4,
      y: 0.92,
      z: 8.6,
      glow: 0xef4444,
      staminaBoost: 50,
    },
    {
      key: 'charm',
      name: 'Protective Silver Charm',
      prop: 'note',
      kind: 'clue',
      desc: `Maya's lucky ribbon & note tucked beneath the chalkboard. Restores +1 Life if injured (up to 5).`,
      x: 11.2,
      y: 0.95,
      z: 9.4,
      glow: 0xfde047,
      lifeBoost: 1,
      batteryBoost: 20,
      truthBoost: 2,
    },
    ...(isNurseOffice
      ? [
          {
            key: 'nurse-full-kit-1',
            name: "Nurse's Master Trauma Kit",
            prop: 'medkit' as CollectiblePropKind,
            kind: 'tool' as InventoryItem['kind'],
            desc: 'Complete school infirmary medical kit. Restores all lost hearts to the full 5/5 count immediately!',
            x: -6.4,
            y: 0.95,
            z: 0.1,
            glow: 0x10b981,
            fullHeal: true,
            lifeBoost: 5,
            staminaBoost: 100,
            batteryBoost: 50,
          },
          {
            key: 'nurse-full-kit-2',
            name: 'Emergency Ward Recovery Pack',
            prop: 'medkit' as CollectiblePropKind,
            kind: 'tool' as InventoryItem['kind'],
            desc: 'Sterile bandages, adrenaline, and painkillers. Restores lost hearts back to the full 5/5 count!',
            x: 8.6,
            y: 0.95,
            z: -5.4,
            glow: 0xef4444,
            fullHeal: true,
            lifeBoost: 5,
            staminaBoost: 100,
            batteryBoost: 50,
          },
        ]
      : [
          {
            key: 'gun-piece-1',
            name: 'Hidden Gun Piece (Barrel)',
            prop: 'gun_part' as CollectiblePropKind,
            kind: 'tool' as InventoryItem['kind'],
            desc: 'Tucked-away steel barrel for the Spirit Handgun. Collect all 3 hidden pieces to fix the gun!',
            x: level.id % 3 === 0 ? -17.1 : level.id % 3 === 1 ? -2.6 : -17.0,
            y: 0.28,
            z: level.id % 3 === 0 ? -11.4 : level.id % 3 === 1 ? -11.2 : -4.2,
            glow: 0x38bdf8,
            gunPiece: true,
          },
          {
            key: 'gun-piece-2',
            name: 'Hidden Gun Piece (Trigger Frame)',
            prop: 'gun_part' as CollectiblePropKind,
            kind: 'tool' as InventoryItem['kind'],
            desc: 'Hidden trigger grip assembly. Combine all 3 pieces to assemble your ∞ Infinity Bullet weapon!',
            x: level.id % 3 === 0 ? 16.8 : level.id % 3 === 1 ? 1.2 : 16.6,
            y: 0.28,
            z: level.id % 3 === 0 ? -11.6 : level.id % 3 === 1 ? -11.4 : -4.2,
            glow: 0x38bdf8,
            gunPiece: true,
          },
          {
            key: 'gun-piece-3',
            name: 'Hidden Gun Piece (Infinity Core Slide)',
            prop: 'gun_part' as CollectiblePropKind,
            kind: 'tool' as InventoryItem['kind'],
            desc: 'Final handgun slide with unlimited silver-spirit charge. Collect to fix & arm your gun!',
            x: level.id % 3 === 0 ? -15.6 : level.id % 3 === 1 ? 15.6 : -5.4,
            y: 0.28,
            z: level.id % 3 === 0 ? 11.2 : level.id % 3 === 1 ? 11.2 : 11.4,
            glow: 0x38bdf8,
            gunPiece: true,
          },
        ]),
  ];

  const findRingMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.34,
  });
  const gunRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.24,
  });
  const findRingGeo = new THREE.RingGeometry(0.32, 0.4, 20);
  const gunRingGeo = new THREE.RingGeometry(0.16, 0.22, 16);

  findableBlueprints.forEach((bp) => {
    const holder = new THREE.Group();
    holder.position.set(bp.x, 0, bp.z);

    // Small floor pedestal for visible survival supplies, while hidden gun pieces stay tucked close to floor/corners
    if (bp.key !== 'battery' && !bp.gunPiece) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, 0.55), woodMat);
      crate.position.y = 0.36;
      crate.castShadow = true;
      crate.receiveShadow = true;
      holder.add(crate);
    }

    const propGroup = buildCollectibleMesh(bp.prop, bp.glow);
    propGroup.position.y = bp.y;
    propGroup.name = 'findableProp';
    holder.add(propGroup);

    const floorRing = new THREE.Mesh(bp.gunPiece ? gunRingGeo : findRingGeo, bp.gunPiece ? gunRingMat : findRingMat);
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.03;
    holder.add(floorRing);

    group.add(holder);
    findableItems.push({
      id: `find-${level.id}-${bp.key}`,
      item: {
        id: `find-${level.id}-${bp.key}`,
        name: bp.name,
        levelId: level.id,
        description: bp.desc,
        kind: bp.kind,
      },
      position: new THREE.Vector3(bp.x, 0, bp.z),
      mesh: holder,
      collected: false,
      batteryBoost: bp.batteryBoost,
      staminaBoost: bp.staminaBoost,
      lifeBoost: bp.lifeBoost,
      fullHeal: bp.fullHeal,
      gunPiece: bp.gunPiece,
      truthBoost: bp.truthBoost,
    });
  });

  // Floating Atmospheric Dust Motes
  const dustCount = 260;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * 34;
    dustPositions[i * 3 + 1] = 0.3 + Math.random() * 3.0;
    dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 24;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xd6d3cd,
    size: 0.045,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  group.add(dustPoints);

  // Rain streaks if rainy theme
  let rainPoints: THREE.Points | null = null;
  if (level.hasRain) {
    const rainCount = 420;
    const rPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rPos[i * 3] = (Math.random() - 0.5) * 36;
      rPos[i * 3 + 1] = Math.random() * 4.5;
      rPos[i * 3 + 2] = (Math.random() - 0.5) * 24;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
    const rMat = new THREE.PointsMaterial({
      color: 0x9fb8d6,
      size: 0.055,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    rainPoints = new THREE.Points(rGeo, rMat);
    group.add(rainPoints);
  }

  scene.add(group);

  const patrolWaypoints = [
    new THREE.Vector3(13.0, 0, 0),
    new THREE.Vector3(5.4, 0, 0),
    new THREE.Vector3(5.4, 0, -5.5),
    new THREE.Vector3(12.0, 0, -5.5),
    new THREE.Vector3(5.4, 0, -5.5),
    new THREE.Vector3(5.4, 0, 0),
    new THREE.Vector3(-0.9, 0, 0),
    new THREE.Vector3(-0.9, 0, 7.2),
    new THREE.Vector3(-0.9, 0, 0),
    new THREE.Vector3(-9.4, 0, 0),
    new THREE.Vector3(-9.4, 0, -5.2),
    new THREE.Vector3(-9.4, 0, 0),
  ];

  const dispose = () => {
    apparition?.dispose();
    texturesToDispose.forEach((t) => t.dispose());
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material?.dispose();
      }
    });
    scene.remove(group);
  };

  return {
    group,
    colliders,
    wallAssets,
    lockers,
    doors,
    missionTargets,
    findableItems,
    patrolWaypoints,
    playerSpawn: new THREE.Vector3(-15.5, 1.68, 0),
    checkpointSpawn: new THREE.Vector3(0, 1.68, 0),
    monsterSpawn: new THREE.Vector3(13.0, 0, 0),
    dustPoints,
    rainPoints,
    apparition,
    dispose,
  };
}

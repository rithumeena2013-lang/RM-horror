import * as THREE from 'three';
import { GhostVariant, StalkerSkinMode } from '../types/game';
import {
  createBloodiedUniformTexture,
  createBloodshotEyeTexture,
  createUncannyGhostFaceTexture,
} from './textures';

export interface GhostRig {
  root: THREE.Group;
  headGroup: THREE.Group;
  jawGroup: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  auraMesh: THREE.Mesh;
  faceLight: THREE.PointLight;
  update: (
    time: number,
    delta: number,
    playerPos: THREE.Vector3,
    state: 'absent' | 'patrol' | 'investigate' | 'chase',
    distToPlayer: number,
    punchProgress?: number
  ) => void;
  dispose: () => void;
}

const _lookTarget = new THREE.Vector3();

export function buildUncannyGhost(
  variant: GhostVariant,
  maxAniso: number,
  stalkerSkin: StalkerSkinMode = 'karthi_annan',
  customSkinDataUrl: string | null = null
): GhostRig {
  const root = new THREE.Group();
  const isKarthi = stalkerSkin === 'karthi_annan';
  const faceMaps = createUncannyGhostFaceTexture(variant, maxAniso);
  const eyeMap = createBloodshotEyeTexture(maxAniso);
  const uniformTex = createBloodiedUniformTexture(maxAniso, variant === 'burnt_principal');

  const skinMat = new THREE.MeshStandardMaterial({
    map: faceMaps.map,
    bumpMap: faceMaps.bumpMap,
    bumpScale: 0.038,
    roughnessMap: faceMaps.roughnessMap,
    roughness: 0.52,
    metalness: 0.05,
  });

  const handSkinMat = new THREE.MeshStandardMaterial({
    color: isKarthi ? 0x8d634b : variant === 'burnt_principal' ? 0x6f5b55 : 0xa99b93,
    roughness: 0.45,
    metalness: 0.05,
  });

  const bloodyTipMat = new THREE.MeshStandardMaterial({
    color: isKarthi ? 0x2b1214 : 0x520608,
    roughness: 0.25,
    metalness: 0.08,
  });

  const uniformMat = new THREE.MeshStandardMaterial({
    map: isKarthi ? null : uniformTex,
    color: isKarthi ? 0x161922 : 0xffffff,
    roughness: isKarthi ? 0.68 : 0.88,
    metalness: isKarthi ? 0.14 : 0.04,
    side: THREE.DoubleSide,
  });

  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x0e1118,
    roughness: 0.85,
    metalness: 0.05,
  });

  const tieBeltMat = new THREE.MeshStandardMaterial({
    color: isKarthi ? 0x7f1d1d : 0x13161d,
    roughness: 0.72,
    metalness: 0.08,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x050507,
    roughness: 0.94,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });

  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xc2b9a5,
    roughness: 0.42,
    metalness: 0.05,
  });

  // Piercing glowing eyes (intense amber-crimson for Karthi Annan, ghostly cyan-white for Haunted Ghost)
  const eyeMat = new THREE.MeshStandardMaterial({
    map: eyeMap,
    color: 0xffffff,
    emissive: new THREE.Color(isKarthi ? 0xff4522 : 0xdaf3ff),
    emissiveIntensity: isKarthi ? 3.2 : 3.6,
    roughness: 0.08,
    metalness: 0.0,
  });

  if (isKarthi) {
    // Athletic stalker legs & boots
    [-0.12, 0.12].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.96, 10), pantsMat);
      leg.position.set(lx, 0.48, 0);
      leg.castShadow = true;
      root.add(leg);
    });
  } else {
    // 1. Pleated blood-stained school skirt (bottom-center grounded at y = 0)
    const skirtGeo = new THREE.CylinderGeometry(0.19, 0.44, 0.98, 22, 3, true);
    const posAttr = skirtGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const z = posAttr.getZ(i);
      const ang = Math.atan2(z, x);
      const pleat = Math.sin(ang * 14) * 0.025 * (0.6 - y);
      const radScale = 1 + pleat;
      posAttr.setX(i, x * radScale);
      posAttr.setZ(i, z * radScale);
      if (y < -0.35) {
        posAttr.setY(i, y + Math.sin(ang * 7) * 0.045);
      }
    }
    skirtGeo.computeVertexNormals();
    const skirt = new THREE.Mesh(skirtGeo, uniformMat);
    skirt.position.y = 0.56;
    skirt.castShadow = true;
    skirt.receiveShadow = true;
    root.add(skirt);

    // Pale shadow legs slightly visible beneath skirt
    const legGeo = new THREE.CylinderGeometry(0.06, 0.048, 0.65, 8);
    [-0.1, 0.1].forEach((lx) => {
      const leg = new THREE.Mesh(legGeo, handSkinMat);
      leg.position.set(lx, 0.32, 0);
      leg.castShadow = true;
      root.add(leg);
    });
  }

  // 2. Waist Belt
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(isKarthi ? 0.22 : 0.195, isKarthi ? 0.22 : 0.205, 0.08, 16), tieBeltMat);
  belt.position.set(0, 1.04, 0.01);
  belt.castShadow = true;
  root.add(belt);

  // 3. Jacket / Blouse Torso
  const torsoGeo = new THREE.CylinderGeometry(isKarthi ? 0.26 : 0.21, isKarthi ? 0.21 : 0.185, 0.66, 14);
  const torso = new THREE.Mesh(torsoGeo, uniformMat);
  torso.position.set(0, 1.4, 0.02);
  torso.rotation.x = isKarthi ? 0.09 : 0.16;
  torso.castShadow = true;
  root.add(torso);

  // Inner stripe / crooked necktie
  const tieBlade = new THREE.Mesh(new THREE.BoxGeometry(isKarthi ? 0.11 : 0.085, 0.46, 0.03), tieBeltMat);
  tieBlade.position.set(0.01, 1.41, isKarthi ? 0.23 : 0.21);
  tieBlade.rotation.x = 0.1;
  tieBlade.rotation.z = isKarthi ? 0 : -0.06;
  tieBlade.castShadow = true;
  root.add(tieBlade);

  if (!isKarthi) {
    const collarGeo = new THREE.BoxGeometry(0.14, 0.08, 0.04);
    [-0.08, 0.08].forEach((cx, idx) => {
      const col = new THREE.Mesh(collarGeo, uniformMat);
      col.position.set(cx, 1.66, 0.16);
      col.rotation.z = idx === 0 ? -0.45 : 0.45;
      col.rotation.x = 0.2;
      root.add(col);
    });
  }

  // 4. Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.105, 0.24, 10), handSkinMat);
  neck.position.set(0, 1.77, 0.08);
  neck.rotation.x = isKarthi ? 0.16 : 0.28;
  neck.castShadow = true;
  root.add(neck);

  // 5. Head Group (pale haunted face, glowing white eyes, unhinged screaming jaw, wild black hair)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.96, 0.15);
  root.add(headGroup);

  const skullGeo = new THREE.SphereGeometry(0.21, 24, 24);
  skullGeo.scale(0.84, 1.18, 0.94);
  const skull = new THREE.Mesh(skullGeo, skinMat);
  skull.rotation.y = -Math.PI / 2; // align canvas face center onto +Z
  skull.castShadow = true;
  headGroup.add(skull);

  // Deep hollowed eye socket shadow rims
  const socketMat = new THREE.MeshBasicMaterial({ color: 0x050406 });
  [-0.068, 0.07].forEach((sx, idx) => {
    const rim = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 12), socketMat);
    rim.scale.set(1.05, 0.88, 0.5);
    rim.position.set(sx, idx === 0 ? 0.03 : 0.036, 0.155);
    headGroup.add(rim);
  });

  // 6 & 7. Piercing glowing white eyes recessed inside black sockets
  const eyeGeo = new THREE.SphereGeometry(0.029, 14, 14);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.068, 0.03, 0.172);
  headGroup.add(leftEye);

  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.07, 0.036, 0.172);
  headGroup.add(rightEye);

  // Upper teeth rim inside screaming mouth
  for (let t = -3; t <= 3; t++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.028, 4), boneMat);
    tooth.position.set(t * 0.018, -0.075, 0.17);
    tooth.rotation.x = Math.PI;
    headGroup.add(tooth);
  }

  // 8. Articulated wide-screaming lower jaw
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.095, 0.08);
  headGroup.add(jawGroup);

  const jawMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.16), skinMat);
  jawMesh.position.set(0, -0.055, 0.035);
  jawMesh.castShadow = true;
  jawGroup.add(jawMesh);

  for (let t = -3; t <= 3; t++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.028, 4), boneMat);
    tooth.position.set(t * 0.018, 0.005, 0.098);
    jawGroup.add(tooth);
  }

  // Optional Custom Photo Face Mask (when user uploads their own Karthi Annan photo)
  let customPhotoTex: THREE.Texture | null = null;
  if (isKarthi && customSkinDataUrl) {
    try {
      const loader = new THREE.TextureLoader();
      customPhotoTex = loader.load(customSkinDataUrl);
      customPhotoTex.colorSpace = THREE.SRGBColorSpace;
      customPhotoTex.anisotropy = maxAniso;
      const maskMat = new THREE.MeshStandardMaterial({
        map: customPhotoTex,
        roughness: 0.45,
        metalness: 0.05,
        emissive: new THREE.Color(0x2a1414),
        emissiveIntensity: 0.35,
      });
      const faceMask = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), maskMat);
      faceMask.position.set(0, 0.02, 0.215);
      headGroup.add(faceMask);
    } catch {
      // Fallback safely to procedural face
    }
  }

  // Hair styling (short fierce swept hair for Karthi Annan vs cascading ragged locks for Haunted Ghost)
  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.228, 18, 16, 0, Math.PI * 2, 0, Math.PI * (isKarthi ? 0.52 : 0.62)),
    hairMat
  );
  hairCrown.scale.set(0.95, 1.15, 1.04);
  hairCrown.position.set(0, 0.03, -0.02);
  hairCrown.rotation.x = isKarthi ? -0.18 : -0.25;
  hairCrown.castShadow = true;
  headGroup.add(hairCrown);

  if (!isKarthi) {
    for (let h = 0; h < 16; h++) {
      const angle = (h / 16) * Math.PI * 2;
      const isFrontCenter = Math.cos(angle) > 0.72;
      const len = isFrontCenter ? 0.34 : 0.62 + (h % 3) * 0.14;
      const rad = isFrontCenter ? 0.022 : 0.042;
      const strand = new THREE.Mesh(new THREE.ConeGeometry(rad, len, 5), hairMat);
      const orbitR = isFrontCenter ? 0.19 : 0.21;
      strand.position.set(
        Math.sin(angle) * orbitR,
        0.06 - len * 0.38,
        -Math.cos(angle) * orbitR * 0.92
      );
      strand.rotation.z = Math.sin(angle) * 0.22;
      strand.rotation.x = Math.PI + (isFrontCenter ? 0.04 : -0.14);
      strand.castShadow = false;
      headGroup.add(strand);
    }
  }

  // 9 & 10. Articulated Arms with Blood-Stained Splayed 5-Fingered Lunging Hands!
  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.26, 1.62, 0.04);

    // Short blood-stained blouse sleeve
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.24, 9), uniformMat);
    sleeve.position.y = -0.1;
    sleeve.castShadow = true;
    arm.add(sleeve);

    // Upper bare arm + forearm reaching forward
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.34, 8), handSkinMat);
    upper.position.y = -0.26;
    upper.castShadow = true;
    arm.add(upper);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0, -0.42, 0);
    forearmPivot.rotation.x = -0.55; // bent slightly forward at elbow
    arm.add(forearmPivot);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.028, 0.42, 8), handSkinMat);
    forearm.position.y = -0.2;
    forearm.castShadow = true;
    forearmPivot.add(forearm);

    // Articulated bloody palm & 5 splayed fingers
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.43, 0.02);
    forearmPivot.add(handGroup);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.11, 0.034), handSkinMat);
    palm.position.y = -0.04;
    palm.castShadow = true;
    handGroup.add(palm);

    // 5 individually splayed crooked fingers with darkened/bloody tips
    const fingerSpecs: Array<[number, number, number, number]> = [
      [side * -0.052, -0.02, side * -0.58, 0.085], // Thumb
      [side * -0.032, -0.09, side * -0.22, 0.12],  // Index
      [0, -0.095, 0, 0.13],                         // Middle
      [side * 0.028, -0.09, side * 0.18, 0.12],    // Ring
      [side * 0.05, -0.08, side * 0.38, 0.095],    // Pinky
    ];

    fingerSpecs.forEach(([fx, fy, spreadZ, fLen]) => {
      const fPivot = new THREE.Group();
      fPivot.position.set(fx, fy, 0.01);
      fPivot.rotation.z = spreadZ;
      fPivot.rotation.x = -0.28; // slightly curled claw-like toward target

      const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.0085, fLen * 0.6, 6), handSkinMat);
      seg1.position.y = -fLen * 0.3;
      fPivot.add(seg1);

      const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.0055, fLen * 0.5, 6), bloodyTipMat);
      seg2.position.set(0, -fLen * 0.78, 0.015);
      seg2.rotation.x = -0.36;
      fPivot.add(seg2);

      handGroup.add(fPivot);
    });

    root.add(arm);
    return arm;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // 11. Dark Shadow Grounding Aura
  const auraGeo = new THREE.RingGeometry(0.25, 0.88, 24);
  auraGeo.rotateX(-Math.PI / 2);
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0x030508,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const auraMesh = new THREE.Mesh(auraGeo, auraMat);
  auraMesh.position.y = 0.025;
  root.add(auraMesh);

  // Cold clinical under-glow lighting her pale corpse face & reaching hand when close
  const faceLight = new THREE.PointLight(0xa3c9e8, 0.45, 3.6, 2);
  faceLight.position.set(0, 1.9, 0.72);
  root.add(faceLight);

  let twitchTimer = 0;
  let targetHeadRoll = 0;

  const update = (
    time: number,
    delta: number,
    playerPos: THREE.Vector3,
    state: 'absent' | 'patrol' | 'investigate' | 'chase',
    distToPlayer: number,
    punchProgress = 0
  ) => {
    if (state === 'absent') {
      root.visible = false;
      return;
    }
    root.visible = true;

    // Sharp unnatural horror neck snaps & spasms (steady fierce lock when punching)
    twitchTimer -= delta;
    if (twitchTimer <= 0) {
      twitchTimer = state === 'chase' ? 0.16 + Math.random() * 0.24 : 0.65 + Math.random() * 1.25;
      targetHeadRoll = (Math.random() - 0.5) * (state === 'chase' ? 0.85 : 0.55);
    }

    headGroup.rotation.z = THREE.MathUtils.damp(headGroup.rotation.z, punchProgress > 0 ? 0 : targetHeadRoll, 16, delta);
    headGroup.rotation.x = punchProgress > 0 ? -0.05 : Math.sin(time * (state === 'chase' ? 14 : 3.0)) * 0.07;

    // Jaw opens into a wide dark silent scream when lunging / chasing
    const jawOpen = state === 'chase' ? 0.64 + Math.sin(time * 20) * 0.12 : distToPlayer < 8 ? 0.34 : 0.12;
    jawGroup.rotation.x = THREE.MathUtils.damp(jawGroup.rotation.x, jawOpen, 12, delta);

    // Eyes lock straight onto player camera
    _lookTarget.copy(playerPos);
    leftEye.lookAt(_lookTarget);
    rightEye.lookAt(_lookTarget);

    if (punchProgress > 0) {
      // Grab with left hand + wind back right hand & slam fist straight into the player's face!
      let targetRightX = -1.65;
      let targetRightZ = 0.24;
      let thrustZ = 0.22;
      if (punchProgress < 0.30) {
        const w = punchProgress / 0.30;
        targetRightX = THREE.MathUtils.lerp(-0.35, 0.92, w);
        targetRightZ = THREE.MathUtils.lerp(0.05, -0.18, w);
        thrustZ = THREE.MathUtils.lerp(0.04, -0.06, w);
      } else if (punchProgress < 0.54) {
        const t = (punchProgress - 0.30) / 0.24;
        targetRightX = THREE.MathUtils.lerp(0.92, -1.72, Math.min(1, t));
        targetRightZ = THREE.MathUtils.lerp(-0.18, 0.28, Math.min(1, t));
        thrustZ = THREE.MathUtils.lerp(-0.06, 0.32, Math.min(1, t));
      } else {
        const r = (punchProgress - 0.54) / 0.46;
        targetRightX = THREE.MathUtils.lerp(-1.72, -1.42, r);
        targetRightZ = THREE.MathUtils.lerp(0.28, 0.16, r);
        thrustZ = THREE.MathUtils.lerp(0.32, 0.14, r);
      }
      rightArm.rotation.x = targetRightX;
      rightArm.rotation.z = targetRightZ;
      rightArm.position.z = thrustZ;
      leftArm.rotation.x = -1.36;
      leftArm.rotation.z = -0.18;
      leftArm.position.z = 0.18;
      faceLight.color.setHex(0xff3b2f);
      faceLight.intensity = 4.8;
    } else {
      // Right arm lunges toward player during chase or close-up
      const isLunging = state === 'chase' || distToPlayer < 3.2;
      const rightRaise = isLunging ? -1.18 + Math.sin(time * 8.5) * 0.08 : -0.45 + Math.sin(time * 2.2) * 0.1;
      const leftRaise = state === 'chase' ? -0.78 - Math.sin(time * 7) * 0.18 : -0.22 + Math.cos(time * 2.0) * 0.08;

      rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, rightRaise, 10, delta);
      rightArm.rotation.z = THREE.MathUtils.damp(rightArm.rotation.z, isLunging ? -0.18 : 0.08, 10, delta);
      rightArm.position.z = THREE.MathUtils.damp(rightArm.position.z, 0.04, 10, delta);
      leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, leftRaise, 9, delta);
      leftArm.rotation.z = THREE.MathUtils.damp(leftArm.rotation.z, -0.06, 9, delta);
      leftArm.position.z = THREE.MathUtils.damp(leftArm.position.z, 0.04, 9, delta);
      faceLight.color.setHex(0xa3c9e8);
      faceLight.intensity = state === 'chase' ? 1.15 + Math.sin(time * 22) * 0.35 : 0.45;
    }

    auraMesh.scale.setScalar(1 + Math.sin(time * 4) * 0.08);
  };

  const dispose = () => {
    faceMaps.map.dispose();
    faceMaps.bumpMap.dispose();
    faceMaps.roughnessMap.dispose();
    eyeMap.dispose();
    uniformTex.dispose();
    customPhotoTex?.dispose();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });
  };

  return {
    root,
    headGroup,
    jawGroup,
    leftEye,
    rightEye,
    leftArm,
    rightArm,
    auraMesh,
    faceLight,
    update,
    dispose,
  };
}

/**
 * Secondary distant spectral white-dress phantom standing down the dark corridor
 * (matches the pale background hallway ghost in the reference atmosphere).
 */
export function buildWhiteDressApparition(maxAniso: number): {
  group: THREE.Group;
  update: (time: number, playerPos: THREE.Vector3) => void;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const dressTex = createBloodiedUniformTexture(maxAniso, false);
  const eyeTex = createBloodshotEyeTexture(maxAniso);

  const gownMat = new THREE.MeshStandardMaterial({
    map: dressTex,
    color: 0xcfd6dd,
    roughness: 0.9,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xaab4bd,
    roughness: 0.7,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x050608,
    roughness: 0.96,
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    map: eyeTex,
    color: 0xffffff,
    emissive: new THREE.Color(0xcbeeff),
    emissiveIntensity: 2.6,
  });

  const dress = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.36, 1.38, 16, 1, true), gownMat);
  dress.position.y = 0.69;
  dress.castShadow = true;
  group.add(dress);

  const shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.36, 12), gownMat);
  shoulders.position.y = 1.46;
  group.add(shoulders);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 16), skinMat);
  head.scale.set(0.86, 1.15, 0.92);
  head.position.y = 1.76;
  group.add(head);

  const hair = new THREE.Mesh(
    new THREE.CylinderGeometry(0.155, 0.22, 0.56, 12, 1, true, Math.PI * 0.25, Math.PI * 1.5),
    hairMat
  );
  hair.position.set(0, 1.62, -0.02);
  group.add(hair);

  [-0.045, 0.045].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), eyeMat);
    eye.position.set(ex, 1.78, 0.11);
    group.add(eye);
  });

  [-0.19, 0.19].forEach((ax) => {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.56, 7), gownMat);
    arm.position.set(ax, 1.24, 0);
    group.add(arm);
  });

  const update = (time: number, playerPos: THREE.Vector3) => {
    group.lookAt(playerPos.x, group.position.y, playerPos.z);
    group.position.y = Math.sin(time * 1.5) * 0.035;
    dress.rotation.y = Math.sin(time * 0.9) * 0.06;
  };

  const dispose = () => {
    dressTex.dispose();
    eyeTex.dispose();
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
  };

  return { group, update, dispose };
}

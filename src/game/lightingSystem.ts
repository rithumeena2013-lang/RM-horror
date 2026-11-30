import * as THREE from 'three';
import { EnvironmentTheme } from '../types/game';
import { soundEngine } from './soundEngine';

const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _offset = new THREE.Vector3();
const _crimsonTint = new THREE.Color(0xdc6868);

export interface FlickerFixture {
  light: THREE.PointLight | null;
  tubeMesh: THREE.Mesh;
  tubeMat: THREE.MeshStandardMaterial;
  baseIntensity: number;
  baseColor: THREE.Color;
  phase: number;
  suspenseful: boolean;
  isRestoredPowerGroup?: boolean;
}

export interface SwingingLamp {
  pivot: THREE.Group;
  spot: THREE.SpotLight;
  bulbMat: THREE.MeshStandardMaterial;
  baseAngle: number;
  speed: number;
}

export interface EventPulseLight {
  light: THREE.PointLight;
  ttl: number;
  maxTtl: number;
  maxIntensity: number;
}

export class DynamicLightingSystem {
  private scene: THREE.Scene;
  private isSoftwareGl: boolean;
  private isDayTheme: boolean;

  // Player Flashlight (Shadow Caster #1) + Volumetric Cone + Held 3D Prop
  public flashlight: THREE.SpotLight;
  public flashlightTarget: THREE.Object3D;
  private flashlightBeam: THREE.Mesh;
  private flashlightBeamMat: THREE.ShaderMaterial;
  private heldFlashlight: THREE.Group;
  private lensMat: THREE.MeshStandardMaterial;
  private flashlightBaseIntensity = 4.4;

  // Overhead / Exterior Key Light (Shadow Caster #2)
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;

  // Swinging Suspense Pendant SpotLight (Shadow Caster #3)
  private swingingLamp: SwingingLamp | null = null;

  // Non-shadow corridor fluorescent fixtures & emergency crimson bulkheads
  private fixtures: FlickerFixture[] = [];
  private emergencyLights: THREE.PointLight[] = [];
  private eventPulses: EventPulseLight[] = [];

  // Storm lightning state
  private hasRain = false;
  private lightningTimer = 7;
  private lightningFlash = 0;

  // Held 3D Assembled Handgun + Recoil / Muzzle Flash
  private heldGun: THREE.Group;
  private muzzleFlashLight: THREE.PointLight;
  private gunEquipped = false;
  private gunRecoilTimer = 0;

  // Gameplay event states
  private powerRestored = true;
  private jumpscareFlashTimer = 0;

  constructor(scene: THREE.Scene, theme: EnvironmentTheme, hasRain: boolean, isSoftwareGl: boolean) {
    this.scene = scene;
    this.isSoftwareGl = isSoftwareGl;
    this.hasRain = hasRain;
    this.isDayTheme = theme === 'daylight_school' || theme === 'nurses_office';
    const isNurse = theme === 'nurses_office';
    this.powerRestored = theme !== 'midnight_corridor' && theme !== 'basement_underground' && theme !== 'abandoned_wing';

    // Warm/cool hemisphere ambient base (never flat white AmbientLight alone)
    const skyCol = isNurse ? 0x99cbc2 : this.isDayTheme ? 0xcad6e2 : theme === 'rainy_dusk' ? 0x3a4a5e : 0x1c2c40;
    const gndCol = isNurse ? 0x1b2b28 : this.isDayTheme ? 0x3b352e : 0x070b10;
    const hemiIntensity = isNurse ? 0.84 : this.isDayTheme ? 0.95 : theme === 'rainy_dusk' ? 0.42 : 0.24;
    this.hemiLight = new THREE.HemisphereLight(skyCol, gndCol, hemiIntensity);
    scene.add(this.hemiLight);

    // Horizon-matched atmospheric fog
    const fogColor = isNurse ? 0x0f1b19 : this.isDayTheme ? 0x1c2128 : theme === 'rainy_dusk' ? 0x0d1219 : 0x05080e;
    scene.background = new THREE.Color(fogColor);
    scene.fog = new THREE.FogExp2(fogColor, isNurse ? 0.024 : this.isDayTheme ? 0.022 : 0.052);

    // Shadow Caster #1: Player Flashlight SpotLight
    const isCoarsePointer = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
    const shadowRes = isCoarsePointer ? 512 : 1024;
    this.flashlight = new THREE.SpotLight(0xfff1d6, this.flashlightBaseIntensity, 28, Math.PI / 5.4, 0.48, 1.6);
    this.flashlight.castShadow = !isSoftwareGl;
    this.flashlight.shadow.mapSize.width = shadowRes;
    this.flashlight.shadow.mapSize.height = shadowRes;
    this.flashlight.shadow.camera.near = 0.25;
    this.flashlight.shadow.camera.far = 28;
    this.flashlight.shadow.bias = -0.0005;
    this.flashlight.shadow.normalBias = 0.02;
    this.flashlightTarget = new THREE.Object3D();
    scene.add(this.flashlight);
    scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Soft Volumetric Atmospheric Flashlight Cone
    const coneLen = 9.5;
    const coneGeo = new THREE.ConeGeometry(2.6, coneLen, 24, 1, true);
    coneGeo.translate(0, -coneLen / 2, 0);
    coneGeo.rotateX(Math.PI / 2);
    this.flashlightBeamMat = new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: 0.085 },
        uColor: { value: new THREE.Color(0xfff1d6) },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        uniform vec3 uColor;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          float edgeFade = pow(abs(dot(vNormalView, vViewDir)), 1.7);
          float distFade = smoothstep(0.0, 0.85, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));
          gl_FragColor = vec4(uColor, edgeFade * distFade * uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.flashlightBeam = new THREE.Mesh(coneGeo, this.flashlightBeamMat);
    scene.add(this.flashlightBeam);

    // Realistic 3D Held Tactical Flashlight Prop
    this.heldFlashlight = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x181b1f, roughness: 0.42, metalness: 0.78 });
    const bezelMat = new THREE.MeshStandardMaterial({ color: 0x525a63, roughness: 0.28, metalness: 0.9 });
    this.lensMat = new THREE.MeshStandardMaterial({
      color: 0xfff5dc,
      emissive: new THREE.Color(0xffdfa6),
      emissiveIntensity: 2.2,
      roughness: 0.1,
    });
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.18, 12), bodyMat);
    handle.rotation.x = Math.PI / 2;
    this.heldFlashlight.add(handle);

    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.06, 12), bezelMat);
    head.rotation.x = Math.PI / 2;
    head.position.z = -0.11;
    this.heldFlashlight.add(head);

    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.027, 12), this.lensMat);
    lens.rotation.y = Math.PI;
    lens.position.z = -0.141;
    this.heldFlashlight.add(lens);
    scene.add(this.heldFlashlight);

    // 3D Assembled Spirit Handgun Prop (appears in right hand once all 3 pieces are fixed)
    this.heldGun = new THREE.Group();
    const gunMetal = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.32, metalness: 0.88 });
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.78, metalness: 0.25 });
    const spiritCoreMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.048, 0.23), gunMetal);
    slide.position.set(0, 0.025, -0.04);
    this.heldGun.add(slide);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.028, -0.16);
    this.heldGun.add(barrel);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.052), gripMat);
    grip.position.set(0, -0.038, 0.042);
    grip.rotation.x = -0.24;
    this.heldGun.add(grip);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.014, 0.14), spiritCoreMat);
    core.position.set(0, 0.026, -0.04);
    this.heldGun.add(core);
    this.heldGun.visible = false;
    scene.add(this.heldGun);

    this.muzzleFlashLight = new THREE.PointLight(0xffd27d, 0, 12, 2);
    scene.add(this.muzzleFlashLight);

    // Shadow Caster #2: Window Sun / Moonlight DirectionalLight
    const dirCol = this.isDayTheme ? 0xffe4b8 : 0x6f8fb8;
    const dirIntensity = this.isDayTheme ? 1.55 : theme === 'rainy_dusk' ? 0.65 : 0.28;
    this.keyLight = new THREE.DirectionalLight(dirCol, dirIntensity);
    this.keyLight.position.set(14, 22, -10);
    this.keyLight.castShadow = !isSoftwareGl;
    this.keyLight.shadow.mapSize.width = shadowRes;
    this.keyLight.shadow.mapSize.height = shadowRes;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 55;
    const d = 22;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    scene.add(this.keyLight);
  }

  public addSwingingSuspenseLamp(x: number, y: number, z: number) {
    if (this.swingingLamp) return;
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);

    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.75, 6),
      new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.8 })
    );
    cord.position.y = -0.375;
    pivot.add(cord);

    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.18, 12, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x20262c, roughness: 0.45, metalness: 0.75, side: THREE.DoubleSide })
    );
    shade.position.y = -0.78;
    shade.castShadow = true;
    pivot.add(shade);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffedd5,
      emissive: new THREE.Color(0xffb86b),
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), bulbMat);
    bulb.position.y = -0.82;
    pivot.add(bulb);

    // Shadow Caster #3: Swinging Spotlight throwing dynamic moving shadows from lockers & ghost
    const spot = new THREE.SpotLight(0xffcf8b, this.isDayTheme ? 1.2 : 2.6, 15, Math.PI / 3.4, 0.55, 1.8);
    spot.position.y = -0.84;
    spot.castShadow = !this.isSoftwareGl;
    spot.shadow.mapSize.width = 512;
    spot.shadow.mapSize.height = 512;
    spot.shadow.camera.near = 0.3;
    spot.shadow.camera.far = 15;
    spot.shadow.bias = -0.0006;
    spot.shadow.normalBias = 0.02;

    const spotTarget = new THREE.Object3D();
    spotTarget.position.set(0, -3.5, 0);
    pivot.add(spot);
    pivot.add(spotTarget);
    spot.target = spotTarget;

    this.scene.add(pivot);
    this.swingingLamp = {
      pivot,
      spot,
      bulbMat,
      baseAngle: 0.16,
      speed: 1.55,
    };
  }

  public addFluorescentFixture(
    x: number,
    y: number,
    z: number,
    suspenseful: boolean,
    isRestoredGroup = false,
    withPointLight = true
  ) {
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.07, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x24282c, roughness: 0.5, metalness: 0.6 })
    );
    housing.position.set(x, y, z);
    this.scene.add(housing);

    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: new THREE.Color(suspenseful ? 0x7ec8ff : 0xbce3ff),
      emissiveIntensity: this.isDayTheme ? 1.15 : 1.75,
      roughness: 0.15,
    });
    const tubeMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.32, 8), tubeMat);
    tubeMesh.rotation.z = Math.PI / 2;
    tubeMesh.position.set(x, y - 0.045, z);
    this.scene.add(tubeMesh);

    const baseIntensity = this.isDayTheme ? 1.25 : suspenseful ? 0.85 : 1.15;
    const baseColor = new THREE.Color(suspenseful ? 0x8ccbff : 0xc7e6ff);
    let light: THREE.PointLight | null = null;
    if (withPointLight) {
      light = new THREE.PointLight(baseColor, baseIntensity, 13.0, 1.65);
      light.position.set(x, y - 0.18, z);
      this.scene.add(light);
    }

    this.fixtures.push({
      light,
      tubeMesh,
      tubeMat,
      baseIntensity,
      baseColor,
      phase: Math.random() * 100,
      suspenseful,
      isRestoredPowerGroup: isRestoredGroup,
    });
  }

  public addEmergencyBulkhead(x: number, y: number, z: number, withPointLight = true) {
    const cage = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.24, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0x450a0a, emissiveIntensity: 0.8, roughness: 0.4 })
    );
    cage.position.set(x, y, z);
    this.scene.add(cage);

    if (withPointLight) {
      const light = new THREE.PointLight(0xdc2626, 0.1, 9, 2);
      light.position.set(x, y - 0.15, z);
      this.scene.add(light);
      this.emergencyLights.push(light);
    }
  }

  public triggerEventPulse(pos: THREE.Vector3, colorHex: number, maxIntensity = 3.2, ttl = 1.4) {
    const light = new THREE.PointLight(colorHex, maxIntensity, 10, 1.8);
    light.position.copy(pos).add(_offset.set(0, 0.6, 0));
    this.scene.add(light);
    this.eventPulses.push({ light, ttl, maxTtl: ttl, maxIntensity });
  }

  public triggerPowerRestore() {
    this.powerRestored = true;
    this.fixtures.forEach((f, idx) => {
      if (f.isRestoredPowerGroup) {
        f.baseIntensity = 1.35;
      }
      if (f.light) {
        this.triggerEventPulse(f.light.position, 0xffe4b5, 2.2, 0.8 + idx * 0.15);
      }
    });
  }

  public triggerJumpscareFlash() {
    this.jumpscareFlashTimer = 0.95;
  }

  public setGunEquipped(equipped: boolean) {
    this.gunEquipped = equipped;
    this.heldGun.visible = equipped;
  }

  public triggerGunshotFlash() {
    this.gunRecoilTimer = 0.18;
    this.muzzleFlashLight.intensity = 6.5;
  }

  public update(
    time: number,
    delta: number,
    camera: THREE.PerspectiveCamera,
    flashlightOn: boolean,
    battery: number,
    monsterState: 'absent' | 'patrol' | 'investigate' | 'chase' | 'dead',
    monsterDist: number,
    isHiding: boolean
  ) {
    // 1. Update Flashlight Position & Target with subtle hand sway + battery/proximity flicker (zero GC!)
    const swayX = Math.sin(time * 2.1) * 0.015;
    const swayY = Math.cos(time * 3.4) * 0.012;
    const camPos = camera.position;
    _fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
    _right.set(1, 0, 0).applyQuaternion(camera.quaternion);

    this.flashlight.position
      .copy(camPos)
      .addScaledVector(_right, 0.16 + swayX)
      .add(_offset.set(0, -0.14 + swayY, 0));
    this.flashlightTarget.position.copy(camPos).addScaledVector(_fwd, 8).addScaledVector(_right, swayX * 4);

    let flashMult = flashlightOn && battery > 0 ? 1 : 0;
    if (flashMult > 0) {
      if (battery < 20) {
        const sputter = Math.sin(time * 37) * Math.sin(time * 13);
        flashMult = sputter > -0.35 ? 0.65 : 0.08;
      }
      if (monsterState !== 'absent' && monsterState !== 'dead' && monsterDist < 9.5) {
        const proximityFactor = 1 - monsterDist / 9.5;
        if (Math.sin(time * 43) * Math.cos(time * 19) > 0.72 - proximityFactor * 0.35) {
          flashMult *= 0.15;
          soundEngine.playFlickerBuzz();
        }
      }
    }
    if (isHiding) flashMult *= 0.25;
    this.flashlight.intensity = this.flashlightBaseIntensity * flashMult;
    this.flashlightBeam.position.copy(this.flashlight.position);
    this.flashlightBeam.lookAt(this.flashlightTarget.position);
    this.flashlightBeamMat.uniforms.uOpacity.value = (this.isDayTheme ? 0.02 : 0.075) * flashMult;
    this.flashlightBeam.visible = flashMult > 0.02;

    // Position 3D Held Flashlight (shifts to left hand once assembled Handgun sits in right hand)
    const flashSide = this.gunEquipped ? -0.2 : 0.2;
    this.heldFlashlight.visible = !isHiding;
    this.heldFlashlight.position
      .copy(camPos)
      .addScaledVector(_fwd, 0.34)
      .addScaledVector(_right, flashSide + swayX * 0.8)
      .add(_offset.set(0, -0.17 + swayY * 0.8, 0));
    this.heldFlashlight.lookAt(this.flashlightTarget.position);
    this.lensMat.emissiveIntensity = flashMult > 0.05 ? 2.2 * flashMult : 0.05;

    // Position 3D Assembled Spirit Handgun in right hand with crisp firing recoil & muzzle light
    this.heldGun.visible = this.gunEquipped && !isHiding;
    if (this.gunRecoilTimer > 0) {
      this.gunRecoilTimer = Math.max(0, this.gunRecoilTimer - delta);
    }
    const recoil = this.gunRecoilTimer / 0.18;
    this.heldGun.position
      .copy(camPos)
      .addScaledVector(_fwd, 0.36 - recoil * 0.065)
      .addScaledVector(_right, 0.14 + swayX * 0.6)
      .add(_offset.set(0, -0.13 + swayY * 0.6 + recoil * 0.025, 0));
    this.heldGun.lookAt(camPos.x + _fwd.x * 14, camPos.y + _fwd.y * 14 + recoil * 1.4, camPos.z + _fwd.z * 14);
    this.muzzleFlashLight.position.copy(camPos).addScaledVector(_fwd, 0.56).addScaledVector(_right, 0.14);
    this.muzzleFlashLight.intensity = recoil > 0.45 ? 6.5 * recoil : 0;

    // 2. Swinging Suspense Lamp (casts moving dynamic shadows across lockers & hallways)
    if (this.swingingLamp) {
      const swing = Math.sin(time * this.swingingLamp.speed) * (monsterState === 'chase' ? 0.34 : this.swingingLamp.baseAngle);
      this.swingingLamp.pivot.rotation.z = swing;
      const lampFlicker = monsterState === 'chase' ? (Math.sin(time * 29) > -0.2 ? 1.2 : 0.15) : 1;
      this.swingingLamp.spot.intensity = (this.isDayTheme ? 1.2 : 2.6) * lampFlicker;
      this.swingingLamp.bulbMat.emissiveIntensity = 1.8 * lampFlicker;
    }

    // 3. Corridor Fluorescent Flickering (reacts strongly to Ghost distance!)
    for (const fix of this.fixtures) {
      const distToMonster = monsterState !== 'absent' && monsterState !== 'dead' ? Math.max(1, monsterDist) : 99;
      const ghostSurge = monsterState !== 'absent' && monsterState !== 'dead' && distToMonster < 12 ? 1 - distToMonster / 12 : 0;

      let mult = this.powerRestored || !fix.isRestoredPowerGroup ? 1 : 0.08;
      if (fix.suspenseful || ghostSurge > 0.1) {
        const n = Math.sin(time * 17 + fix.phase) * Math.sin(time * 41 + fix.phase * 1.7);
        const threshold = 0.78 - ghostSurge * 0.55;
        if (n > threshold) {
          mult *= 0.08;
        } else if (n > threshold - 0.15) {
          mult *= 0.45;
        }
      }
      fix.tubeMat.emissiveIntensity = (this.isDayTheme ? 1.1 : 1.65) * mult;
      if (fix.light) {
        fix.light.intensity = fix.baseIntensity * mult;
        if (monsterState === 'chase') {
          fix.light.color.lerp(_crimsonTint, 0.15);
        } else {
          fix.light.color.lerp(fix.baseColor, 0.1);
        }
      }
    }

    // 4. Emergency Crimson Chase Bulkheads
    const chasePulse =
      monsterState === 'chase'
        ? 1.4 + Math.sin(time * 11) * 1.1
        : monsterState === 'investigate'
        ? 0.45 + Math.sin(time * 4) * 0.25
        : 0.08;
    for (const em of this.emergencyLights) {
      em.intensity = chasePulse;
    }

    // 5. Storm Lightning Flashes (in rainy/rooftop/dusk levels)
    if (this.hasRain) {
      this.lightningTimer -= delta;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 7 + Math.random() * 10;
        this.lightningFlash = 1.0;
        soundEngine.playThunder();
      }
      if (this.lightningFlash > 0) {
        this.lightningFlash = Math.max(0, this.lightningFlash - delta * 3.8);
        this.keyLight.color.setHex(0xcbe2ff);
        this.keyLight.intensity = 0.5 + this.lightningFlash * 3.6;
      } else {
        this.keyLight.color.setHex(this.isDayTheme ? 0xffe4b8 : 0x6f8fb8);
        this.keyLight.intensity = this.isDayTheme ? 1.55 : 0.52;
      }
    }

    // 6. Jumpscare Crimson-White Strobe
    if (this.jumpscareFlashTimer > 0) {
      this.jumpscareFlashTimer -= delta;
      const strobe = Math.sin(time * 55) > 0 ? 5.5 : 0.4;
      this.flashlight.color.setHex(0xff3b3b);
      this.flashlight.intensity = strobe;
    } else {
      this.flashlight.color.setHex(0xfff1d6);
    }

    // 7. Gameplay Event Pulses (clue pickup, puzzle solve)
    for (let i = this.eventPulses.length - 1; i >= 0; i--) {
      const p = this.eventPulses[i];
      p.ttl -= delta;
      if (p.ttl <= 0) {
        this.scene.remove(p.light);
        p.light.dispose();
        this.eventPulses.splice(i, 1);
      } else {
        p.light.intensity = p.maxIntensity * (p.ttl / p.maxTtl);
      }
    }
  }

  public dispose() {
    this.flashlightBeam.geometry.dispose();
    this.flashlightBeamMat.dispose();
    this.scene.remove(this.flashlightBeam);
    this.heldFlashlight.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const m = o as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
    this.scene.remove(this.heldFlashlight);
    this.heldGun.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const m = o as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
    this.scene.remove(this.heldGun);
    this.scene.remove(this.muzzleFlashLight);
    this.muzzleFlashLight.dispose();
    for (const p of this.eventPulses) {
      this.scene.remove(p.light);
      p.light.dispose();
    }
    this.eventPulses = [];
  }
}

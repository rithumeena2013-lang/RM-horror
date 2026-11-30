import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { LevelDef, HudSnapshot, CameraViewMode, InventoryItem, StalkerSkinMode } from '../types/game';
import { buildUncannyGhost, GhostRig } from './ghostBuilder';
import { DynamicLightingSystem } from './lightingSystem';
import { AABB, buildSchoolLevel, BuiltSchoolLevel, WallAsset } from './schoolBuilder';
import { playJumpscare, soundEngine } from './soundEngine';
import { createHighResBloodDecalTexture } from './textures';

const HorrorCameraShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uDanger: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uDanger;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 dir = vUv - 0.5;
      float dist = length(dir);
      float ca = (0.0012 + uDanger * 0.0065) * dist;

      float r = texture2D(tDiffuse, vUv - dir * ca).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv + dir * ca).b;
      vec3 col = vec3(r, g, b);

      // Subtle 35mm film grain
      float grain = (rand(vUv + fract(uTime)) - 0.5) * (0.032 + uDanger * 0.045);
      col += grain;

      // Natural optical lens vignette
      float vig = smoothstep(0.88, 0.28, dist);
      col *= mix(1.0, vig, 0.52 + uDanger * 0.25);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export interface GameEngineCallbacks {
  onMissionComplete: (missionIndex: number) => void;
  onItemFound?: (item: InventoryItem, truthBoost: number) => void;
  onRequestPuzzle: (missionIndex: number) => void;
  onRequestDialogue: (missionIndex: number) => void;
  onLifeLost: (remainingLives: number) => void;
  onLivesChanged?: (lives: number) => void;
  onLevelComplete: () => void;
  onHudUpdate: (hud: HudSnapshot) => void;
  onWebglError?: (msg: string) => void;
  onTouchDetected?: () => void;
  onGamepadChange?: (connected: boolean, name?: string) => void;
  onPauseToggle?: () => void;
  onInventoryToggle?: () => void;
}

const _moveDir = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _toPlayer = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class HauntedSchoolEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private qualityMode: 'high' | 'maxfps' | 'balanced' = 'high';
  private cameraView: CameraViewMode = 'fpv';
  private slowFrameStreak = 0;
  private composer: EffectComposer | null = null;
  private horrorPass: ShaderPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private maxAniso: number;
  private timer = new THREE.Timer();
  private frameId = 0;
  private disposed = false;
  private callbacks: GameEngineCallbacks;

  private levelData: LevelDef | null = null;
  private builtLevel: BuiltSchoolLevel | null = null;
  private lighting: DynamicLightingSystem | null = null;
  private ghost: GhostRig | null = null;
  private bloodDecalGroup: THREE.Group | null = null;
  private bloodDecalDisposables: Array<{ dispose: () => void }> = [];
  private playerAvatar: THREE.Group | null = null;
  private playerWalkPhase = 0;

  // Game mode
  private mode: 'attract' | 'playing' | 'paused' = 'attract';
  private paused = false;

  // Player state
  private playerPos = new THREE.Vector3(-15.5, 1.68, 0);
  private yaw = -Math.PI / 2;
  private pitch = 0;
  private targetYaw = -Math.PI / 2;
  private targetPitch = 0;
  private smoothMoveX = 0;
  private smoothMoveZ = 0;
  private stamina = 100;
  private battery = 100;
  private flashlightOn = true;
  private isCrouching = false;
  private isRunning = false;
  private isHiding = false;
  private hidingLockerIdx = -1;
  private graceTimer = 0;
  private jumpscareTimer = 0;
  private punchImpactFired = false;
  private stalkerSkin: StalkerSkinMode = 'karthi_annan';
  private customSkinDataUrl: string | null = null;
  private attackRecap: { attacker: string; message: string; livesRemaining: number } | null = null;
  private attackRecapTimer = 0;

  // Mission, gun assembly & lives state
  private currentMissionIndex = 0;
  private lives = 5;
  private itemsFound = 0;
  private itemsTotal = 0;
  private gunPiecesFound = 0;
  private gunPiecesTotal = 0;
  private gunAssembled = false;
  private shootCooldown = 0;
  private statusBanner: string | null = null;
  private statusBannerTimer = 0;

  // Monster AI state
  private monsterPos = new THREE.Vector3(13, 0, 0);
  private monsterState: 'absent' | 'patrol' | 'investigate' | 'chase' | 'dead' = 'absent';
  private ghostRespawnTimer = 0;
  private ghostDeathAnimTimer = 0;
  private waypointIdx = 0;
  private investigateTarget = new THREE.Vector3();
  private investigateTimer = 0;
  private monsterStuckTimer = 0;

  // Input state (Desktop + Mobile Touch)
  private keys: Record<string, boolean> = {};
  private joyX = 0;
  private joyY = 0;
  private touchRun = false;
  private pointerLocked = false;
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private lastTouchTime = 0;
  private lastHudPush = 0;
  private lastProximityJumpscareAt = 0;
  private prevGamepadButtons: Record<number, boolean> = {};

  constructor(container: HTMLElement, callbacks: GameEngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    const isCoarsePointer = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
    const maxDpr = isCoarsePointer ? 1.25 : 1.5;
    if (isCoarsePointer) {
      this.qualityMode = 'maxfps';
    }

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !isCoarsePointer,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, maxDpr));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && !isCoarsePointer;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    container.appendChild(canvas);

    this.scene = new THREE.Scene();
    // Skip heavy PMREM cube-map prefilter on phones & software WebGL to prevent startup freezes/crashes
    if (!this.isSoftwareGl && !isCoarsePointer) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    }

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(72, w / h, 0.1, 80);

    if (!this.isSoftwareGl && !isCoarsePointer) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.36, 0.45, 0.82);
      this.composer.addPass(this.bloomPass);
      this.horrorPass = new ShaderPass(HorrorCameraShader);
      this.composer.addPass(this.horrorPass);
      this.composer.addPass(new OutputPass());
    }

    if (typeof document !== 'undefined') {
      this.timer.connect(document);
    }
    this.bindEvents(canvas);
    this.startLoop();
  }

  private bindEvents(canvas: HTMLCanvasElement) {
    const onResize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.composer?.setSize(w, h);
      this.bloomPass?.resolution.set(w / 2, h / 2);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      this.keys[e.code] = true;
      soundEngine.unlockAudio();
      if (this.mode !== 'playing' || this.paused) return;
      if (e.code === 'KeyF') this.toggleFlashlight();
      if (e.code === 'KeyC') this.toggleCrouch();
      if (e.code === 'KeyE') this.interact();
      if (e.code === 'KeyV') this.cycleCameraView();
      if (e.code === 'Space' || e.code === 'KeyG') {
        if (e.code === 'Space') e.preventDefault();
        this.shoot();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys[e.code] = false;
    };

    const onPointerLockChange = () => {
      this.pointerLocked = document.pointerLockElement === canvas;
    };

    const onMouseDown = (e: MouseEvent) => {
      soundEngine.unlockAudio();
      if (performance.now() - this.lastTouchTime < 900) return;
      if (this.mode !== 'playing' || this.paused) return;
      if (e.button === 2) {
        this.shoot();
        return;
      }
      if (this.pointerLocked && e.button === 0) {
        this.shoot();
        return;
      }
      if (!this.pointerLocked && canvas.requestPointerLock) {
        try {
          canvas.requestPointerLock();
        } catch {
          // fallback drag look
        }
      }
      this.draggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    };

    const onMouseUp = () => {
      this.draggingLook = false;
    };

    const onContextMenu = (e: MouseEvent) => {
      if (this.mode === 'playing') e.preventDefault();
    };

    const onMouseMove = (e: MouseEvent) => {
      if (performance.now() - this.lastTouchTime < 900) return;
      if (this.mode !== 'playing' || this.paused) return;
      if (this.pointerLocked) {
        this.applyLookDelta(e.movementX, e.movementY);
      } else if (this.draggingLook) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.applyLookDelta(dx, dy);
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      this.callbacks.onWebglError?.('WebGL context was lost. Attempting recovery...');
    };

    const onContextRestored = () => {
      this.callbacks.onWebglError?.('');
      onResize();
    };

    const onVisibilityChange = () => {
      this.timer.reset();
      if (document.visibilityState === 'visible') {
        onResize();
      }
    };

    const onTouchStart = () => {
      this.lastTouchTime = performance.now();
      soundEngine.unlockAudio();
      this.callbacks.onTouchDetected?.();
    };

    const onGamepadConnected = (e: GamepadEvent) => {
      this.callbacks.onGamepadChange?.(true, e.gamepad.id);
      this.setBanner(`Controller Connected: ${e.gamepad.id.split('(')[0].trim()}`, 2.6);
    };

    const onGamepadDisconnected = () => {
      const pads = navigator.getGamepads?.();
      const stillAny = Boolean(pads && Array.from(pads).some((p) => p && p.connected));
      this.callbacks.onGamepadChange?.(stillAny);
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('gamepadconnected', onGamepadConnected);
    window.addEventListener('gamepaddisconnected', onGamepadDisconnected);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    this.cleanupListeners = () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('gamepadconnected', onGamepadConnected);
      window.removeEventListener('gamepaddisconnected', onGamepadDisconnected);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
    };
  }

  private cleanupListeners: () => void = () => {};

  public loadLevel(level: LevelDef, startMissionIndex = 0, lives = 5, attractMode = false) {
    // Clean previous level assets
    this.disposeBloodWallDecals();
    this.disposePlayerAvatar();
    this.builtLevel?.dispose();
    this.lighting?.dispose();
    if (this.ghost) {
      this.scene.remove(this.ghost.root);
      this.ghost.dispose();
    }
    this.scene.clear();

    this.levelData = level;
    this.mode = attractMode ? 'attract' : 'playing';
    this.paused = false;
    this.currentMissionIndex = startMissionIndex;
    this.lives = lives;
    this.stamina = 100;
    this.battery = 100;
    this.flashlightOn = level.theme !== 'daylight_school';
    this.isCrouching = false;
    this.isHiding = false;
    this.hidingLockerIdx = -1;
    this.graceTimer = 2.4;
    this.jumpscareTimer = 0;
    this.punchImpactFired = false;
    this.attackRecap = null;
    this.attackRecapTimer = 0;
    this.monsterStuckTimer = 0;
    this.lastProximityJumpscareAt = 0;
    this.ghostRespawnTimer = 0;
    this.ghostDeathAnimTimer = 0;
    this.shootCooldown = 0;

    this.lighting = new DynamicLightingSystem(this.scene, level.theme, Boolean(level.hasRain), this.isSoftwareGl);
    this.builtLevel = buildSchoolLevel(level, this.scene, this.lighting, this.maxAniso);
    this.itemsFound = 0;
    this.itemsTotal = this.builtLevel.findableItems.filter((f) => !f.gunPiece).length;
    this.gunPiecesFound = 0;
    this.gunPiecesTotal = this.builtLevel.findableItems.filter((f) => f.gunPiece).length;
    this.gunAssembled = false;
    this.lighting.setGunEquipped(false);
    this.placeProceduralBloodWallDecals(level, this.builtLevel);
    this.createPlayerAvatar();

    // Spawn position (checkpoint if resuming mid-level)
    const spawn = startMissionIndex >= 1 ? this.builtLevel.checkpointSpawn : this.builtLevel.playerSpawn;
    this.playerPos.copy(spawn);
    this.yaw = -Math.PI / 2;
    this.pitch = 0;
    this.targetYaw = -Math.PI / 2;
    this.targetPitch = 0;
    this.smoothMoveX = 0;
    this.smoothMoveZ = 0;

    // Mark prior missions completed
    this.builtLevel.missionTargets.forEach((t, idx) => {
      t.completed = idx < startMissionIndex;
      t.mesh.visible = !t.completed;
    });

    // Build stalker skin (Luffy or Classic Haunted Ghost) & spawn anywhere safe (>=8m away) in school
    this.ghost = buildUncannyGhost(level.ghostVariant, this.maxAniso, this.stalkerSkin, this.customSkinDataUrl);
    this.scene.add(this.ghost.root);
    this.monsterState = level.hasMonster || attractMode ? 'patrol' : 'absent';
    this.ghost.root.visible = this.monsterState !== 'absent';

    const candidateIndices = this.builtLevel.patrolWaypoints
      .map((wp, idx) => ({ wp, idx, d: Math.hypot(wp.x - this.playerPos.x, wp.z - this.playerPos.z) }))
      .filter((c) => c.d >= 8.0);
    if (!attractMode && level.hasMonster && candidateIndices.length > 0) {
      const pick = candidateIndices[Math.floor(Math.random() * candidateIndices.length)];
      this.monsterPos.copy(pick.wp);
      this.waypointIdx = (pick.idx + 1) % this.builtLevel.patrolWaypoints.length;
    } else {
      this.monsterPos.copy(this.builtLevel.monsterSpawn);
      this.waypointIdx = 0;
    }
    this.ghost.root.position.copy(this.monsterPos);

    const isCoarsePointer = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
    if (!this.isSoftwareGl && !isCoarsePointer) {
      this.renderer.compile(this.scene, this.camera);
    }

    if (!attractMode) {
      soundEngine.startAmbience(level.hasMonster || (level.theme !== 'daylight_school' && level.theme !== 'nurses_office'));
      this.setBanner(
        level.theme === 'nurses_office'
          ? `Hidden Nurse's Office · Find Medical Supplies for 5/5 Hearts`
          : `Level ${level.id}: ${level.title} · ${this.lives}/5 Hearts`
      );
    }
  }

  public setStalkerSkin(skin: StalkerSkinMode, customSkinDataUrl: string | null) {
    this.stalkerSkin = skin;
    this.customSkinDataUrl = customSkinDataUrl;
    if (this.levelData && this.ghost) {
      const prevPos = this.ghost.root.position.clone();
      const prevRot = this.ghost.root.rotation.clone();
      const wasVisible = this.ghost.root.visible;
      this.scene.remove(this.ghost.root);
      this.ghost.dispose();
      this.ghost = buildUncannyGhost(this.levelData.ghostVariant, this.maxAniso, skin, customSkinDataUrl);
      this.ghost.root.position.copy(prevPos);
      this.ghost.root.rotation.copy(prevRot);
      this.ghost.root.visible = wasVisible;
      this.scene.add(this.ghost.root);
    }
  }

  public setPaused(p: boolean) {
    this.paused = p;
    if (p) {
      this.stopVibrate();
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
  }

  private vibrate(pattern: number | number[]) {
    if (this.mode !== 'playing' || this.paused) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
      // Also trigger physical dual-rumble on connected USB/Bluetooth gamepads if supported
      const pads = navigator.getGamepads?.();
      const gp = pads ? Array.from(pads).find((p) => p && p.connected) : null;
      const actuator = (gp as (Gamepad & { vibrationActuator?: { playEffect?: (type: string, params: Record<string, number>) => Promise<string> } }) | null)?.vibrationActuator;
      if (actuator?.playEffect) {
        const isHeavy = Array.isArray(pattern) && pattern[0] >= 100;
        actuator
          .playEffect('dual-rumble', {
            startDelay: 0,
            duration: isHeavy ? 280 : 65,
            weakMagnitude: isHeavy ? 0.85 : 0.35,
            strongMagnitude: isHeavy ? 1.0 : 0.45,
          })
          .catch(() => {});
      }
    } catch {
      // Vibration API not supported or blocked in current context
    }
  }

  private stopVibrate() {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(0);
      }
    } catch {
      // Ignore unsupported vibration cleanup
    }
  }

  public applyLookDelta(dx: number, dy: number) {
    if (this.mode !== 'playing' || this.paused) return;
    const sens = 0.0028;
    this.targetYaw -= dx * sens;
    this.targetPitch = THREE.MathUtils.clamp(this.targetPitch - dy * sens, -1.25, 1.25);
  }

  public setJoystick(x: number, y: number) {
    this.joyX = THREE.MathUtils.clamp(x, -1, 1);
    this.joyY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setTouchRun(run: boolean) {
    this.touchRun = run;
  }

  public setQualityMode(mode: 'high' | 'maxfps' | 'balanced') {
    this.qualityMode = mode;
    this.slowFrameStreak = 0;
    if (this.isSoftwareGl) return;
    const isCoarse = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
    const maxDpr = mode === 'high' ? (isCoarse ? 1.35 : 1.5) : mode === 'maxfps' ? 1.25 : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxDpr));
    this.renderer.shadowMap.enabled = mode === 'high';
  }

  public setCameraView(view: CameraViewMode) {
    this.cameraView = view;
    const label = view === 'fpv' ? 'First-Person View' : view === 'tpv' ? 'Third-Person View' : 'Wide Horror View';
    this.setBanner(`Camera: ${label}`, 1.8);
    this.pushHud(99, 0);
  }

  public cycleCameraView(): CameraViewMode {
    const order: CameraViewMode[] = ['fpv', 'tpv', 'wide'];
    const next = order[(order.indexOf(this.cameraView) + 1) % order.length];
    this.setCameraView(next);
    return next;
  }

  public toggleFlashlight() {
    this.flashlightOn = !this.flashlightOn;
    soundEngine.playFlashlightClick();
  }

  public toggleCrouch() {
    if (this.isHiding) return;
    this.isCrouching = !this.isCrouching;
  }

  public setBanner(msg: string, duration = 3.2) {
    this.statusBanner = msg;
    this.statusBannerTimer = duration;
  }

  public completeMissionFromModal(missionIndex: number) {
    if (!this.builtLevel) return;
    const node = this.builtLevel.missionTargets[missionIndex];
    if (node && !node.completed) {
      node.completed = true;
      node.mesh.visible = false;
      const isNurseHealMission = this.levelData?.theme === 'nurses_office' && missionIndex === 1;
      this.lighting?.triggerEventPulse(node.position, isNurseHealMission ? 0x10b981 : 0xfbbf24, 3.6, 1.4);
      if (node.mission.puzzleType === 'breaker') {
        this.lighting?.triggerPowerRestore();
      }
      if (isNurseHealMission) {
        this.lives = 5;
        this.callbacks.onLivesChanged?.(5);
      }
      soundEngine.playPickup();
      this.currentMissionIndex = missionIndex + 1;
      this.callbacks.onMissionComplete(missionIndex);
      if (this.currentMissionIndex >= 3) {
        this.callbacks.onLevelComplete();
      } else {
        this.setBanner(
          isNurseHealMission
            ? 'Medical Supply Kit Used — All 5/5 Hearts Restored!'
            : `Checkpoint Saved — Mission ${this.currentMissionIndex + 1} Ready`
        );
      }
    }
  }

  public interact() {
    if (!this.builtLevel || this.mode !== 'playing' || this.paused || this.jumpscareTimer > 0) return;

    // 1. Exit Locker if hiding
    if (this.isHiding && this.hidingLockerIdx >= 0) {
      const locker = this.builtLevel.lockers[this.hidingLockerIdx];
      this.isHiding = false;
      this.hidingLockerIdx = -1;
      this.playerPos.copy(locker.exitPosition);
      soundEngine.playDoorCreak();
      this.vibrate(30);
      this.setBanner('Exited hiding locker', 1.6);
      return;
    }

    // 2. Check active Mission Target
    const activeTarget = this.builtLevel.missionTargets[this.currentMissionIndex];
    if (activeTarget && !activeTarget.completed) {
      const dist = Math.hypot(this.playerPos.x - activeTarget.position.x, this.playerPos.z - activeTarget.position.z);
      if (dist < 2.65) {
        const m = activeTarget.mission;
        if (m.type === 'solve_puzzle') {
          this.setPaused(true);
          this.callbacks.onRequestPuzzle(this.currentMissionIndex);
          return;
        }
        if (m.dialogue) {
          this.setPaused(true);
          this.callbacks.onRequestDialogue(this.currentMissionIndex);
          return;
        }
        this.completeMissionFromModal(this.currentMissionIndex);
        return;
      }
    }

    // 2.5 Check nearby Findable Survival / Lore / Hidden Gun Piece Item
    for (const fi of this.builtLevel.findableItems) {
      if (fi.collected) continue;
      const dist = Math.hypot(this.playerPos.x - fi.position.x, this.playerPos.z - fi.position.z);
      if (dist < 2.45) {
        fi.collected = true;
        fi.mesh.visible = false;
        if (fi.gunPiece) {
          this.gunPiecesFound++;
          this.vibrate([30, 20, 40]);
          if (this.gunPiecesTotal > 0 && this.gunPiecesFound >= this.gunPiecesTotal) {
            this.gunAssembled = true;
            this.lighting?.setGunEquipped(true);
            this.lighting?.triggerEventPulse(fi.position, 0x38bdf8, 4.4, 1.5);
            soundEngine.playGunAssemble();
            this.setBanner('All 3 Gun Pieces Collected & Fixed! ∞ Infinity Bullets Ready!', 3.6);
          } else {
            this.lighting?.triggerEventPulse(fi.position, 0x38bdf8, 2.8, 0.9);
            soundEngine.playPickup();
            this.setBanner(
              `Gun Piece Collected (${this.gunPiecesFound}/${this.gunPiecesTotal}) — Find more to fix gun!`,
              2.8
            );
          }
          this.pushHud(99, 0);
          return;
        }
        this.itemsFound++;
        if (fi.batteryBoost) this.battery = Math.min(100, this.battery + fi.batteryBoost);
        if (fi.staminaBoost) this.stamina = Math.min(100, this.stamina + fi.staminaBoost);
        if (fi.fullHeal) {
          this.lives = 5;
          this.callbacks.onLivesChanged?.(5);
          this.lighting?.triggerEventPulse(fi.position, 0x10b981, 4.2, 1.5);
        } else if (fi.lifeBoost) {
          this.lives = Math.min(5, this.lives + fi.lifeBoost);
          this.callbacks.onLivesChanged?.(this.lives);
        }
        soundEngine.playPickup();
        this.vibrate(25);
        const bonus = fi.fullHeal
          ? ' (Full 5/5 Hearts Restored!)'
          : fi.batteryBoost
          ? ` (+${fi.batteryBoost}% Battery)`
          : fi.staminaBoost
          ? ` (+${fi.staminaBoost}% Stamina)`
          : fi.lifeBoost
          ? ` (+${fi.lifeBoost} Heart · Added to Journal)`
          : ' (Added to Journal)';
        this.setBanner(`Found: ${fi.item.name}${bonus}`, 2.6);
        this.callbacks.onItemFound?.(fi.item, fi.truthBoost ?? 0);
        this.pushHud(99, 0);
        return;
      }
    }

    // 3. Check nearby Locker to hide
    for (let i = 0; i < this.builtLevel.lockers.length; i++) {
      const lk = this.builtLevel.lockers[i];
      const dist = Math.hypot(this.playerPos.x - lk.position.x, this.playerPos.z - lk.position.z);
      if (dist < 2.15) {
        this.isHiding = true;
        this.hidingLockerIdx = i;
        this.isCrouching = false;
        this.yaw = lk.lookAngle;
        this.pitch = 0;
        this.targetYaw = lk.lookAngle;
        this.targetPitch = 0;
        this.smoothMoveX = 0;
        this.smoothMoveZ = 0;
        soundEngine.playDoorCreak();
        this.vibrate(35);
        this.setBanner('Hiding inside locker — turn off flashlight!', 2.2);
        return;
      }
    }

    // 4. Toggle nearby Door
    for (const door of this.builtLevel.doors) {
      const dist = Math.hypot(this.playerPos.x - door.position.x, this.playerPos.z - door.position.z);
      if (dist < 2.6) {
        door.isOpen = !door.isOpen;
        door.targetAngle = door.isOpen ? Math.PI * 0.48 : 0;
        soundEngine.playDoorCreak();
        this.vibrate([28, 22, 40]);
        return;
      }
    }
  }

  public shoot() {
    if (!this.builtLevel || this.mode !== 'playing' || this.paused || this.jumpscareTimer > 0) return;
    if (!this.gunAssembled || this.isHiding || this.shootCooldown > 0) return;

    this.shootCooldown = 0.24;
    soundEngine.playGunshot();
    this.lighting?.triggerGunshotFlash();
    this.vibrate(45);

    if (this.ghost && this.monsterState !== 'absent' && this.monsterState !== 'dead') {
      _forward.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
      const vx = this.monsterPos.x - this.camera.position.x;
      const vy = 1.05 - this.camera.position.y;
      const vz = this.monsterPos.z - this.camera.position.z;
      const proj = vx * _forward.x + vy * _forward.y + vz * _forward.z;

      if (proj > 0.25 && proj < 28) {
        const hitX = this.camera.position.x + _forward.x * proj;
        const hitY = this.camera.position.y + _forward.y * proj;
        const hitZ = this.camera.position.z + _forward.z * proj;
        const horizErr = Math.hypot(hitX - this.monsterPos.x, hitZ - this.monsterPos.z);

        if (
          horizErr <= 0.68 &&
          hitY >= -0.15 &&
          hitY <= 2.25 &&
          this.hasLineOfSight(this.playerPos.x, this.playerPos.z, this.monsterPos.x, this.monsterPos.z, this.builtLevel.colliders)
        ) {
          this.monsterState = 'dead';
          this.ghostRespawnTimer = 30.0;
          this.ghostDeathAnimTimer = 0.85;
          this.lighting?.triggerEventPulse(this.monsterPos, 0xef4444, 4.8, 1.35);
          soundEngine.playGhostDeath();
          this.vibrate([90, 35, 120]);
          const attacker = this.stalkerSkin === 'karthi_annan' ? 'Luffy' : 'Ghost';
          this.setBanner(`${attacker} Shot & Eliminated! Respawns in 30s`, 3.4);
          this.pushHud(99, 0);
        }
      }
    }
  }

  private resolvesCollision(nx: number, nz: number, colliders: AABB[], radius = 0.36): boolean {
    for (const box of colliders) {
      if (nx + radius > box.minX && nx - radius < box.maxX && nz + radius > box.minZ && nz - radius < box.maxZ) {
        return true;
      }
    }
    return false;
  }

  private hasLineOfSight(ax: number, az: number, bx: number, bz: number, colliders: AABB[]): boolean {
    const dist = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(2, Math.min(18, Math.ceil(dist / 0.85)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = ax + (bx - ax) * t;
      const sz = az + (bz - az) * t;
      if (this.resolvesCollision(sx, sz, colliders, 0.14)) {
        return false;
      }
    }
    return true;
  }

  private getDoorwayRoutedTarget(ax: number, az: number, goalX: number, goalZ: number): { x: number; z: number } {
    const getZone = (x: number, z: number): 'nw' | 'ne' | 'south' | 'corridor' => {
      if (z < -2.8) return x < -1.0 ? 'nw' : 'ne';
      if (z > 2.8) return 'south';
      return 'corridor';
    };
    const fromZone = getZone(ax, az);
    const toZone = getZone(goalX, goalZ);
    if (fromZone === toZone) return { x: goalX, z: goalZ };

    // Doorways: NW (-9.4, -2.8), NE (5.4, -2.8), South (-0.9, 2.8)
    if (fromZone === 'nw') {
      return az < -2.6 ? { x: -9.4, z: -1.1 } : { x: -9.4, z: 0 };
    }
    if (fromZone === 'ne') {
      return az < -2.6 ? { x: 5.4, z: -1.1 } : { x: 5.4, z: 0 };
    }
    if (fromZone === 'south') {
      return az > 2.6 ? { x: -0.9, z: 1.1 } : { x: -0.9, z: 0 };
    }

    // Currently in corridor, heading into a room
    if (toZone === 'nw') {
      return Math.abs(ax - -9.4) > 0.75 && az > -2.5 ? { x: -9.4, z: -0.8 } : { x: -9.4, z: -4.4 };
    }
    if (toZone === 'ne') {
      return Math.abs(ax - 5.4) > 0.75 && az > -2.5 ? { x: 5.4, z: -0.8 } : { x: 5.4, z: -4.4 };
    }
    return Math.abs(ax - -0.9) > 0.75 && az < 2.5 ? { x: -0.9, z: 0.8 } : { x: -0.9, z: 4.4 };
  }

  private startLoop() {
    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync && gl.deleteSync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = (timestamp?: number) => {
      if (this.disposed) return;
      this.timer.update(timestamp);
      const delta = Math.max(0, Math.min(0.08, this.timer.getDelta()));
      const elapsed = this.timer.getElapsed();

      // Adaptive Max-FPS Guard: smoothly drops heavy post-processing if device drops below ~45fps
      if (!this.isSoftwareGl && this.qualityMode === 'high' && this.mode === 'playing' && !this.paused) {
        if (delta > 0.023) {
          this.slowFrameStreak++;
          if (this.slowFrameStreak > 36) {
            this.setQualityMode('maxfps');
          }
        } else {
          this.slowFrameStreak = Math.max(0, this.slowFrameStreak - 1);
        }
      }

      this.update(elapsed, delta);
      if (this.isSoftwareGl || this.qualityMode !== 'high' || !this.composer) {
        this.renderer.render(this.scene, this.camera);
      } else {
        this.composer.render();
      }

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private update(time: number, delta: number) {
    if (!this.builtLevel || !this.lighting || !this.levelData) return;

    // Attract mode cinematic haunted corridor framing for Title Screen
    if (this.mode === 'attract') {
      const camX = -15.4 + Math.sin(time * 0.25) * 0.45;
      const camZ = 0.28 + Math.cos(time * 0.35) * 0.14;
      this.camera.position.set(camX, 1.56, camZ);
      this.camera.lookAt(camX + 8.5, 1.54, -0.05);
      if (this.ghost) {
        const gx = camX + 2.45;
        this.ghost.root.position.set(gx, 0, -0.08 + Math.sin(time * 0.8) * 0.08);
        this.ghost.root.lookAt(this.camera.position.x, 0, this.camera.position.z);
        this.ghost.update(time, delta, this.camera.position, 'chase', 2.45);
      }
      this.builtLevel.apparition?.update(time, this.camera.position);
      this.lighting.update(time, delta, this.camera, true, 100, 'chase', 4.8, false);
      return;
    }

    if (this.paused) return;

    if (this.shootCooldown > 0) this.shootCooldown = Math.max(0, this.shootCooldown - delta);
    if (this.graceTimer > 0) this.graceTimer -= delta;
    if (this.attackRecapTimer > 0) {
      this.attackRecapTimer -= delta;
      if (this.attackRecapTimer <= 0) {
        this.attackRecap = null;
      }
    }
    if (this.statusBannerTimer > 0) {
      this.statusBannerTimer -= delta;
      if (this.statusBannerTimer <= 0) this.statusBanner = null;
    }

    // Intense Horror Grab & Straight Face-Beat Recap Sequence!
    if (this.jumpscareTimer > 0) {
      this.jumpscareTimer -= delta;
      const totalDuration = 1.35;
      const punchProgress = THREE.MathUtils.clamp(1 - this.jumpscareTimer / totalDuration, 0, 1);

      if (!this.punchImpactFired && punchProgress >= 0.32) {
        this.punchImpactFired = true;
        this.lighting?.triggerJumpscareFlash();
        playJumpscare(1, true);
        this.vibrate([220, 45, 300]);
        this.pitch = THREE.MathUtils.clamp(this.pitch + 0.24, -1.25, 1.25);
        this.targetPitch = this.pitch;
        this.camera.rotation.z = 0.32;
        this.camera.fov = 58;
        this.camera.updateProjectionMatrix();
      } else if (punchProgress < 0.30) {
        // Snap camera slightly upward into attacker's glowing eyes while they grab you
        this.pitch = THREE.MathUtils.damp(this.pitch, 0.04, 18, delta);
        this.targetPitch = this.pitch;
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 62, 12, delta);
        this.camera.updateProjectionMatrix();
      }

      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch + (punchProgress >= 0.32 && punchProgress < 0.65 ? Math.sin(time * 75) * 0.04 : 0);
      this.camera.rotation.z = THREE.MathUtils.damp(this.camera.rotation.z, 0, 7.5, delta);

      if (this.ghost) {
        _forward.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).negate();
        const approachDist = punchProgress < 0.32 ? 1.22 : punchProgress < 0.56 ? 0.78 : 0.96;
        const ghostY = Math.max(0, this.camera.position.y - 1.66);
        this.ghost.root.position.set(
          this.camera.position.x + _forward.x * approachDist,
          ghostY,
          this.camera.position.z + _forward.z * approachDist
        );
        this.ghost.root.lookAt(this.camera.position.x, ghostY, this.camera.position.z);
        this.ghost.update(time, delta, this.camera.position, 'chase', approachDist, punchProgress);
      }

      if (this.horrorPass) {
        this.horrorPass.uniforms.uTime.value = time;
        this.horrorPass.uniforms.uDanger.value = 1;
      }
      this.lighting.update(time, delta, this.camera, true, 100, 'chase', 0.8, false);
      if (this.jumpscareTimer <= 0) {
        this.handlePostJumpscareRespawn();
      }
      return;
    }

    // Player Movement (Keyboard + Touch Joystick + Bluetooth/USB Gamepad)
    let moveZ = 0;
    let moveX = 0;
    let gpRun = false;
    const pads = navigator.getGamepads?.();
    const gp = pads ? Array.from(pads).find((p) => p && p.connected) : null;
    if (gp) {
      const lookScale = delta * 60;
      if (Math.abs(gp.axes[0] ?? 0) > 0.14) moveX += gp.axes[0];
      if (Math.abs(gp.axes[1] ?? 0) > 0.14) moveZ += gp.axes[1];
      if (gp.buttons[12]?.pressed) moveZ -= 1; // D-pad Up
      if (gp.buttons[13]?.pressed) moveZ += 1; // D-pad Down
      if (gp.buttons[14]?.pressed) moveX -= 1; // D-pad Left
      if (gp.buttons[15]?.pressed) moveX += 1; // D-pad Right
      if (Math.abs(gp.axes[2] ?? 0) > 0.14) this.applyLookDelta(gp.axes[2] * 14 * lookScale, 0);
      if (Math.abs(gp.axes[3] ?? 0) > 0.14) this.applyLookDelta(0, gp.axes[3] * 10 * lookScale);
      gpRun = Boolean(gp.buttons[4]?.pressed || gp.buttons[5]?.pressed || gp.buttons[6]?.pressed);

      const triggerOnce = (btnIdx: number, fn: () => void) => {
        const down = Boolean(gp.buttons[btnIdx]?.pressed);
        if (down && !this.prevGamepadButtons[btnIdx]) fn();
        this.prevGamepadButtons[btnIdx] = down;
      };
      triggerOnce(0, () => this.interact()); // A / Cross
      triggerOnce(1, () => this.toggleCrouch()); // B / Circle
      triggerOnce(2, () => this.toggleFlashlight()); // X / Square
      triggerOnce(3, () => this.cycleCameraView()); // Y / Triangle
      triggerOnce(7, () => this.shoot()); // RT / R2 Shoot
      triggerOnce(8, () => this.callbacks.onInventoryToggle?.()); // Select / Back
      triggerOnce(9, () => this.callbacks.onPauseToggle?.()); // Start / Options
    }

    if (this.keys['KeyW'] || this.keys['ArrowUp']) moveZ -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) moveZ += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) moveX -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) moveX += 1;
    moveX += this.joyX;
    moveZ += this.joyY;

    const wantsRun = (this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.touchRun || gpRun) && !this.isCrouching && !this.isHiding;
    const hasMoveInput = Math.hypot(moveX, moveZ) > 0.08;
    this.smoothMoveX = THREE.MathUtils.damp(this.smoothMoveX, this.isHiding ? 0 : moveX, 18, delta);
    this.smoothMoveZ = THREE.MathUtils.damp(this.smoothMoveZ, this.isHiding ? 0 : moveZ, 18, delta);
    const isMoving = Math.hypot(this.smoothMoveX, this.smoothMoveZ) > 0.05;
    this.isRunning = wantsRun && hasMoveInput && this.stamina > 4;

    if (this.isRunning) {
      this.stamina = Math.max(0, this.stamina - delta * 24);
    } else {
      this.stamina = Math.min(100, this.stamina + delta * 15);
    }

    if (this.flashlightOn) {
      this.battery = Math.max(0, this.battery - delta * 1.15);
    } else {
      this.battery = Math.min(100, this.battery + delta * 3.5);
    }

    // Smooth responsive camera rotation damping across 60Hz–240Hz refresh rates
    this.yaw = THREE.MathUtils.damp(this.yaw, this.targetYaw, 34, delta);
    this.pitch = THREE.MathUtils.damp(this.pitch, this.targetPitch, 34, delta);

    if (!this.isHiding && isMoving) {
      const speed = this.isCrouching ? 2.1 : this.isRunning ? 5.8 : 3.7;
      _forward.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).negate();
      _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      _moveDir.set(0, 0, 0).addScaledVector(_forward, -this.smoothMoveZ).addScaledVector(_right, this.smoothMoveX);
      if (_moveDir.lengthSq() > 1) _moveDir.normalize();

      const nextX = this.playerPos.x + _moveDir.x * speed * delta;
      const nextZ = this.playerPos.z + _moveDir.z * speed * delta;

      if (!this.resolvesCollision(nextX, this.playerPos.z, this.builtLevel.colliders)) {
        this.playerPos.x = nextX;
      }
      if (!this.resolvesCollision(this.playerPos.x, nextZ, this.builtLevel.colliders)) {
        this.playerPos.z = nextZ;
      }
      if (hasMoveInput) {
        soundEngine.playFootstep(this.isRunning, this.isCrouching);
      }
    }

    // Update Camera Transform (FPV / 3rd-Person Over-Shoulder / Wide Horror + Crouch + Wall-safe clamp)
    const breathe = Math.sin(time * 1.9) * 0.006;
    if (this.playerAvatar) {
      this.playerAvatar.visible = this.cameraView === 'tpv' && !this.isHiding;
      if (this.playerAvatar.visible) {
        this.playerAvatar.position.set(this.playerPos.x, 0, this.playerPos.z);
        this.playerAvatar.rotation.y = this.yaw;
        this.playerAvatar.scale.y = this.isCrouching ? 0.72 : 1.0;
        if (isMoving) {
          this.playerWalkPhase += delta * (this.isRunning ? 12 : 7.5);
          this.playerAvatar.position.y = Math.abs(Math.sin(this.playerWalkPhase)) * 0.04;
        } else {
          this.playerAvatar.position.y = 0;
        }
      }
    }

    if (this.isHiding && this.hidingLockerIdx >= 0) {
      const lk = this.builtLevel.lockers[this.hidingLockerIdx];
      this.camera.position.set(lk.position.x, 1.56 + breathe * 0.5, lk.position.z);
    } else if (this.cameraView === 'tpv') {
      const targetY = this.isCrouching ? 1.25 : 1.82;
      this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, targetY, 12, delta);
      _forward.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).negate();
      _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

      // Trace backward cleanly so third-person camera pulls forward near walls instead of clipping out of bounds
      let camDist = 2.05;
      for (let s = 1; s <= 8; s++) {
        const testDist = (2.05 * s) / 8;
        const tx = this.playerPos.x - _forward.x * testDist + _right.x * 0.34;
        const tz = this.playerPos.z - _forward.z * testDist + _right.z * 0.34;
        if (this.resolvesCollision(tx, tz, this.builtLevel.colliders, 0.22)) {
          camDist = Math.max(0.45, ((s - 1) * 2.05) / 8);
          break;
        }
      }
      this.camera.position.set(
        this.playerPos.x - _forward.x * camDist + _right.x * 0.34,
        this.playerPos.y + breathe * 0.6,
        this.playerPos.z - _forward.z * camDist + _right.z * 0.34
      );
    } else {
      const targetY = this.isCrouching ? 1.05 : 1.68;
      const bob = isMoving ? Math.sin(time * (this.isRunning ? 13 : 8.5)) * (this.isCrouching ? 0.025 : 0.045) : breathe;
      this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, targetY, 12, delta);
      this.camera.position.set(this.playerPos.x, this.playerPos.y + bob, this.playerPos.z);
    }
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch + breathe * 0.35;
    const targetRoll = this.isHiding ? 0 : -this.smoothMoveX * (this.isRunning ? 0.022 : 0.012);
    this.camera.rotation.z = THREE.MathUtils.damp(this.camera.rotation.z, targetRoll, 9, delta);

    // Auto-open doors slightly when walking close, smooth swing animation
    for (const door of this.builtLevel.doors) {
      const dDist = Math.hypot(this.playerPos.x - door.position.x, this.playerPos.z - door.position.z);
      if (dDist < 1.85 && !door.isOpen) {
        door.isOpen = true;
        door.targetAngle = Math.PI * 0.48;
        soundEngine.playDoorCreak();
        this.vibrate([24, 20, 36]);
      }
      door.pivot.rotation.y = THREE.MathUtils.damp(door.pivot.rotation.y, door.targetAngle, 7, delta);
    }

    // Animate Mission Artifacts & Active Beacon
    this.builtLevel.missionTargets.forEach((node, idx) => {
      if (node.completed) return;
      const isCurrent = idx === this.currentMissionIndex;
      node.beaconLight.intensity = isCurrent ? 1.3 + Math.sin(time * 4) * 0.4 : 0.15;
      const ring = node.mesh.getObjectByName('missionRing');
      if (ring) ring.visible = isCurrent;
      const art = node.mesh.getObjectByName('floatingArtifact');
      if (art) {
        art.rotation.y = time * 1.4;
        art.position.y = 1.05 + Math.sin(time * 2.5) * 0.08;
      }
    });

    // Spin & hover placed Findable Items & hidden Gun Pieces across rooms
    for (const fi of this.builtLevel.findableItems) {
      if (fi.collected) continue;
      const prop = fi.mesh.getObjectByName('findableProp');
      if (prop) {
        prop.rotation.y = time * 1.65;
        const baseY = fi.gunPiece ? 0.28 : 0.94;
        const amp = fi.gunPiece ? 0.035 : 0.055;
        prop.position.y = baseY + Math.sin(time * 2.6 + fi.position.x) * amp;
      }
    }

    // Dust & Rain particle motion
    this.builtLevel.dustPoints.rotation.y = time * 0.015;
    if (this.builtLevel.rainPoints) {
      const attr = this.builtLevel.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) - delta * 9.5;
        if (y < 0) y = 4.4;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }

    // Distant white-dress corridor apparition sway
    this.builtLevel.apparition?.update(time, this.camera.position);

    // Smart Stalker Ghost AI (Line-of-Sight + Sound + Flashlight + Wall-Sliding + Death/30s Respawn)
    let monsterDist = 99;
    if (this.ghost && this.monsterState === 'dead') {
      if (this.ghostDeathAnimTimer > 0) {
        this.ghostDeathAnimTimer = Math.max(0, this.ghostDeathAnimTimer - delta);
        const t = 1 - this.ghostDeathAnimTimer / 0.85;
        this.ghost.root.rotation.x = -Math.PI * 0.48 * t;
        this.ghost.root.position.y = -0.35 * t;
        if (this.ghostDeathAnimTimer <= 0) {
          this.ghost.root.visible = false;
        }
      }
      this.ghostRespawnTimer = Math.max(0, this.ghostRespawnTimer - delta);
      if (this.ghostRespawnTimer <= 0) {
        const distantCandidates = this.builtLevel.patrolWaypoints
          .map((wp, idx) => ({ wp, idx, d: Math.hypot(wp.x - this.playerPos.x, wp.z - this.playerPos.z) }))
          .filter((c) => c.d >= 9.0);
        const pick =
          distantCandidates.length > 0
            ? distantCandidates[Math.floor(Math.random() * distantCandidates.length)]
            : { wp: this.builtLevel.monsterSpawn, idx: 0 };
        this.monsterPos.copy(pick.wp);
        this.waypointIdx = pick.idx;
        this.ghost.root.rotation.x = 0;
        this.ghost.root.position.set(this.monsterPos.x, 0, this.monsterPos.z);
        this.ghost.root.visible = true;
        this.monsterState = 'patrol';
        soundEngine.playChaseAlert();
        const attacker = this.stalkerSkin === 'karthi_annan' ? 'Luffy' : 'Ghost';
        this.setBanner(`${attacker} Has Respawned in the Halls!`, 2.8);
      }
    } else if (this.ghost && this.monsterState !== 'absent') {
      _toPlayer.subVectors(this.playerPos, this.monsterPos);
      _toPlayer.y = 0;
      monsterDist = _toPlayer.length();

      const clearSight = this.hasLineOfSight(
        this.monsterPos.x,
        this.monsterPos.z,
        this.playerPos.x,
        this.playerPos.z,
        this.builtLevel.colliders
      );
      const noiseRadius = this.isHiding ? (this.flashlightOn ? 2.4 : 0.4) : this.isRunning ? 14.5 : this.isCrouching ? 4.5 : 8.5;
      const sightRange = this.isHiding
        ? this.flashlightOn
          ? 2.2
          : 0.9
        : this.flashlightOn
        ? this.levelData.monsterDetectionRange
        : this.levelData.monsterDetectionRange * 0.68;

      const spotted = clearSight && monsterDist < sightRange;
      const heard = isMoving && monsterDist < noiseRadius;

      const prevMonsterState = this.monsterState;
      if (this.graceTimer <= 0 && (spotted || heard)) {
        this.monsterState = 'chase';
        this.investigateTarget.copy(this.playerPos);
      } else if (this.monsterState === 'chase' && (this.isHiding || (!clearSight && monsterDist > 6.5) || monsterDist > sightRange * 1.35)) {
        this.monsterState = 'investigate';
        this.investigateTarget.copy(this.playerPos);
        this.investigateTimer = 5.0;
      }
      if (prevMonsterState !== 'chase' && this.monsterState === 'chase') {
        soundEngine.playChaseAlert();
      }

      let targetPt = this.builtLevel.patrolWaypoints[this.waypointIdx];
      let spd = this.levelData.monsterSpeed * 0.56;

      if (this.monsterState === 'chase') {
        targetPt = clearSight ? this.playerPos : this.investigateTarget;
        spd = this.levelData.monsterSpeed * (clearSight && monsterDist < 6 ? 0.88 : 0.82);
        soundEngine.playChasePulse(THREE.MathUtils.clamp(1 - monsterDist / 16, 0.35, 1));
      } else if (this.monsterState === 'investigate') {
        targetPt = this.investigateTarget;
        spd = this.levelData.monsterSpeed * 0.72;
        this.investigateTimer -= delta;
        if (this.investigateTimer <= 0 || this.monsterPos.distanceTo(targetPt) < 1.15) {
          // Pick patrol waypoint nearest to last seen player location to keep hunting intelligently
          let bestIdx = (this.waypointIdx + 1) % this.builtLevel.patrolWaypoints.length;
          let bestScore = Infinity;
          this.builtLevel.patrolWaypoints.forEach((wp, idx) => {
            const d = Math.hypot(wp.x - this.playerPos.x, wp.z - this.playerPos.z);
            if (d < bestScore) {
              bestScore = d;
              bestIdx = idx;
            }
          });
          this.waypointIdx = bestIdx;
          this.monsterState = 'patrol';
        }
      } else {
        if (Math.hypot(this.monsterPos.x - targetPt.x, this.monsterPos.z - targetPt.z) < 1.15) {
          this.waypointIdx = (this.waypointIdx + 1) % this.builtLevel.patrolWaypoints.length;
          targetPt = this.builtLevel.patrolWaypoints[this.waypointIdx];
        }
      }

      const steerPt = clearSight
        ? targetPt
        : this.getDoorwayRoutedTarget(this.monsterPos.x, this.monsterPos.z, targetPt.x, targetPt.z);

      const dx = steerPt.x - this.monsterPos.x;
      const dz = steerPt.z - this.monsterPos.z;
      const len = Math.hypot(dx, dz) || 1;
      const stepX = (dx / len) * spd * delta;
      const stepZ = (dz / len) * spd * delta;

      // Slide cleanly along corridor walls & doorways so Ghost AI never stalls or gets snagged
      let moved = false;
      if (!this.resolvesCollision(this.monsterPos.x + stepX, this.monsterPos.z, this.builtLevel.colliders, 0.34)) {
        this.monsterPos.x += stepX;
        moved = true;
      }
      if (!this.resolvesCollision(this.monsterPos.x, this.monsterPos.z + stepZ, this.builtLevel.colliders, 0.34)) {
        this.monsterPos.z += stepZ;
        moved = true;
      }

      if (!moved) {
        // Attempt gentle perpendicular sidestep around furniture/pillars
        const sideStep = spd * delta;
        if (!this.resolvesCollision(this.monsterPos.x + (dz >= 0 ? -sideStep : sideStep), this.monsterPos.z, this.builtLevel.colliders, 0.34)) {
          this.monsterPos.x += dz >= 0 ? -sideStep : sideStep;
          moved = true;
        } else if (!this.resolvesCollision(this.monsterPos.x, this.monsterPos.z + (dx >= 0 ? sideStep : -sideStep), this.builtLevel.colliders, 0.34)) {
          this.monsterPos.z += dx >= 0 ? sideStep : -sideStep;
          moved = true;
        }
      }

      if (!moved) {
        this.monsterStuckTimer += delta;
        if (this.monsterStuckTimer > 0.3) {
          this.monsterStuckTimer = 0;
          this.waypointIdx = (this.waypointIdx + 1) % this.builtLevel.patrolWaypoints.length;
          this.investigateTarget.copy(this.builtLevel.patrolWaypoints[this.waypointIdx]);
          this.monsterState = 'patrol';
        }
      } else {
        this.monsterStuckTimer = 0;
      }

      this.ghost.root.position.set(this.monsterPos.x, 0, this.monsterPos.z);
      this.ghost.root.lookAt(steerPt.x, 0, steerPt.z);
      this.ghost.update(
        time,
        delta,
        this.camera.position,
        this.monsterState === 'dead' ? 'absent' : this.monsterState,
        monsterDist
      );

      // Close-proximity jumpscare sting when getting dangerously near in line-of-sight
      const nowMs = performance.now();
      const closeThreshold = this.isHiding ? 1.85 : 3.35;
      if (this.graceTimer <= 0 && clearSight && monsterDist >= 1.38 && monsterDist < closeThreshold && nowMs - this.lastProximityJumpscareAt > 8500) {
        this.lastProximityJumpscareAt = nowMs;
        playJumpscare(0.78, false);
        this.lighting?.triggerJumpscareFlash();
        this.vibrate([70, 35, 95]);
      }

      // Catch Check (requires unobstructed clearSight so ghost NEVER attacks through walls!) -> -1 Heart + Horror Recap
      if (this.graceTimer <= 0 && !this.isHiding && clearSight && monsterDist < 1.38) {
        this.triggerCaughtSequence();
      }
    }

    // Also startle if the player walks right up to the corridor apparition
    if (this.builtLevel.apparition && this.graceTimer <= 0 && this.jumpscareTimer <= 0) {
      const appPos = this.builtLevel.apparition.group.position;
      const appDist = Math.hypot(this.playerPos.x - appPos.x, this.playerPos.z - appPos.z);
      const nowMs = performance.now();
      if (appDist < 2.35 && nowMs - this.lastProximityJumpscareAt > 8500) {
        this.lastProximityJumpscareAt = nowMs;
        playJumpscare(0.72, false);
        this.lighting?.triggerJumpscareFlash();
        this.vibrate([65, 30, 85]);
      }
    }

    const danger =
      this.monsterState === 'absent' || this.monsterState === 'dead'
        ? 0
        : THREE.MathUtils.clamp(1 - (monsterDist - 1.5) / 14, 0, 1) * (this.monsterState === 'chase' ? 1 : 0.65);

    const isChasing = this.monsterState === 'chase';
    soundEngine.updateAmbienceTension(
      danger,
      this.levelData.hasMonster || (this.levelData.theme !== 'daylight_school' && this.levelData.theme !== 'nurses_office'),
      isChasing
    );
    soundEngine.playHeartbeat(danger);

    this.lighting.update(
      time,
      delta,
      this.camera,
      this.flashlightOn,
      this.battery,
      this.monsterState,
      monsterDist,
      this.isHiding || this.cameraView === 'tpv'
    );

    // Dynamic adrenaline FOV widening + Wide Camera View FOV
    const baseFov = this.cameraView === 'wide' ? 86 : 72;
    const targetFov = this.isHiding ? 64 : this.isRunning || this.monsterState === 'chase' ? baseFov + 6 : baseFov;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, delta);
      this.camera.updateProjectionMatrix();
    }
    if (this.horrorPass) {
      this.horrorPass.uniforms.uTime.value = time;
      this.horrorPass.uniforms.uDanger.value = danger;
    }

    // Push HUD snapshot at ~15Hz to keep React smooth
    if (time - this.lastHudPush > 0.065) {
      this.lastHudPush = time;
      this.pushHud(monsterDist, danger);
    }
  }

  private triggerCaughtSequence() {
    this.jumpscareTimer = 1.35;
    this.punchImpactFired = false;
    this.lives = Math.max(0, this.lives - 1);
    const label = this.stalkerSkin === 'karthi_annan' ? 'LUFFY' : 'THE SHADOW';
    this.attackRecap = {
      attacker: label,
      message: `${label} grabbed you and smashed a fist straight into your face!`,
      livesRemaining: this.lives,
    };
    this.attackRecapTimer = 3.4;
    this.setBanner(
      this.lives > 0
        ? `${label} BEAT YOUR FACE · -1 HEART (${this.lives}/5 LEFT)`
        : '5/5 HEARTS EMPTY — FULL LEVEL RESTART',
      2.8
    );
    this.pushHud(0.8, 1);
    this.callbacks.onLifeLost(this.lives);
  }

  private handlePostJumpscareRespawn() {
    if (!this.builtLevel) return;
    if (this.lives > 0) {
      // Respawn stays where you are with items & progress intact while stalker retreats down the hall
      this.smoothMoveX = 0;
      this.smoothMoveZ = 0;
      this.graceTimer = 3.2;
      this.lastProximityJumpscareAt = performance.now();

      const distantCandidates = this.builtLevel.patrolWaypoints
        .map((wp, idx) => ({ wp, idx, d: Math.hypot(wp.x - this.playerPos.x, wp.z - this.playerPos.z) }))
        .filter((c) => c.d >= 9.0);
      let fallbackIdx = 0;
      let fallback = this.builtLevel.monsterSpawn;
      let maxD = 0;
      if (distantCandidates.length > 0) {
        const pick = distantCandidates[Math.floor(Math.random() * distantCandidates.length)];
        fallback = pick.wp;
        fallbackIdx = pick.idx;
        maxD = pick.d;
      } else {
        this.builtLevel.patrolWaypoints.forEach((wp, idx) => {
          const d = Math.hypot(wp.x - this.playerPos.x, wp.z - this.playerPos.z);
          if (d > maxD) {
            maxD = d;
            fallback = wp;
            fallbackIdx = idx;
          }
        });
      }
      this.monsterPos.copy(fallback);
      this.waypointIdx = fallbackIdx;
      this.ghost?.root.position.copy(this.monsterPos);
      this.monsterState = 'patrol';
      this.pushHud(maxD, 0.25);
    } else {
      // All 5 hearts empty: trigger full level restart prompt
      this.setPaused(true);
    }
  }

  private pushHud(monsterDist: number, danger: number) {
    if (!this.builtLevel || !this.levelData) return;

    let interactPrompt: string | null = null;
    let canHideNearby = false;

    if (this.isHiding) {
      interactPrompt = 'Exit Locker';
      canHideNearby = true;
    } else {
      const activeTarget = this.builtLevel.missionTargets[this.currentMissionIndex];
      if (activeTarget && !activeTarget.completed) {
        const d = Math.hypot(this.playerPos.x - activeTarget.position.x, this.playerPos.z - activeTarget.position.z);
        if (d < 2.65) {
          interactPrompt = activeTarget.mission.targetLabel;
        }
      }
      if (!interactPrompt) {
        for (const fi of this.builtLevel.findableItems) {
          if (fi.collected) continue;
          if (Math.hypot(this.playerPos.x - fi.position.x, this.playerPos.z - fi.position.z) < 2.45) {
            if (fi.gunPiece) {
              const nextCount = this.gunPiecesFound + 1;
              interactPrompt =
                this.gunPiecesTotal > 0 && nextCount >= this.gunPiecesTotal
                  ? `Collect & Fix Final Gun Piece (${nextCount}/${this.gunPiecesTotal})`
                  : `Collect ${fi.item.name} (${nextCount}/${this.gunPiecesTotal})`;
            } else {
              interactPrompt = `Collect ${fi.item.name}`;
            }
            break;
          }
        }
      }
      if (!interactPrompt) {
        for (const lk of this.builtLevel.lockers) {
          if (Math.hypot(this.playerPos.x - lk.position.x, this.playerPos.z - lk.position.z) < 2.15) {
            interactPrompt = 'Hide in Locker';
            canHideNearby = true;
            break;
          }
        }
      }
      if (!interactPrompt) {
        for (const door of this.builtLevel.doors) {
          if (Math.hypot(this.playerPos.x - door.position.x, this.playerPos.z - door.position.z) < 2.5) {
            interactPrompt = door.isOpen ? 'Close Door' : 'Open Door';
            break;
          }
        }
      }
    }

    this.callbacks.onHudUpdate({
      levelId: this.levelData.id,
      missionIndex: this.currentMissionIndex,
      lives: this.lives,
      stamina: this.stamina,
      battery: this.battery,
      flashlightOn: this.flashlightOn,
      isCrouching: this.isCrouching,
      isRunning: this.isRunning,
      isHiding: this.isHiding,
      monsterState: this.monsterState,
      monsterDistance: monsterDist,
      dangerLevel: danger,
      interactPrompt,
      canHideNearby,
      statusBanner: this.statusBanner,
      pointerLocked: this.pointerLocked,
      cameraView: this.cameraView,
      itemsFound: this.itemsFound,
      itemsTotal: this.itemsTotal,
      gunPiecesFound: this.gunPiecesFound,
      gunPiecesTotal: this.gunPiecesTotal,
      gunAssembled: this.gunAssembled,
      ghostRespawnTimer: this.monsterState === 'dead' ? Math.ceil(this.ghostRespawnTimer) : 0,
      attackRecap: this.attackRecap,
    });
  }

  private createPlayerAvatar() {
    this.disposePlayerAvatar();
    const g = new THREE.Group();
    const jacketMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xb98c70, roughness: 0.6 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.9 });

    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.82, 8), pantsMat);
    legs.position.y = 0.41;
    legs.castShadow = true;
    g.add(legs);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.62, 10), jacketMat);
    torso.position.y = 1.12;
    torso.castShadow = true;
    g.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 14), skinMat);
    head.position.y = 1.56;
    head.castShadow = true;
    g.add(head);

    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), hairMat);
    hair.position.y = 1.58;
    g.add(hair);

    g.visible = this.cameraView === 'tpv' && !this.isHiding && this.mode === 'playing';
    this.scene.add(g);
    this.playerAvatar = g;
  }

  private disposePlayerAvatar() {
    if (!this.playerAvatar) return;
    this.scene.remove(this.playerAvatar);
    this.playerAvatar.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const m = o as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
    this.playerAvatar = null;
  }

  public placeProceduralBloodWallDecals(level: LevelDef, built: BuiltSchoolLevel) {
    this.disposeBloodWallDecals();

    if (!built.wallAssets.length) return;

    const decalGroup = new THREE.Group();
    decalGroup.name = 'procedural-blood-wall-decals';
    const sharedGeo = new THREE.PlaneGeometry(1, 1);
    this.bloodDecalDisposables.push(sharedGeo);

    // Generate 4 high-resolution (512x512) procedural bloody texture sets (handprints, arterial spray, claw gouges, dragged smear)
    const materials: THREE.MeshStandardMaterial[] = [];
    const isDaylight = level.theme === 'daylight_school';
    for (let v = 0; v < 4; v++) {
      const texSet = createHighResBloodDecalTexture(v, this.maxAniso);
      this.bloodDecalDisposables.push(texSet.map, texSet.roughnessMap, texSet.bumpMap);

      // Fresh wet & darker dried variants per texture
      for (let tone = 0; tone < 2; tone++) {
        const mat = new THREE.MeshStandardMaterial({
          map: texSet.map,
          roughnessMap: texSet.roughnessMap,
          bumpMap: texSet.bumpMap,
          bumpScale: 0.018,
          color: tone === 0 ? 0xffffff : 0xb39494,
          transparent: true,
          opacity: isDaylight ? 0.68 : tone === 0 ? 0.94 : 0.82,
          roughness: tone === 0 ? 0.14 : 0.34,
          metalness: 0.06,
          envMapIntensity: tone === 0 ? 1.45 : 0.85,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        });
        this.bloodDecalDisposables.push(mat);
        materials.push(mat);
      }
    }

    // Collect valid inward/walkable wall faces from generated wall assets
    interface WallFace {
      wall: WallAsset;
      alongX: boolean;
      faceSign: 1 | -1;
      rotY: number;
      spanLength: number;
      fixedCoord: number;
      spanCenter: number;
      isCorridorFacing: boolean;
    }

    const faces: WallFace[] = [];
    for (const wall of built.wallAssets) {
      const alongX = wall.width >= wall.depth;
      const spanLength = alongX ? wall.width : wall.depth;
      if (spanLength < 2.2) continue;

      const signs: Array<1 | -1> = wall.isPerimeter
        ? alongX
          ? [wall.z < 0 ? 1 : -1]
          : [wall.x < 0 ? 1 : -1]
        : [1, -1];

      for (const faceSign of signs) {
        const rotY = alongX
          ? faceSign === 1
            ? 0
            : Math.PI
          : faceSign === 1
            ? Math.PI / 2
            : -Math.PI / 2;

        const fixedCoord = alongX
          ? wall.z + faceSign * (wall.depth / 2 + 0.014)
          : wall.x + faceSign * (wall.width / 2 + 0.014);

        const isCorridorFacing =
          alongX &&
          !wall.isPerimeter &&
          ((wall.z < 0 && faceSign === 1) || (wall.z > 0 && faceSign === -1));

        faces.push({
          wall,
          alongX,
          faceSign,
          rotY,
          spanLength,
          fixedCoord,
          spanCenter: alongX ? wall.x : wall.z,
          isCorridorFacing,
        });
      }
    }

    // Target decal count scales with dread intensity while still keeping subtle creepy marks in early chapters
    const targetCount = isDaylight ? 6 : 16 + (level.id % 7);
    const placedPositions: THREE.Vector3[] = [];
    const maxAttempts = targetCount * 14;

    // Weight corridor-facing walls higher so decals appear prominently under flashlight and flickering corridor lights
    const weightedFaces = [
      ...faces.filter((f) => f.isCorridorFacing),
      ...faces.filter((f) => f.isCorridorFacing),
      ...faces,
    ];

    for (let attempt = 0; attempt < maxAttempts && placedPositions.length < targetCount; attempt++) {
      const face = weightedFaces[Math.floor(Math.random() * weightedFaces.length)];
      if (!face) continue;

      const decalW = 0.72 + Math.random() * 0.78;
      const decalH = decalW * (0.85 + Math.random() * 0.35);
      const margin = Math.max(0.95, decalW * 0.65);
      const usableSpan = face.spanLength - margin * 2;
      if (usableSpan <= 0.4) continue;

      const offsetAlong = (Math.random() - 0.5) * usableSpan;
      const posAlong = face.spanCenter + offsetAlong;

      const worldX = face.alongX ? posAlong : face.fixedCoord;
      const worldZ = face.alongX ? face.fixedCoord : posAlong;
      const worldY = 0.85 + Math.random() * Math.min(1.45, face.wall.height - decalH * 0.6 - 0.9);

      // Avoid placing decals directly behind hiding lockers or over door frames
      let blocked = false;
      for (const lk of built.lockers) {
        if (Math.hypot(worldX - lk.position.x, worldZ - lk.position.z) < 1.25) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      for (const door of built.doors) {
        if (Math.hypot(worldX - door.position.x, worldZ - door.position.z) < 1.4) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      // Prevent overlapping existing decals
      const candidate = new THREE.Vector3(worldX, worldY, worldZ);
      for (const prev of placedPositions) {
        if (prev.distanceTo(candidate) < 1.35) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      const mat = materials[Math.floor(Math.random() * materials.length)];
      const decalMesh = new THREE.Mesh(sharedGeo, mat);
      decalMesh.rotation.order = 'YXZ';
      decalMesh.rotation.y = face.rotY;
      decalMesh.rotation.z = (Math.random() - 0.5) * 0.34;
      decalMesh.position.copy(candidate);
      decalMesh.scale.set(decalW, decalH, 1);
      decalMesh.receiveShadow = true;
      decalMesh.renderOrder = 2;

      decalGroup.add(decalMesh);
      placedPositions.push(candidate);
    }

    this.scene.add(decalGroup);
    this.bloodDecalGroup = decalGroup;
  }

  private disposeBloodWallDecals() {
    if (this.bloodDecalGroup) {
      this.scene.remove(this.bloodDecalGroup);
      this.bloodDecalGroup = null;
    }
    for (const item of this.bloodDecalDisposables) {
      item.dispose();
    }
    this.bloodDecalDisposables = [];
  }

  public dispose() {
    this.disposed = true;
    this.stopVibrate();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.timer.dispose();
    this.cleanupListeners();
    this.disposeBloodWallDecals();
    this.disposePlayerAvatar();
    this.builtLevel?.dispose();
    this.lighting?.dispose();
    this.ghost?.dispose();
    this.composer?.dispose();
    soundEngine.stopAmbience();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

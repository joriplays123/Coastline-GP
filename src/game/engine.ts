import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  buildCarRig,
  buildDriverTag,
  buildGhostCar,
  disposeObject3D,
  type CarRig,
} from './carBuilder';
import {
  AI_NAMES,
  CARS,
  CHAMPIONSHIP_POINTS,
  cleanCustomization,
  computeTunedSpec,
  DEFAULT_RACE_LAPS,
  defaultTuneMap,
  PAINT_PALETTE,
  TRACK_HALF_WIDTH,
  TRACK_SEGMENTS,
} from './data';
import {
  computeAiInputs,
  evaluateLapLogic,
  locateRacer,
  type RacerState,
  resolveCarCollisions,
  sampleGhostAt,
  stepCar,
  wrapAngle,
} from './physics';
import {
  createContactShadowTexture,
  createSkyGradientTexture,
  createSoftParticleTexture,
} from './textures';
import type {
  CarCustomization,
  ControlInputs,
  GameState,
  GhostRecord,
  GhostSample,
  HudSnapshot,
  LightingPreset,
  MultiplayerLobbyMember,
  RaceMode,
  RaceResultEntry,
  TrackId,
  TuneMap,
  WeatherPreset,
} from './types';
import { buildTrackWorld, type PickupItem, type TrackWorld } from './worldBuilder';

const SHOWROOM_STAGE_Y = 260;

export interface EngineCallbacks {
  onHud: (hud: HudSnapshot) => void;
  onFinish: (
    results: RaceResultEntry[],
    newGhost: GhostRecord | null,
    playerDamage: number
  ) => void;
  onBanner: (title: string, sub?: string) => void;
  onTelemetrySend?: (payload: {
    x: number;
    y: number;
    z: number;
    h: number;
    vf: number;
    laps: number;
    maxFine: number;
    nitroOn: boolean;
    drifting: boolean;
    finished: boolean;
    finishTime: number | null;
    best: number;
    top: number;
    driftScore: number;
  }) => void;
}

export interface EngineRaceConfig {
  trackId: TrackId;
  reverse: boolean;
  lighting: LightingPreset;
  weather: WeatherPreset;
  mode: RaceMode;
  totalLaps: number;
  playerCarIndex: number;
  playerCustom: CarCustomization;
  playerTune: TuneMap;
  playerDamage: number;
  playerName: string;
  ghostRecord: GhostRecord | null;
  ghostEnabled: boolean;
  championshipRound: number;
  championshipScores: Record<string, number>;
  multiplayerRoster?: {
    myId: string;
    members: MultiplayerLobbyMember[];
    fillAI: boolean;
  };
}

interface ParticleSlot {
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export class CoastlineEngine {
  private container: HTMLElement;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private callbacks: EngineCallbacks;
  public sound = new SoundEngine();

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envTarget: THREE.WebGLRenderTarget;
  private isSoftwareGl = false;

  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private skyTex: THREE.CanvasTexture | null = null;

  private contactShadowTex: THREE.Texture;
  private softParticleTex: THREE.Texture;

  // World & entities
  private world: TrackWorld | null = null;
  private racers: RacerState[] = [];
  private player: RacerState | null = null;
  private pickups: PickupItem[] = [];
  private ghostGroup: THREE.Group | null = null;
  private ghostRecord: GhostRecord | null = null;
  private ghostRecording: GhostSample[] = [];
  private ghostSampleTimer = 0;
  private ghostEnabled = true;

  // Showroom turntable in 3D space
  private showroomGroup: THREE.Group;
  private showroomCarRig: CarRig | null = null;
  private showroomActive = false;
  private showroomAngle = -0.58;
  private showroomTargetAngle = -0.58;
  private showroomZoom = 1.0;
  private showroomAutoRotate = true;
  private showroomCarIndex = 0;
  private showroomCustom: CarCustomization = cleanCustomization();

  // Particles & weather
  private fxPoints: THREE.Points;
  private fxDots: ParticleSlot[] = [];
  private fxIndex = 0;
  private fxAccumulator = 0;
  private rainPoints: THREE.Points;
  private rainDrops: { x: number; y: number; z: number }[] = [];

  // Runtime state
  private config: EngineRaceConfig;
  private state: GameState = 'title';
  private paused = false;
  private cdTimer = 0;
  private lastBeep = -1;
  private raceTime = 0;
  private finishTimer = 0;
  private resultsDispatched = false;
  private camMode = 0;
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private shake = 0;
  private orbit = 0;
  private bannerTimer = 0;
  private subBannerTimer = 0;
  private bannerText = '';
  private subBannerText = '';

  // Input states
  private keys: Record<string, boolean> = {};
  public touchKeys = {
    left: false,
    right: false,
    gas: false,
    brake: false,
    drift: false,
    nitro: false,
  };
  private gpPauseHeld = false;

  // Scratch vectors (zero GC in hot loop)
  private readonly _vTargetPos = new THREE.Vector3();
  private readonly _vLookTarget = new THREE.Vector3();
  private rafId = 0;
  private lastFrameMs = 0;
  private hudThrottle = 0;
  private telemetryThrottle = 0;
  private disposed = false;

  // Minimap offscreen cache
  private mapBaseCanvas = document.createElement('canvas');

  constructor(
    container: HTMLElement,
    initialConfig: EngineRaceConfig,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.config = initialConfig;
    this.callbacks = callbacks;
    this.ghostRecord = initialConfig.ghostRecord;
    this.ghostEnabled = initialConfig.ghostEnabled;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;

    // Detect software GL (SwiftShader / llvmpipe) to keep rendering fluid
    try {
      const gl = this.renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const gpuName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
      this.isSoftwareGl = /SwiftShader|llvmpipe|Software/i.test(gpuName);
    } catch {
      this.isSoftwareGl = false;
    }

    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75)
    );
    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x8fd0ee, 240, 1100);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envTarget.texture;
    pmrem.dispose();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(62, w / Math.max(1, h), 0.5, 3000);

    this.hemi = new THREE.HemisphereLight(0xd4eeff, 0x3b5842, 0.95);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff0d0, 1.15);
    this.sun.position.set(160, 220, 90);
    if (!this.isSoftwareGl) {
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(1024, 1024);
      this.sun.shadow.camera.near = 20;
      this.sun.shadow.camera.far = 520;
      const d = 140;
      this.sun.shadow.camera.left = -d;
      this.sun.shadow.camera.right = d;
      this.sun.shadow.camera.top = d;
      this.sun.shadow.camera.bottom = -d;
      this.sun.shadow.bias = -0.0005;
    }
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.contactShadowTex = createContactShadowTexture();
    this.softParticleTex = createSoftParticleTexture();

    // FX point cloud
    const fxCount = 220;
    const fxPos = new Float32Array(fxCount * 3);
    const fxCol = new Float32Array(fxCount * 3);
    for (let i = 0; i < fxCount; i++) {
      fxPos[i * 3 + 1] = -1000;
      this.fxDots.push({ life: 0, maxLife: 0.6, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
    }
    const fxGeo = new THREE.BufferGeometry();
    fxGeo.setAttribute('position', new THREE.BufferAttribute(fxPos, 3));
    fxGeo.setAttribute('color', new THREE.BufferAttribute(fxCol, 3));
    this.fxPoints = new THREE.Points(
      fxGeo,
      new THREE.PointsMaterial({
        size: 2.3,
        map: this.softParticleTex,
        transparent: true,
        opacity: 0.68,
        vertexColors: true,
        depthWrite: false,
        sizeAttenuation: true,
      })
    );
    this.fxPoints.frustumCulled = false;
    this.scene.add(this.fxPoints);

    // Rain particle cloud
    const rCount = 420;
    const rPos = new Float32Array(rCount * 3);
    for (let i = 0; i < rCount; i++) {
      const drop = {
        x: (Math.random() - 0.5) * 86,
        y: Math.random() * 34 + 3,
        z: (Math.random() - 0.5) * 86,
      };
      this.rainDrops.push(drop);
      rPos[i * 3] = drop.x;
      rPos[i * 3 + 1] = drop.y;
      rPos[i * 3 + 2] = drop.z;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
    this.rainPoints = new THREE.Points(
      rGeo,
      new THREE.PointsMaterial({
        color: 0xc2f2fa,
        size: 0.22,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      })
    );
    this.rainPoints.frustumCulled = false;
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);

    // 3D Showroom stage (reuses primary WebGL context — crisp PBR reflections!)
    this.showroomGroup = this.buildShowroomStage();
    this.scene.add(this.showroomGroup);

    // Build track + grid + lighting
    this.rebuildWorld(initialConfig.trackId, initialConfig.reverse);
    this.applyAtmosphere(initialConfig.lighting, initialConfig.weather);
    this.setupGrid(initialConfig);

    // Bind events
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  private buildShowroomStage(): THREE.Group {
    const grp = new THREE.Group();
    grp.position.set(0, SHOWROOM_STAGE_Y, 0);

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(16, 16, 0.6, 48),
      new THREE.MeshStandardMaterial({
        color: 0x0b1524,
        metalness: 0.55,
        roughness: 0.35,
      })
    );
    floor.position.y = -0.3;
    floor.receiveShadow = true;
    grp.add(floor);

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.5, 0.26, 48),
      new THREE.MeshStandardMaterial({
        color: 0x122236,
        metalness: 0.72,
        roughness: 0.22,
      })
    );
    plinth.position.y = 0.08;
    plinth.receiveShadow = true;
    grp.add(plinth);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(4.36, 0.065, 8, 64),
      new THREE.MeshBasicMaterial({ color: 0x22e3d2 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.21;
    grp.add(ring);

    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(6.8, 0.04, 8, 64),
      new THREE.MeshBasicMaterial({ color: 0x1b455e, transparent: true, opacity: 0.65 })
    );
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = 0.05;
    grp.add(outerRing);

    // Overhead studio ring light
    const lightRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.6, 0.12, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0xdffbff })
    );
    lightRing.rotation.x = Math.PI / 2;
    lightRing.position.y = 6.2;
    grp.add(lightRing);

    const key = new THREE.PointLight(0xeefaff, 65, 36, 1.5);
    key.position.set(4.5, 5.2, 5.5);
    grp.add(key);

    const rim = new THREE.PointLight(0x22e3d2, 42, 32, 1.5);
    rim.position.set(-5.2, 3.2, -5.0);
    grp.add(rim);

    grp.visible = false;
    return grp;
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
    if (canvas && this.world) {
      this.paintMinimapBase();
    }
  }

  private paintMinimapBase(): void {
    if (!this.world || !this.minimapCanvas) return;
    const W = this.minimapCanvas.width;
    const H = this.minimapCanvas.height;
    this.mapBaseCanvas.width = W;
    this.mapBaseCanvas.height = H;
    const g = this.mapBaseCanvas.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, W, H);

    g.lineWidth = 8;
    g.strokeStyle = 'rgba(13, 28, 52, 0.9)';
    g.lineJoin = 'round';
    g.beginPath();
    this.world.C.forEach((p, i) => {
      const [qx, qy] = this.world!.minimapTransform(p.x, p.z, W);
      if (i === 0) g.moveTo(qx, qy);
      else g.lineTo(qx, qy);
    });
    g.closePath();
    g.stroke();

    g.lineWidth = 2.6;
    g.strokeStyle = '#22e3d2';
    g.stroke();

    const [sx, sy] = this.world.minimapTransform(this.world.C[0].x, this.world.C[0].z, W);
    g.fillStyle = '#ffffff';
    g.fillRect(sx - 4, sy - 4, 8, 8);
  }

  public rebuildWorld(trackId: TrackId, reverse: boolean): void {
    this.config.trackId = trackId;
    this.config.reverse = reverse;

    if (this.world) {
      this.scene.remove(this.world.group);
      this.world.dispose();
      this.world = null;
    }

    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy() || 4);
    this.world = buildTrackWorld(trackId, reverse, maxAniso);
    this.scene.add(this.world.group);

    this.applyAtmosphere(this.config.lighting, this.config.weather);
    this.paintMinimapBase();
  }

  public applyAtmosphere(lighting: LightingPreset, weather: WeatherPreset): void {
    this.config.lighting = lighting;
    this.config.weather = weather;

    if (this.skyTex) this.skyTex.dispose();
    this.skyTex = createSkyGradientTexture(this.config.trackId, lighting);
    this.scene.background = this.skyTex;

    const baseFogHex =
      lighting === 'night'
        ? 0x102235
        : lighting === 'day'
          ? 0xa4d6e8
          : this.config.trackId === 'canyon'
            ? 0xd9a172
            : this.config.trackId === 'jungle'
              ? 0x76a887
              : this.config.trackId === 'city'
                ? 0x22324c
                : 0x90b6bf;

    const fog = this.scene.fog as THREE.Fog;
    if (weather === 'fog') {
      fog.near = 85;
      fog.far = 520;
      fog.color.setHex(lighting === 'night' ? 0x132436 : 0x859da3);
    } else if (weather === 'rain') {
      fog.near = 155;
      fog.far = 760;
      fog.color.setHex(lighting === 'night' ? 0x102233 : 0x627c88);
    } else {
      fog.near = 250;
      fog.far = 1150;
      fog.color.setHex(baseFogHex);
    }

    this.sun.color.setHex(
      lighting === 'night' ? 0x7cb9ff : lighting === 'day' ? 0xffffff : 0xffcd94
    );
    this.sun.intensity = lighting === 'night' ? 0.55 : lighting === 'day' ? 1.35 : 1.15;
    this.hemi.intensity = lighting === 'night' ? 0.45 : lighting === 'day' ? 1.15 : 0.88;
    this.renderer.toneMappingExposure = lighting === 'night' ? 1.28 : 1.14;

    const nightMode = lighting === 'night' || this.config.trackId === 'city';
    for (const r of this.racers) {
      r.rig.headBeams.visible = nightMode && !this.showroomActive;
    }
  }

  public setShowroomMode(
    active: boolean,
    carIndex?: number,
    custom?: CarCustomization
  ): void {
    this.showroomActive = active;
    this.showroomGroup.visible = active;
    if (typeof carIndex === 'number') this.showroomCarIndex = carIndex;
    if (custom) this.showroomCustom = cleanCustomization(custom);
    if (active) {
      this.refreshShowroomCar();
    }
  }

  public updateShowroomCar(carIndex: number, custom: CarCustomization): void {
    this.showroomCarIndex = carIndex;
    this.showroomCustom = cleanCustomization(custom);
    if (this.showroomActive) {
      this.refreshShowroomCar();
    }
  }

  private refreshShowroomCar(): void {
    if (this.showroomCarRig) {
      this.showroomGroup.remove(this.showroomCarRig.root);
      disposeObject3D(this.showroomCarRig.root);
      this.showroomCarRig = null;
    }
    this.showroomCarRig = buildCarRig(
      this.showroomCarIndex,
      this.showroomCustom,
      this.contactShadowTex,
      !this.isSoftwareGl
    );
    this.showroomCarRig.root.position.set(0, 0.21, 0);
    this.showroomCarRig.root.rotation.y = this.showroomAngle;
    this.showroomCarRig.headMat.emissiveIntensity = 1.4;
    this.showroomGroup.add(this.showroomCarRig.root);
  }

  public setShowroomPreset(preset: 'angle' | 'front' | 'side' | 'rear' | 'auto'): void {
    if (preset === 'auto') {
      this.showroomAutoRotate = !this.showroomAutoRotate;
      return;
    }
    this.showroomAutoRotate = false;
    const map: Record<'angle' | 'front' | 'side' | 'rear', number> = {
      angle: -0.58,
      front: 0,
      side: Math.PI / 2,
      rear: Math.PI,
    };
    this.showroomTargetAngle = map[preset];
    this.showroomAngle = this.showroomTargetAngle;
  }

  public dragShowroom(deltaX: number): void {
    this.showroomAutoRotate = false;
    this.showroomAngle += deltaX * 0.011;
    this.showroomTargetAngle = this.showroomAngle;
  }

  public zoomShowroom(deltaY: number): void {
    this.showroomZoom = Math.max(0.74, Math.min(1.42, this.showroomZoom + (deltaY > 0 ? -0.07 : 0.07)));
  }

  private clearGrid(): void {
    for (const r of this.racers) {
      this.scene.remove(r.rig.root);
      disposeObject3D(r.rig.root);
    }
    this.racers = [];
    this.player = null;

    for (const p of this.pickups) {
      this.scene.remove(p.mesh);
      disposeObject3D(p.mesh);
    }
    this.pickups = [];

    if (this.ghostGroup) {
      this.scene.remove(this.ghostGroup);
      disposeObject3D(this.ghostGroup);
      this.ghostGroup = null;
    }
  }

  private resetPickups(): void {
    if (!this.world || this.config.mode === 'multiplayer') return;
    const N = TRACK_SEGMENTS;
    for (let k = 0; k < 18; k++) {
      const id = Math.floor(((k + 0.68) * N) / 18) % N;
      const off = ((k % 3) - 1) * 5.8;
      const c = this.world.C[id];
      const n = this.world.NR[id];
      const x = c.x + n.x * off;
      const z = c.z + n.z * off;
      const y = c.y + 1.8;
      const credit = k % 4 === 0 && this.config.mode !== 'freedrive';

      const g = new THREE.Group();
      g.position.set(x, y, z);
      const col = credit ? 0xffc75f : 0x22e3d2;
      const mat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.9,
        roughness: 0.25,
      });
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(1.0, 0), mat);
      g.add(gem);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.09, 6, 28), mat);
      g.add(ring);
      const pad = new THREE.Mesh(
        new THREE.CircleGeometry(2.0, 24),
        new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = -1.72;
      g.add(pad);

      this.scene.add(g);
      this.pickups.push({
        mesh: g,
        gem,
        ring,
        credit,
        x,
        y,
        z,
        respawn: 0,
        active: true,
        seed: k,
      });
    }
  }

  public setupGrid(config: EngineRaceConfig): void {
    this.config = config;
    if (!this.world) return;
    if (this.world.trackId !== config.trackId || this.world.reverse !== config.reverse) {
      this.rebuildWorld(config.trackId, config.reverse);
    } else {
      this.applyAtmosphere(config.lighting, config.weather);
    }

    this.clearGrid();
    this.resetPickups();
    this.ghostRecord = config.ghostRecord;
    this.ghostEnabled = config.ghostEnabled;

    const N = TRACK_SEGMENTS;
    const C = this.world.C;
    const T = this.world.T;
    const NR = this.world.NR;

    type SlotSeed = {
      id: string;
      name: string;
      carIndex: number;
      custom: CarCustomization;
      isPlayer: boolean;
      isAI: boolean;
      remote: boolean;
      tune: TuneMap;
      damage: number;
    };

    const roster: SlotSeed[] = [];
    if (config.mode === 'multiplayer' && config.multiplayerRoster) {
      const mp = config.multiplayerRoster;
      for (const m of mp.members) {
        const isMe = m.id === mp.myId;
        roster.push({
          id: m.id,
          name: m.name,
          carIndex: m.carIndex,
          custom: cleanCustomization(m.custom),
          isPlayer: isMe,
          isAI: false,
          remote: !isMe,
          tune: defaultTuneMap(),
          damage: 0,
        });
      }
      const scaleTuneForAi = (slotRank: number): TuneMap => {
        const factor = 0.65 + slotRank * 0.1;
        const t = defaultTuneMap();
        for (const k of Object.keys(t) as (keyof TuneMap)[]) {
          t[k] = Math.max(0, Math.min(3, Math.round((config.playerTune[k] || 0) * factor)));
        }
        return t;
      };

      if (mp.fillAI) {
        let aiSlot = 0;
        while (roster.length < 6) {
          const ci = (config.playerCarIndex + aiSlot + 1) % CARS.length;
          roster.push({
            id: `ai_${aiSlot}`,
            name: AI_NAMES[aiSlot % AI_NAMES.length],
            carIndex: ci,
            custom: cleanCustomization({ paint: (aiSlot + 2) % PAINT_PALETTE.length }),
            isPlayer: false,
            isAI: true,
            remote: false,
            tune: scaleTuneForAi(aiSlot),
            damage: 0,
          });
          aiSlot++;
        }
      }
    } else if (config.mode === 'timetrial' || config.mode === 'freedrive') {
      roster.push({
        id: 'player',
        name: config.playerName,
        carIndex: config.playerCarIndex,
        custom: cleanCustomization(config.playerCustom),
        isPlayer: true,
        isAI: false,
        remote: false,
        tune: config.playerTune,
        damage: config.playerDamage,
      });
    } else {
      // 5 adaptive AI opponents + player starting P6 (grid slot 5)
      const scaleTuneForAi = (slotRank: number): TuneMap => {
        const factor = 0.65 + slotRank * 0.1;
        const t = defaultTuneMap();
        for (const k of Object.keys(t) as (keyof TuneMap)[]) {
          t[k] = Math.max(0, Math.min(3, Math.round((config.playerTune[k] || 0) * factor)));
        }
        return t;
      };
      for (let k = 0; k < 5; k++) {
        const ci = (config.playerCarIndex + k + 1) % CARS.length;
        roster.push({
          id: `ai_${k}`,
          name: AI_NAMES[k],
          carIndex: ci,
          custom: cleanCustomization({ paint: (k + 1) % PAINT_PALETTE.length }),
          isPlayer: false,
          isAI: true,
          remote: false,
          tune: scaleTuneForAi(k),
          damage: 0,
        });
      }
      roster.push({
        id: 'player',
        name: config.playerName,
        carIndex: config.playerCarIndex,
        custom: cleanCustomization(config.playerCustom),
        isPlayer: true,
        isAI: false,
        remote: false,
        tune: config.playerTune,
        damage: config.playerDamage,
      });
    }

    const nightMode = config.lighting === 'night' || config.trackId === 'city';

    roster.forEach((slot, k) => {
      const back = Math.floor(k / 2) * 3 + 2;
      const gi = (N - back) % N;
      const lat = (k % 2 ? 1 : -1) * 4.6;
      const x = C[gi].x + NR[gi].x * lat;
      const y = C[gi].y;
      const z = C[gi].z + NR[gi].z * lat;
      const h = Math.atan2(T[gi].x, T[gi].z);

      const spec = computeTunedSpec(CARS[slot.carIndex], slot.tune);
      const rig = buildCarRig(
        slot.carIndex,
        slot.custom,
        this.contactShadowTex,
        !this.isSoftwareGl
      );
      rig.root.position.set(x, y, z);
      rig.root.rotation.y = h;
      rig.headBeams.visible = nightMode;
      if (!slot.isPlayer) {
        rig.root.add(buildDriverTag(slot.name));
      }
      this.scene.add(rig.root);

      const racer: RacerState = {
        id: slot.id,
        name: slot.name,
        carIndex: slot.carIndex,
        isPlayer: slot.isPlayer,
        isAI: slot.isAI,
        remote: slot.remote,
        dropped: false,
        spec,
        rig,
        x,
        y,
        z,
        h,
        pitch: 0,
        bank: this.world?.banks[gi] ?? 0,
        surface: this.world?.segSurface[gi] ?? 'tarmac',
        surfaceLabel: this.world?.segSurfaceLabel[gi] ?? 'Tarmac',
        surfaceGripMult: this.world?.segGrip[gi] ?? 1,
        surfaceSpeedMult: this.world?.segSpeed[gi] ?? 1,
        lastBoostPad: -1,
        vx: 0,
        vz: 0,
        vf: 0,
        vl: 0,
        steerS: 0,
        idx: gi,
        u: -back,
        maxU: -back,
        maxFine: -back,
        lat,
        off: false,
        wrongWay: false,
        laps: 0,
        nextGate: 1,
        cpShown: 0,
        lapStart: 0,
        best: Infinity,
        lapTimes: [],
        finished: false,
        finishTime: null,
        top: 0,
        nitro: spec.nitroCapacity,
        nitroOn: false,
        drifting: false,
        driftScore: 0,
        chain: 0,
        drafting: false,
        braking: false,
        reversing: false,
        damage: slot.damage,
        pickupBonus: 0,
        jumpTimer: 0,
        jumpDuration: 0.88,
        jumpPeak: 0,
        jumpHeight: 0,
        jumpCooldown: 0,
        lastRamp: -1,
        stuck: 0,
        skill: 0.97 + k * 0.022,
        aiRubber: 1,
        aiDriftCooldown: 0,
        laneBase: (k % 2 ? 1 : -1) * 4.5,
        lane: (k % 2 ? 1 : -1) * 4.5,
      };
      this.racers.push(racer);
      if (slot.isPlayer) this.player = racer;
    });

    if (config.mode === 'timetrial' && this.ghostRecord && this.ghostRecord.samples.length > 0) {
      this.ghostGroup = buildGhostCar(this.ghostRecord.carIndex);
      this.ghostGroup.visible = false;
      this.scene.add(this.ghostGroup);
    }

    if (this.player) {
      const fx = Math.sin(this.player.h);
      const fz = Math.cos(this.player.h);
      this.camPos.set(
        this.player.x - fx * 12,
        this.player.y + 4.8,
        this.player.z - fz * 12
      );
      this.camLook.set(this.player.x + fx * 10, this.player.y + 1.5, this.player.z + fz * 10);
    }
  }

  public startRace(config: EngineRaceConfig): void {
    this.showroomActive = false;
    this.showroomGroup.visible = false;
    this.resultsDispatched = false;
    this.paused = false;
    this.sound.init();
    this.setupGrid(config);

    this.ghostRecording = [];
    this.ghostSampleTimer = 0;
    if (config.mode === 'timetrial' && this.player) {
      this.ghostRecording.push({
        t: 0,
        x: this.player.x,
        y: this.player.y,
        z: this.player.z,
        h: this.player.h,
        progress: this.player.maxFine,
      });
    }

    this.raceTime = 0;
    this.finishTimer = 0;
    this.lastBeep = -1;
    this.camMode = 0;

    if (config.mode === 'freedrive') {
      this.state = 'racing';
      this.cdTimer = 3;
      this.showBanner('FREE DRIVE', `${this.world?.trackId.toUpperCase()} CIRCUIT`);
    } else {
      this.state = 'countdown';
      this.cdTimer = 0;
    }
    this.emitHud();
  }

  public returnToTitle(config: EngineRaceConfig): void {
    this.paused = false;
    this.state = 'title';
    this.showroomActive = false;
    this.showroomGroup.visible = false;
    this.setupGrid(config);
    this.emitHud();
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    if (p) {
      for (const k in this.keys) this.keys[k] = false;
      for (const k of Object.keys(this.touchKeys) as (keyof typeof this.touchKeys)[]) {
        this.touchKeys[k] = false;
      }
    }
    this.emitHud();
  }

  public toggleMute(): boolean {
    const next = !this.sound.muted;
    this.sound.setMuted(next);
    this.emitHud();
    return next;
  }

  public setMuted(m: boolean): void {
    this.sound.setMuted(m);
  }

  public cycleCamera(): number {
    this.camMode = (this.camMode + 1) % 3;
    this.showBanner('', ['CHASE CAM', 'FAR CHASE CAM', 'HOOD CAM'][this.camMode]);
    return this.camMode;
  }

  public toggleGhost(): boolean {
    this.ghostEnabled = !this.ghostEnabled;
    if (this.ghostGroup) {
      this.ghostGroup.visible =
        this.ghostEnabled &&
        this.config.mode === 'timetrial' &&
        (this.state === 'racing' || this.state === 'countdown');
    }
    this.showBanner('', `GHOST: ${this.ghostEnabled ? 'ON' : 'OFF'}`);
    return this.ghostEnabled;
  }

  public resetPlayerToTrack(): void {
    if (!this.player || !this.world || this.state !== 'racing') return;
    const i = this.player.idx;
    this.player.x = this.world.C[i].x;
    this.player.y = this.world.C[i].y;
    this.player.z = this.world.C[i].z;
    this.player.h = Math.atan2(this.world.T[i].x, this.world.T[i].z);
    this.player.vx = 0;
    this.player.vz = 0;
    this.player.vf = 0;
    this.player.vl = 0;
    this.player.stuck = 0;
    this.showBanner('', 'RESET TO TRACK');
  }

  public applyRemoteTelemetry(
    id: string,
    payload: {
      x: number;
      y: number;
      z: number;
      h: number;
      vf: number;
      laps: number;
      maxFine: number;
      nitroOn: boolean;
      drifting: boolean;
      finished: boolean;
      finishTime: number | null;
      best: number;
      top: number;
      driftScore: number;
    }
  ): void {
    const r = this.racers.find((it) => it.id === id);
    if (!r || !r.remote) return;
    r.rx = payload.x;
    r.ry = payload.y;
    r.rz = payload.z;
    r.rh = payload.h;
    r.rvf = payload.vf;
    r.laps = payload.laps;
    r.maxFine = payload.maxFine;
    r.rnitro = payload.nitroOn;
    r.rdrift = payload.drifting;
    r.finished = payload.finished;
    r.finishTime = payload.finishTime;
    r.best = payload.best;
    r.top = payload.top;
    r.driftScore = payload.driftScore;
  }

  public markRemoteDropped(id: string): void {
    const r = this.racers.find((it) => it.id === id);
    if (r) {
      r.dropped = true;
      r.rig.root.visible = false;
    }
  }

  public showBanner(title: string, sub = ''): void {
    if (title) {
      this.bannerText = title;
      this.bannerTimer = 1.5;
    }
    if (sub) {
      this.subBannerText = sub;
      this.subBannerTimer = 1.4;
    }
    this.callbacks.onBanner(this.bannerText, this.subBannerText);
  }

  private getPlayerInputs(): ControlInputs {
    let gp: Gamepad | null = null;
    try {
      if (navigator.getGamepads) {
        gp = Array.from(navigator.getGamepads() || []).find((g) => g && g.connected) || null;
      }
    } catch {
      gp = null;
    }

    const pauseBtn = !!(gp && gp.buttons && gp.buttons[9] && gp.buttons[9].pressed);
    if (pauseBtn && !this.gpPauseHeld && (this.state === 'racing' || this.state === 'countdown')) {
      this.setPaused(!this.paused);
    }
    this.gpPauseHeld = pauseBtn;

    if (this.paused) {
      return { thr: 0, brk: 0, steer: 0, drift: false, nitro: false };
    }

    const btnVal = (idx: number) => (gp && gp.buttons && gp.buttons[idx] ? gp.buttons[idx].value : 0);
    const axis0 = gp && gp.axes && gp.axes.length ? gp.axes[0] : 0;

    const kbSteer =
      (this.keys['KeyA'] || this.keys['ArrowLeft'] || this.touchKeys.left ? 1 : 0) -
      (this.keys['KeyD'] || this.keys['ArrowRight'] || this.touchKeys.right ? 1 : 0);

    return {
      thr: Math.max(
        this.keys['KeyW'] || this.keys['ArrowUp'] || this.touchKeys.gas ? 1 : 0,
        btnVal(7)
      ),
      brk: Math.max(
        this.keys['KeyS'] || this.keys['ArrowDown'] || this.touchKeys.brake ? 1 : 0,
        btnVal(6)
      ),
      steer:
        Math.abs(kbSteer) > 0
          ? kbSteer
          : Math.abs(axis0) > 0.14
            ? -axis0
            : 0,
      drift: !!(this.keys['Space'] || this.touchKeys.drift || btnVal(0) > 0.5),
      nitro: !!(
        this.keys['ShiftLeft'] ||
        this.keys['ShiftRight'] ||
        this.touchKeys.nitro ||
        btnVal(1) > 0.5
      ),
    };
  }

  private tick = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.tick);

    const dt = Math.min((now - this.lastFrameMs) / 1000, 0.05);
    this.lastFrameMs = now;

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) this.bannerText = '';
    }
    if (this.subBannerTimer > 0) {
      this.subBannerTimer = Math.max(0, this.subBannerTimer - dt);
      if (this.subBannerTimer === 0) this.subBannerText = '';
    }

    // Animated tropical surf
    if (this.world && this.world.surfWaves.length > 0) {
      for (const w of this.world.surfWaves) {
        w.position.x =
          (w.userData.baseX as number) + Math.sin(now * 0.0012 + (w.userData.phase as number)) * 7.5;
      }
    }

    // Showroom camera mode
    if (this.showroomActive) {
      this.sound.updateEngine({
        active: false,
        idleOnly: false,
        speedRatio: 0,
        drifting: false,
        offTrack: false,
        nitroOn: false,
      });
      if (this.showroomAutoRotate) {
        this.showroomAngle += dt * 0.42;
      }
      if (this.showroomCarRig) {
        this.showroomCarRig.root.rotation.y = this.showroomAngle;
        this.showroomCarRig.underglowMat.opacity =
          (this.showroomCustom.underglow > 0 ? 0.28 : 0.12) + Math.sin(now * 0.004) * 0.04;
      }
      const dist = 7.4 / this.showroomZoom;
      this.camera.position.set(0, SHOWROOM_STAGE_Y + 2.35 / this.showroomZoom, dist);
      this.camera.lookAt(0, SHOWROOM_STAGE_Y + 0.88, 0);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // Title attract mode
    if (this.state === 'title' && this.world) {
      this.sound.updateEngine({
        active: false,
        idleOnly: false,
        speedRatio: 0,
        drifting: false,
        offTrack: false,
        nitroOn: false,
      });
      this.orbit += dt * 0.16;
      const focus = this.player || this.racers[0];
      const fx = focus ? focus.x : this.world.C[0].x;
      const fy = focus ? focus.y : this.world.C[0].y;
      const fz = focus ? focus.z : this.world.C[0].z;
      this.camera.position.set(
        fx + Math.cos(this.orbit) * 28,
        fy + 9.5,
        fz + Math.sin(this.orbit) * 28
      );
      this.camera.lookAt(fx, fy + 1.5, fz);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    const freezeSim = this.paused && this.config.mode !== 'multiplayer';

    // Countdown sequence
    if (this.state === 'countdown' && !freezeSim) {
      this.cdTimer += dt;
      const step = Math.floor(this.cdTimer);
      if (step !== this.lastBeep && step < 3) {
        this.lastBeep = step;
        this.sound.tone(440, 0.14, 'triangle', 0.12);
      }
      if (this.cdTimer >= 3) {
        this.state = 'racing';
        this.sound.tone(880, 0.28, 'triangle', 0.16);
        this.showBanner('GO!', 'RACE ON');
      }
    }

    // Active racing simulation
    if ((this.state === 'racing' || this.state === 'finished') && !freezeSim && this.world) {
      this.raceTime += dt;
      const isMp = this.config.mode === 'multiplayer';
      const isFreeDrive = this.config.mode === 'freedrive';

      for (const r of this.racers) {
        if (r.dropped) continue;

        if (r.remote) {
          // Smooth dead-reckoning interpolation for multiplayer peers
          if (r.rx !== undefined && r.rz !== undefined && r.rh !== undefined) {
            const blend = Math.min(1, dt * 13);
            r.x += (r.rx - r.x) * blend;
            r.y += ((r.ry ?? r.y) - r.y) * blend;
            r.z += (r.rz - r.z) * blend;
            r.h += wrapAngle(r.rh - r.h) * blend;
            r.vf = r.rvf ?? r.vf;
            r.nitroOn = !!r.rnitro;
            r.drifting = !!r.rdrift;
          }
          continue;
        }

        const inp: ControlInputs =
          r.isPlayer && !r.finished
            ? this.getPlayerInputs()
            : computeAiInputs(r, this.world, this.racers, this.player, dt);

        const stepEv = stepCar(
          r,
          inp,
          dt,
          this.config.weather,
          isMp,
          this.racers,
          (target, amt) => {
            target.damage = Math.min(100, target.damage + Math.max(0, amt));
          }
        );

        const locEv = locateRacer(r, this.world, isMp, (target, amt) => {
          target.damage = Math.min(100, target.damage + Math.max(0, amt));
        });

        if (r.isPlayer) {
          if (stepEv.driftBanked > 0) {
            this.showBanner('', `DRIFT +${stepEv.driftBanked}`);
          }
          if (locEv.boostPadHit) {
            this.showBanner('', 'BOOST PAD!');
            this.sound.tone(740, 0.15, 'sawtooth', 0.08);
          }
          if (locEv.rampLaunched) {
            this.showBanner('', 'AIRBORNE!');
            this.sound.tone(540, 0.14, 'sine', 0.08);
          }
          if (locEv.wallImpact > 0) {
            this.shake = Math.min(1, Math.max(this.shake, locEv.wallImpact));
            this.sound.impact(locEv.wallImpact);
          }
        }

        if (!r.finished) {
          const lapEvents = evaluateLapLogic(r, this.raceTime, this.config.totalLaps, isFreeDrive);
          if (r.isPlayer) {
            for (const le of lapEvents) {
              if (le.type === 'checkpoint') {
                this.showBanner('', `SECTOR ${le.sector} / 3`);
                this.sound.tone(660, 0.09, 'triangle', 0.09);
              } else if (le.type === 'lap') {
                this.showBanner(
                  `LAP ${le.lapNumber} / ${this.config.totalLaps}`,
                  le.isBest ? 'NEW BEST LAP' : ''
                );
                this.sound.tone(740, 0.14, 'triangle', 0.11);
              } else if (le.type === 'finish') {
                this.state = 'finished';
                this.finishTimer = 0;
                this.showBanner('FINISH!', 'CHECKERED FLAG');
                this.sound.tone(880, 0.45, 'triangle', 0.16);
              }
            }
          }
        }
      }

      const bump = resolveCarCollisions(this.racers, isMp, (target, amt) => {
        target.damage = Math.min(100, target.damage + Math.max(0, amt));
      });
      if (bump > 0) {
        this.shake = Math.max(this.shake, bump);
        this.sound.impact(bump);
      }

      // Update pickups
      this.updatePickups(dt);

      // Record Time Trial ghost samples
      if (
        this.config.mode === 'timetrial' &&
        this.player &&
        !this.player.finished &&
        this.state === 'racing'
      ) {
        this.ghostSampleTimer += dt;
        if (this.ghostSampleTimer >= 0.05) {
          this.ghostSampleTimer -= 0.05;
          this.ghostRecording.push({
            t: this.raceTime,
            x: this.player.x,
            y: this.player.y,
            z: this.player.z,
            h: this.player.h,
            progress: this.player.maxFine,
          });
        }
      }

      // Multiplayer telemetry broadcast at ~20Hz
      if (isMp && this.player && this.callbacks.onTelemetrySend) {
        this.telemetryThrottle += dt;
        if (this.telemetryThrottle >= 0.05) {
          this.telemetryThrottle = 0;
          this.callbacks.onTelemetrySend({
            x: this.player.x,
            y: this.player.y,
            z: this.player.z,
            h: this.player.h,
            vf: this.player.vf,
            laps: this.player.laps,
            maxFine: this.player.maxFine,
            nitroOn: this.player.nitroOn,
            drifting: this.player.drifting,
            finished: this.player.finished,
            finishTime: this.player.finishTime,
            best: this.player.best,
            top: this.player.top,
            driftScore: this.player.driftScore,
          });
        }
      }

      if (this.state === 'finished') {
        this.finishTimer += dt;
        if (this.finishTimer >= 1.5 && !this.resultsDispatched) {
          this.resultsDispatched = true;
          this.dispatchResults();
        }
      }
    }

    // Update ghost car
    if (this.ghostGroup && this.config.mode === 'timetrial' && this.ghostRecord) {
      const showGhost =
        this.ghostEnabled && (this.state === 'racing' || this.state === 'countdown');
      this.ghostGroup.visible = showGhost;
      if (showGhost) {
        const gSample = sampleGhostAt(this.ghostRecord.samples, this.raceTime);
        if (gSample) {
          this.ghostGroup.position.set(gSample.x, gSample.y, gSample.z);
          this.ghostGroup.rotation.y = gSample.h;
        }
      }
    }

    // Update all car meshes + wheel spin/steering + brake/reverse/flame lighting
    for (const r of this.racers) {
      const m = r.rig;
      m.root.position.set(r.x, r.y + r.jumpHeight, r.z);
      m.root.rotation.y = r.h;

      const driftAngle = r.drifting ? r.steerS * -0.22 : 0;
      m.inner.rotation.order = 'YXZ';
      m.inner.rotation.y = driftAngle;
      m.inner.rotation.x = r.pitch * -0.85 + (r.jumpTimer > 0 ? -0.14 : 0);
      m.inner.rotation.z =
        (r.bank || 0) - r.steerS * 0.032 * Math.min(1, Math.abs(r.vf) / 40);

      // Anchor shadow to track surface even when airborne
      m.shadow.position.y = 0.05 - r.jumpHeight;
      const shadowScale = Math.max(0.55, 1 - r.jumpHeight * 0.14);
      m.shadow.scale.set(shadowScale, shadowScale, 1);

      // Wheel rotation & steering
      const spinDelta = r.vf * dt * 2.1;
      for (const w of m.wheels) {
        if (w.front) {
          w.pivot.rotation.y = r.steerS * 0.42;
        }
        w.tyre.rotation.x += spinDelta;
        w.rim.rotation.x += spinDelta;
        w.spoke.rotation.x += spinDelta;
      }

      // Nitro flame + lights
      m.flame.visible = r.nitroOn;
      if (r.nitroOn) {
        m.flame.scale.set(1, 0.85 + Math.random() * 0.45, 1);
      }
      m.tailMat.emissiveIntensity = r.braking ? 3.2 : 1.05;
      m.reverseMat.visible = r.reversing;
      m.underglowMat.opacity = r.nitroOn ? 0.34 : 0.14;
    }

    // FX particles & rain
    this.tickParticles(dt);
    this.tickRain(dt);

    // Update sun shadow camera center near player
    if (this.player && !this.isSoftwareGl) {
      this.sun.position.set(this.player.x + 150, this.player.y + 210, this.player.z + 90);
      this.sun.target.position.set(this.player.x, this.player.y, this.player.z);
    }

    // Audio update
    if (this.player) {
      const active =
        (this.state === 'racing' || this.state === 'finished') && !freezeSim;
      const idleOnly = this.state === 'countdown' && !freezeSim;
      this.sound.updateEngine({
        active,
        idleOnly,
        speedRatio: Math.abs(this.player.vf) / Math.max(1, this.player.spec.max),
        drifting: this.player.drifting,
        offTrack: this.player.off,
        nitroOn: this.player.nitroOn,
      });
    }

    // Chase Camera with exponential damping & speed FOV
    this.updateRaceCamera(dt);

    // Paint dynamic minimap racers
    this.paintMinimap();

    // Emit HUD at ~24Hz
    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.04) {
      this.hudThrottle = 0;
      this.emitHud();
    }

    this.renderer.render(this.scene, this.camera);
  };

  private updateRaceCamera(dt: number): void {
    const p = this.player || this.racers[0];
    if (!p) return;

    const fx = Math.sin(p.h);
    const fz = Math.cos(p.h);

    if (this.camMode === 2) {
      // Hood / Bumper cam
      this.camera.position.set(
        p.x + fx * 1.1,
        p.y + p.jumpHeight + 1.52,
        p.z + fz * 1.1
      );
      this.camera.lookAt(
        p.x + fx * 30,
        p.y + p.jumpHeight + 1.35 + p.pitch * 8,
        p.z + fz * 30
      );
    } else {
      const dist = this.camMode === 0 ? 11.2 : 16.4;
      const height = this.camMode === 0 ? 4.35 : 6.4;
      this._vTargetPos.set(
        p.x - fx * dist,
        p.y + p.jumpHeight * 0.65 + height,
        p.z - fz * dist
      );
      this._vLookTarget.set(
        p.x + fx * 9.5,
        p.y + p.jumpHeight * 0.5 + 1.55,
        p.z + fz * 9.5
      );

      this.camPos.x = THREE.MathUtils.damp(this.camPos.x, this._vTargetPos.x, 9.5, dt);
      this.camPos.y = THREE.MathUtils.damp(this.camPos.y, this._vTargetPos.y, 7.5, dt);
      this.camPos.z = THREE.MathUtils.damp(this.camPos.z, this._vTargetPos.z, 9.5, dt);

      this.camLook.x = THREE.MathUtils.damp(this.camLook.x, this._vLookTarget.x, 12, dt);
      this.camLook.y = THREE.MathUtils.damp(this.camLook.y, this._vLookTarget.y, 10, dt);
      this.camLook.z = THREE.MathUtils.damp(this.camLook.z, this._vLookTarget.z, 12, dt);

      this.camera.position.copy(this.camPos);
      if (this.shake > 0.01) {
        this.camera.position.x += (Math.random() - 0.5) * this.shake * 0.7;
        this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.5;
        this.shake = Math.max(0, this.shake - dt * 3.2);
      }
      this.camera.lookAt(this.camLook);
    }

    const baseFov = this.camMode === 2 ? 72 : 62;
    const targetFov = baseFov + (p.nitroOn ? 11 : Math.min(7, (Math.abs(p.vf) / 85) * 6));
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private updatePickups(dt: number): void {
    const running = this.state === 'racing' || this.state === 'finished';
    for (const p of this.pickups) {
      if (!p.active) {
        if (p.respawn > 0 && running) {
          p.respawn -= dt;
          if (p.respawn <= 0) {
            p.active = true;
            p.mesh.visible = true;
          }
        }
        continue;
      }
      p.gem.rotation.y += dt * 1.9;
      p.ring.rotation.z += dt * 0.9;
      p.mesh.position.y = p.y + Math.sin(this.raceTime * 2.6 + p.seed) * 0.28;

      if (!running || !this.player || this.player.finished) continue;
      const dx = this.player.x - p.x;
      const dz = this.player.z - p.z;
      if (dx * dx + dz * dz < 20) {
        p.active = false;
        p.mesh.visible = false;
        p.respawn = p.credit ? 0 : 16;
        if (p.credit) {
          this.player.pickupBonus += 50;
          this.showBanner('', '+50 BONUS CREDITS');
          this.sound.pickup(true);
        } else {
          const cap = this.player.spec.nitroCapacity || 100;
          this.player.nitro = Math.min(cap, this.player.nitro + 35);
          this.showBanner('', 'NITRO CELL +35');
          this.sound.pickup(false);
        }
      }
    }
  }

  private tickParticles(dt: number): void {
    const pos = this.fxPoints.geometry.attributes.position as THREE.BufferAttribute;
    const col = this.fxPoints.geometry.attributes.color as THREE.BufferAttribute;
    const p = this.player;
    const live = p && (this.state === 'racing' || this.state === 'finished') && !p.finished && !this.paused;

    const looseSurface =
      p && (p.surface === 'dirt' || p.surface === 'sandstone' || p.surface === 'ice');
    if (live && p && (p.nitroOn || p.drifting || p.off || looseSurface) && Math.abs(p.vf) > 8) {
      this.fxAccumulator += dt * (p.nitroOn ? 110 : p.drifting ? 78 : p.off ? 42 : 34);
      const count = Math.min(8, Math.floor(this.fxAccumulator));
      this.fxAccumulator -= count;
      const fx = Math.sin(p.h);
      const fz = Math.cos(p.h);
      const rx = Math.cos(p.h);
      const rz = -Math.sin(p.h);

      for (let n = 0; n < count; n++) {
        const i = this.fxIndex++ % this.fxDots.length;
        const d = this.fxDots[i];
        const side = (Math.random() - 0.5) * 1.8;
        d.x = p.x - fx * 2.6 + rx * side;
        d.z = p.z - fz * 2.6 + rz * side;
        d.y = p.y + (p.nitroOn ? 0.65 : 0.35);
        d.vx = -fx * (p.nitroOn ? 12 : 4) + (Math.random() - 0.5) * 2.2;
        d.vz = -fz * (p.nitroOn ? 12 : 4) + (Math.random() - 0.5) * 2.2;
        d.vy = p.nitroOn ? 0.5 : 1.8 + Math.random() * 2;
        d.life = 0.45 + Math.random() * 0.45;
        d.maxLife = d.life;
        if (p.nitroOn) col.setXYZ(i, 0.25, 0.96, 0.92);
        else if (p.off) col.setXYZ(i, 0.65, 0.46, 0.26);
        else if (p.surface === 'ice') col.setXYZ(i, 0.84, 0.95, 1.0);
        else if (p.surface === 'sandstone') col.setXYZ(i, 0.86, 0.62, 0.36);
        else if (p.surface === 'dirt') col.setXYZ(i, 0.62, 0.44, 0.27);
        else if (p.surface === 'glass') col.setXYZ(i, 0.35, 0.92, 0.92);
        else col.setXYZ(i, 0.78, 0.86, 0.92);
      }
    } else {
      this.fxAccumulator = 0;
    }

    for (let i = 0; i < this.fxDots.length; i++) {
      const d = this.fxDots[i];
      if (d.life > 0) {
        d.life -= dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        d.vy += 0.5 * dt;
        pos.setXYZ(i, d.x, d.y, d.z);
      } else {
        pos.setXYZ(i, 0, -1000, 0);
      }
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }

  private tickRain(dt: number): void {
    const active =
      this.config.weather === 'rain' &&
      (this.state === 'racing' || this.state === 'countdown' || this.state === 'finished');
    this.rainPoints.visible = active;
    if (!active || !this.player) return;

    const attr = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < this.rainDrops.length; i++) {
      const d = this.rainDrops[i];
      d.y -= 50 * dt;
      if (d.y < 0) {
        d.y = 24 + Math.random() * 20;
        d.x = (Math.random() - 0.5) * 76;
        d.z = (Math.random() - 0.5) * 76;
      }
      attr.setXYZ(i, this.player.x + d.x, this.player.y + d.y, this.player.z + d.z);
    }
    attr.needsUpdate = true;
  }

  private paintMinimap(): void {
    if (!this.minimapCanvas || !this.world) return;
    const ctx = this.minimapCanvas.getContext('2d');
    if (!ctx) return;
    const W = this.minimapCanvas.width;
    const H = this.minimapCanvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(this.mapBaseCanvas, 0, 0);

    // Draw ghost marker
    if (this.ghostGroup && this.ghostGroup.visible) {
      const [gx, gy] = this.world.minimapTransform(
        this.ghostGroup.position.x,
        this.ghostGroup.position.z,
        W
      );
      ctx.beginPath();
      ctx.arc(gx, gy, 3.8, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(136, 252, 240, 0.85)';
      ctx.fill();
    }

    // Draw racers
    for (const r of this.racers) {
      if (r.dropped) continue;
      const [rx, ry] = this.world.minimapTransform(r.x, r.z, W);
      ctx.beginPath();
      ctx.arc(rx, ry, r.isPlayer ? 4.8 : 3.2, 0, Math.PI * 2);
      ctx.fillStyle = r.isPlayer ? '#ff9f38' : '#e2e8f0';
      ctx.fill();
      if (r.isPlayer) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  private getSortedStandings(): RacerState[] {
    return [...this.racers]
      .filter((r) => !r.dropped)
      .sort((a, b) => {
        if (a.finished && b.finished) {
          return (a.finishTime || 1e9) - (b.finishTime || 1e9);
        }
        if (a.finished !== b.finished) return a.finished ? -1 : 1;
        return b.maxFine - a.maxFine;
      });
  }

  private emitHud(): void {
    const p = this.player;
    const sorted = this.getSortedStandings();
    const pos = p ? sorted.indexOf(p) + 1 : 1;

    const speedKmh = p ? Math.round(Math.abs(p.vf) * 3.1) : 0;
    let gear = 'N';
    if (p) {
      if (p.reversing || p.vf < -0.5) gear = 'R';
      else if (Math.abs(p.vf) < 1) gear = '1';
      else {
        const gNum = Math.min(6, 1 + Math.floor((Math.abs(p.vf) / Math.max(1, p.spec.max)) * 5.2));
        gear = String(gNum);
      }
    }

    const ratio = p ? Math.abs(p.vf) / Math.max(1, p.spec.max) : 0;
    const rpmRatio = p && (p.reversing || Math.abs(p.vf) > 0.5)
      ? Math.min(1, 0.28 + ((ratio * 5.2) % 1) * 0.72)
      : 0.14;

    let ghostDelta: number | null = null;
    if (
      this.config.mode === 'timetrial' &&
      this.ghostRecord &&
      p &&
      this.state === 'racing'
    ) {
      const gNow = sampleGhostAt(this.ghostRecord.samples, this.raceTime);
      if (gNow) {
        const progressDiff = gNow.progress - p.maxFine;
        const speedRef = Math.max(30, p.vf);
        ghostDelta = (progressDiff * (this.world?.SP || 6)) / speedRef;
      }
    }

    this.callbacks.onHud({
      state: this.state,
      paused: this.paused,
      speedKmh,
      gear,
      rpmRatio,
      position: Math.max(1, pos),
      totalRacers: sorted.length,
      lap: p ? Math.min(this.config.totalLaps, p.laps + 1) : 1,
      totalLaps: this.config.totalLaps,
      raceTime: this.raceTime,
      currentLapTime: p ? Math.max(0, this.raceTime - p.lapStart) : 0,
      bestLapTime: p && Number.isFinite(p.best) ? p.best : -1,
      nitro: p ? p.nitro : 100,
      nitroCapacity: p ? p.spec.nitroCapacity : 100,
      nitroActive: !!p?.nitroOn,
      driftScore: p ? Math.round(p.driftScore) : 0,
      driftChain: p ? Math.round(p.chain) : 0,
      drifting: !!p?.drifting,
      drafting: !!p?.drafting,
      airborne: !!(p && p.jumpHeight > 0.25),
      reversing: !!p?.reversing,
      offTrack: !!p?.off,
      wrongWay: !!p?.wrongWay,
      damage: p ? Math.round(p.damage) : 0,
      countdownStep: Math.max(0, 3 - Math.floor(this.cdTimer)),
      bannerText: this.bannerText,
      subBannerText: this.subBannerText,
      ghostEnabled: this.ghostEnabled,
      ghostHasRecord: !!(this.ghostRecord && this.ghostRecord.samples.length > 0),
      ghostDelta,
      camMode: this.camMode,
      muted: this.sound.muted,
      championshipRound: this.config.championshipRound,
      championshipRoundsTotal: 3,
      surfaceType: p?.surface || this.world?.segSurface[0] || 'tarmac',
      surfaceLabel: p?.surfaceLabel || this.world?.segSurfaceLabel[0] || 'Tarmac',
    });
  }

  private dispatchResults(): void {
    const sorted = this.getSortedStandings();
    const isChamp = this.config.mode === 'championship';

    const entries: RaceResultEntry[] = sorted.map((r, i) => {
      const rank = i + 1;
      const pts = isChamp ? CHAMPIONSHIP_POINTS[i] ?? 2 : undefined;
      const prev = this.config.championshipScores[r.name] || 0;
      const tot = isChamp ? prev + (pts || 0) : undefined;
      return {
        id: r.id,
        name: r.name,
        carName: CARS[r.carIndex].name,
        isPlayer: r.isPlayer,
        isRemote: r.remote,
        rank,
        finishTime: r.finished ? r.finishTime : null,
        bestLap: Number.isFinite(r.best) ? r.best : null,
        topSpeedKmh: Math.round(r.top * 3.1),
        driftScore: Math.round(r.driftScore),
        champRoundPoints: pts,
        champTotalPoints: tot,
      };
    });

    let newGhost: GhostRecord | null = null;
    if (
      this.config.mode === 'timetrial' &&
      this.player &&
      this.player.finished &&
      Number.isFinite(this.player.best) &&
      this.ghostRecording.length > 4
    ) {
      const prevBest = this.ghostRecord?.bestLap ?? Infinity;
      if (this.player.best < prevBest) {
        newGhost = {
          trackId: this.config.trackId,
          reverse: this.config.reverse,
          carIndex: this.config.playerCarIndex,
          carName: CARS[this.config.playerCarIndex].name,
          bestLap: this.player.best,
          samples: this.ghostRecording,
        };
        this.ghostRecord = newGhost;
      }
    }

    this.callbacks.onFinish(entries, newGhost, this.player ? this.player.damage : 0);
  }

  private handleResize = (): void => {
    if (!this.container) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    this.keys[e.code] = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;

    const isMp = this.config.mode === 'multiplayer';
    if (e.code === 'KeyC') {
      this.cycleCamera();
    } else if (e.code === 'KeyG' && this.config.mode === 'timetrial' && this.ghostRecord) {
      this.toggleGhost();
    } else if (e.code === 'KeyM') {
      this.toggleMute();
    } else if (
      (e.code === 'KeyP' || e.code === 'Escape') &&
      (this.state === 'racing' || this.state === 'countdown')
    ) {
      this.setPaused(!this.paused);
    } else if (
      e.code === 'KeyR' &&
      !isMp &&
      (this.state === 'racing' || this.state === 'finished' || this.state === 'countdown')
    ) {
      this.startRace(this.config);
    } else if (e.code === 'Backspace' && this.state === 'racing') {
      e.preventDefault();
      this.resetPlayerToTrack();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
  };

  private handleBlur = (): void => {
    for (const k in this.keys) this.keys[k] = false;
    for (const k of Object.keys(this.touchKeys) as (keyof typeof this.touchKeys)[]) {
      this.touchKeys[k] = false;
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    cancelAnimationFrame(this.rafId);
  };

  private handleContextRestored = (): void => {
    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.clearGrid();
    if (this.world) this.world.dispose();
    if (this.showroomCarRig) disposeObject3D(this.showroomCarRig.root);
    disposeObject3D(this.showroomGroup);

    this.fxPoints.geometry.dispose();
    (this.fxPoints.material as THREE.Material).dispose();
    this.rainPoints.geometry.dispose();
    (this.rainPoints.material as THREE.Material).dispose();

    this.contactShadowTex.dispose();
    this.softParticleTex.dispose();
    if (this.skyTex) this.skyTex.dispose();
    this.envTarget.dispose();

    this.sound.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

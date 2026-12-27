import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SynthAudio } from './audio';
import {
  COMBO_TIERS,
  HALF_AREA,
  SNOW_GRID,
  STAGES,
  STAGE_CLEAR_RATIO,
  getDerivedStats,
  getUpgradeCost,
} from './config';
import {
  PlowRig,
  createAlpineCabin,
  createAlpineMountains,
  createBench,
  createBonusTreatMesh,
  createFenceSegment,
  createMailbox,
  createMarketStall,
  createPineTree,
  createRoadBollard,
  createSnowPlowTruck,
  createSnowRock,
  createSnowman,
  createStreetLamp,
  createWoodRack,
} from './models';
import { SnowField } from './snowField';
import { loadSave, persistSave } from './storage';
import { ProceduralTextures, createProceduralTextures } from './textures';
import {
  BoxCollider,
  CircleCollider,
  FloatingEvent,
  GameMode,
  HudSnapshot,
  SaveData,
  StageDef,
  UpgradeId,
} from './types';

interface SnowParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  rotX: number;
  rotY: number;
  vRot: number;
  isGold: boolean;
}

interface SmokeParticle {
  sprite: THREE.Sprite;
  active: boolean;
  x: number;
  y: number;
  z: number;
  vy: number;
  vx: number;
  vz: number;
  life: number;
  maxLife: number;
  baseScale: number;
}

interface TreatEntity {
  group: THREE.Group;
  x: number;
  z: number;
  collected: boolean;
  phase: number;
}

const MAX_SNOW_PARTICLES = 240;
const FALLING_SNOW_COUNT = 260;
const SPARKLE_COUNT = 140;
const MAX_SMOKE_PUFFS = 28;
const TRUCK_RADIUS = 0.92;

// Module-scope reusable math helpers (zero GC inside render loop)
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camOffset = new THREE.Vector3();
const _goldCol = new THREE.Color(0xffc95e);
const _snowCol = new THREE.Color(0xf5f9ff);

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class SnowPlowEngine {
  private readonly container: HTMLElement;
  private readonly onHudUpdate: (snapshot: HudSnapshot) => void;
  private readonly onSaveUpdate: (save: SaveData) => void;

  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.OrthographicCamera;
  private readonly textures: ProceduralTextures;
  private readonly audio: SynthAudio;
  private readonly snowField: SnowField;
  private readonly plow: PlowRig;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly stageGroup = new THREE.Group();
  private readonly treatGroup = new THREE.Group();

  // Particle pools
  private readonly snowBurstMesh: THREE.InstancedMesh;
  private readonly snowParticles: SnowParticle[] = [];
  private readonly smokePuffs: SmokeParticle[] = [];
  private readonly fallingSnowGeo: THREE.BufferGeometry;
  private readonly fallingSnowPos: Float32Array;
  private readonly fallingSnowSeeds: Float32Array;
  private readonly sparkleGeo: THREE.BufferGeometry;
  private readonly sparkleMat: THREE.PointsMaterial;
  private readonly sparkleColors: Float32Array;
  private readonly sparkleSeeds: Float32Array;
  private chimneyTips: THREE.Vector3[] = [];
  private chimneySpawnTimer = 0;
  private exhaustSpawnTimer = 0;

  // Game & save state
  private save: SaveData;
  private mode: GameMode = 'title';
  private stage: StageDef = STAGES[0];
  private circleColliders: CircleCollider[] = [];
  private boxColliders: BoxCollider[] = [];
  private treats: TreatEntity[] = [];

  // Truck kinematics
  private truckX = 0;
  private truckZ = 0;
  private truckYaw = 0;
  private truckVelX = 0;
  private truckVelZ = 0;
  private wheelSpin = 0;
  private bodySquash = 0;
  private bodyPitch = 0;
  private bodyRoll = 0;
  private bladeLift = 0;
  private bladeSnowLoad = 0;

  // Scoring, combo, boost
  private score = 0;
  private stageCoins = 0;
  private comboCharge = 0;
  private comboTierIdx = 0;
  private comboTimer = 0;
  private maxComboReached = 1;
  private boostEnergy = 1;
  private isBoosting = false;
  private elapsedSec = 0;
  private stageBonusEarned = 0;
  private spotlessBonusEarned = 0;
  private parBonusEarned = 0;
  private stageClearedTriggered = false;
  private treatsFound = 0;
  private floatingEvent: FloatingEvent | null = null;
  private eventSeq = 1;
  private floatingEventTimer = 0;

  // Juice
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private orbitAngle = Math.PI * 0.25;
  private zoomLevel = 1.0;
  private targetZoom = 1.0;
  private simTime = 0;
  private hudEmitTimer = 0;
  private boostSoundCooldown = 0;

  // Input state
  private readonly keysHeld = new Set<string>();
  private virtualInputX = 0;
  private virtualInputY = 0;
  private virtualBoost = false;

  // Loop
  private frameId = 0;
  private lastTs = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onSaveUpdate: (save: SaveData) => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onSaveUpdate = onSaveUpdate;
    this.save = loadSave();

    this.isSoftwareGl = detectSoftwareGl();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x6f8bab);
    // Linear distant horizon fog ONLY (0% milky wash over playable village!)
    this.scene.fog = new THREE.Fog(0x7c97b5, 48, 98);

    // Subtle studio environment reflection so metals glint without blowing out snow!
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.24;
    pmrem.dispose();

    // True Isometric Orthographic Camera
    const aspect = width / Math.max(1, height);
    const frustum = 14.5;
    this.camera = new THREE.OrthographicCamera(
      (-frustum * aspect) / 2,
      (frustum * aspect) / 2,
      frustum / 2,
      -frustum / 2,
      0.5,
      140,
    );
    this.camera.position.set(24, 24, 24);
    this.camera.lookAt(0, 0, 0);

    // High-contrast golden-hour alpine lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x7ca2cf, 0x3b2c25, 0.52);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffb866, 1.75);
    this.sunLight.position.set(22, 16, 12);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    const d = 19;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 65;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.sunLight.shadow.radius = 4;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x6d93c4, 0.36);
    this.rimLight.position.set(-18, 12, -16);
    this.scene.add(this.rimLight);

    this.textures = createProceduralTextures(this.renderer);
    this.audio = new SynthAudio();
    this.audio.setMuted(this.save.muted);

    // Build distant snowy alpine valley backdrop (natural outdoor perimeter)
    this.buildOuterTerrain();

    this.scene.add(this.stageGroup);
    this.scene.add(this.treatGroup);

    this.snowField = new SnowField(this.textures);
    this.scene.add(this.snowField.mesh);

    this.plow = createSnowPlowTruck(this.textures);
    this.scene.add(this.plow.root);

    // Pooled snow-spray & golden sparkle instanced particles
    const burstGeo = new THREE.DodecahedronGeometry(0.16, 0);
    const burstMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.05,
    });
    this.snowBurstMesh = new THREE.InstancedMesh(burstGeo, burstMat, MAX_SNOW_PARTICLES);
    this.snowBurstMesh.frustumCulled = false;
    this.snowBurstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < MAX_SNOW_PARTICLES; i++) {
      this.snowParticles.push({
        active: false,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
        rotX: 0,
        rotY: 0,
        vRot: 0,
        isGold: false,
      });
      _mat4.makeTranslation(0, -50, 0);
      this.snowBurstMesh.setMatrixAt(i, _mat4);
      this.snowBurstMesh.setColorAt(i, _snowCol);
    }
    this.snowBurstMesh.instanceMatrix.needsUpdate = true;
    if (this.snowBurstMesh.instanceColor) this.snowBurstMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.snowBurstMesh);

    // Chimney smoke puff pool
    for (let i = 0; i < MAX_SMOKE_PUFFS; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.smokePuffMap,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.scene.add(sprite);
      this.smokePuffs.push({
        sprite,
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vy: 0.7,
        vx: 0.25,
        vz: -0.1,
        life: 0,
        maxLife: 3.5,
        baseScale: 0.5,
      });
    }

    // Gentle ambient falling snow particles
    this.fallingSnowPos = new Float32Array(FALLING_SNOW_COUNT * 3);
    this.fallingSnowSeeds = new Float32Array(FALLING_SNOW_COUNT * 2);
    for (let i = 0; i < FALLING_SNOW_COUNT; i++) {
      this.fallingSnowPos[i * 3] = (Math.random() - 0.5) * 44;
      this.fallingSnowPos[i * 3 + 1] = Math.random() * 18;
      this.fallingSnowPos[i * 3 + 2] = (Math.random() - 0.5) * 44;
      this.fallingSnowSeeds[i * 2] = 0.65 + Math.random() * 0.9; // fall speed
      this.fallingSnowSeeds[i * 2 + 1] = Math.random() * Math.PI * 2; // sway phase
    }
    this.fallingSnowGeo = new THREE.BufferGeometry();
    this.fallingSnowGeo.setAttribute('position', new THREE.BufferAttribute(this.fallingSnowPos, 3));
    const flakeMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.24,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const fallingPoints = new THREE.Points(this.fallingSnowGeo, flakeMat);
    fallingPoints.frustumCulled = false;
    this.scene.add(fallingPoints);

    // Subtle twinkling golden-hour ice-crystal sparkles resting over the snow surface
    const sparklePos = new Float32Array(SPARKLE_COUNT * 3);
    this.sparkleColors = new Float32Array(SPARKLE_COUNT * 3);
    this.sparkleSeeds = new Float32Array(SPARKLE_COUNT * 2);
    for (let i = 0; i < SPARKLE_COUNT; i++) {
      sparklePos[i * 3] = (Math.random() - 0.5) * (HALF_AREA * 1.9);
      sparklePos[i * 3 + 1] = 0.24 + Math.random() * 0.28;
      sparklePos[i * 3 + 2] = (Math.random() - 0.5) * (HALF_AREA * 1.9);
      this.sparkleSeeds[i * 2] = 2.0 + Math.random() * 3.0; // twinkle rate
      this.sparkleSeeds[i * 2 + 1] = Math.random() * Math.PI * 2; // phase
    }
    this.sparkleGeo = new THREE.BufferGeometry();
    this.sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePos, 3));
    this.sparkleGeo.setAttribute('color', new THREE.BufferAttribute(this.sparkleColors, 3));
    this.sparkleMat = new THREE.PointsMaterial({
      size: 0.22,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const sparklePoints = new THREE.Points(this.sparkleGeo, this.sparkleMat);
    sparklePoints.frustumCulled = false;
    this.scene.add(sparklePoints);

    // Load initial saved stage
    this.loadStage(this.save.currentStage, false);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.onSaveUpdate({ ...this.save, upgrades: { ...this.save.upgrades } });
    this.emitHud();

    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  private buildOuterTerrain(): void {
    // Wide snowy alpine valley base extending far into horizon fog
    const outerGeo = new THREE.PlaneGeometry(130, 130, 48, 48);
    outerGeo.rotateX(-Math.PI / 2);
    const pos = outerGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const distFromEdge = Math.max(Math.abs(x), Math.abs(z)) - (HALF_AREA - 0.3);
      if (distFromEdge > 0) {
        const hills =
          Math.sin(x * 0.14) * Math.cos(z * 0.14) * 1.45 +
          Math.sin(x * 0.06 - z * 0.07) * 2.2;
        const ramp = Math.min(1, distFromEdge / 14);
        pos.setY(i, Math.max(-0.08, ramp * (1.2 + hills * 0.65) - 0.08));
      } else {
        pos.setY(i, -0.14);
      }
    }
    outerGeo.computeVertexNormals();
    const outerMat = new THREE.MeshStandardMaterial({
      color: 0xd0dced,
      map: this.textures.snowGrainMap,
      bumpMap: this.textures.snowBumpMap,
      bumpScale: 0.03,
      roughness: 0.9,
      metalness: 0.0,
    });
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    outerMesh.receiveShadow = true;
    this.scene.add(outerMesh);

    // Instanced outer spruce grove framing the village naturally
    const treeCount = 72;
    const coneGeo = new THREE.ConeGeometry(1.4, 3.8, 7);
    const coneMat = new THREE.MeshStandardMaterial({ color: 0x1e4030, roughness: 0.92 });
    const capGeo = new THREE.ConeGeometry(1.05, 1.5, 7);
    const capMat = new THREE.MeshStandardMaterial({ color: 0xe6effa, roughness: 0.9 });
    const instCones = new THREE.InstancedMesh(coneGeo, coneMat, treeCount);
    const instCaps = new THREE.InstancedMesh(capGeo, capMat, treeCount);
    instCones.receiveShadow = true;
    instCaps.receiveShadow = true;

    let placed = 0;
    let seed = 9001;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const tint = new THREE.Color();
    for (let i = 0; i < 200 && placed < treeCount; i++) {
      const ang = rand() * Math.PI * 2;
      const rad = 18.5 + rand() * 20;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      if (Math.abs(x) < HALF_AREA + 1.8 && Math.abs(z) < HALF_AREA + 1.8) continue;

      const sc = 0.85 + rand() * 0.65;
      _pos.set(x, 1.8 * sc, z);
      _euler.set(0, rand() * Math.PI * 2, 0);
      _quat.setFromEuler(_euler);
      _scale.setScalar(sc);
      _mat4.compose(_pos, _quat, _scale);
      instCones.setMatrixAt(placed, _mat4);

      _pos.set(x, 2.75 * sc, z);
      _mat4.compose(_pos, _quat, _scale);
      instCaps.setMatrixAt(placed, _mat4);

      tint.setHSL(0.4 + (rand() - 0.5) * 0.04, 0.25 + rand() * 0.08, 0.27 + rand() * 0.08);
      instCones.setColorAt(placed, tint);
      placed++;
    }
    instCones.count = placed;
    instCaps.count = placed;
    instCones.computeBoundingSphere();
    instCaps.computeBoundingSphere();
    this.scene.add(instCones, instCaps);

    // Distant snow-capped alpine mountain skyline framing the village
    this.scene.add(createAlpineMountains(this.textures));
  }

  private clearGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
    }
  }

  public loadStage(stageId: number, autoStart = false): void {
    const safeId = Math.max(0, Math.min(STAGES.length - 1, stageId));
    this.stage = STAGES[safeId];
    this.save.currentStage = safeId;
    persistSave(this.save);
    this.onSaveUpdate({ ...this.save, upgrades: { ...this.save.upgrades } });

    // Atmosphere & lighting tailored to stage time-of-day (zero village fog wash!)
    this.scene.background = new THREE.Color(this.stage.ambientSky);
    this.scene.fog = new THREE.Fog(this.stage.fogColor, 48, 98);
    this.sunLight.color.setHex(this.stage.sunColor);
    this.sunLight.position.set(...this.stage.sunPos);

    this.clearGroup(this.stageGroup);
    this.clearGroup(this.treatGroup);
    this.circleColliders = [];
    this.boxColliders = [];
    this.chimneyTips = [];
    this.treats = [];

    // Road cobblestone pavers with damp sheen roughness map & subtle stone curbs
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.cobbleMap,
      bumpMap: this.textures.cobbleBump,
      bumpScale: 0.06,
      roughnessMap: this.textures.cobbleRough,
      roughness: 0.88,
      metalness: 0.08,
      color: 0xffffff,
    });
    const curbMat = new THREE.MeshStandardMaterial({
      color: 0x625d5a,
      roughness: 0.9,
      metalness: 0.02,
    });

    this.stage.roads.forEach((r) => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(r.w + 0.34, 0.14, r.d + 0.34), curbMat);
      curb.position.set(r.x, -0.075, r.z);
      curb.receiveShadow = true;
      this.stageGroup.add(curb);

      const slab = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.12, r.d), roadMat);
      slab.position.set(r.x, -0.06, r.z);
      slab.receiveShadow = true;
      this.stageGroup.add(slab);
    });

    // Cabins
    this.stage.cabins.forEach((spec) => {
      const built = createAlpineCabin(spec, this.textures);
      this.stageGroup.add(built.group);
      this.chimneyTips.push(built.chimneyTip);

      // Rotate collider half-extents roughly for 90-degree turns
      const cos = Math.abs(Math.cos(spec.rotY));
      const sin = Math.abs(Math.sin(spec.rotY));
      this.boxColliders.push({
        x: spec.x,
        z: spec.z,
        hw: built.halfW * cos + built.halfD * sin,
        hd: built.halfW * sin + built.halfD * cos,
      });
    });

    // Village props with grounded AO contact shadows
    this.stage.props.forEach((p) => {
      const sc = p.scale ?? 1;
      let mesh: THREE.Group;
      switch (p.kind) {
        case 'pine':
          mesh = createPineTree(sc, this.textures);
          this.circleColliders.push({ x: p.x, z: p.z, r: 0.58 * sc });
          break;
        case 'lamp': {
          mesh = createStreetLamp(this.textures);
          const pt = new THREE.PointLight(0xffb44a, 2.2, 8.5, 1.6);
          pt.position.set(p.x, 3.05, p.z);
          this.stageGroup.add(pt);
          this.circleColliders.push({ x: p.x, z: p.z, r: 0.28 });
          break;
        }
        case 'snowman':
          mesh = createSnowman(sc, this.textures);
          this.circleColliders.push({ x: p.x, z: p.z, r: 0.62 * sc });
          break;
        case 'stall':
          mesh = createMarketStall(this.textures);
          this.circleColliders.push({ x: p.x, z: p.z, r: 1.08 });
          break;
        case 'mailbox':
          mesh = createMailbox(this.textures);
          this.circleColliders.push({ x: p.x, z: p.z, r: 0.28 });
          break;
        case 'woodrack':
          mesh = createWoodRack(this.textures);
          this.circleColliders.push({ x: p.x, z: p.z, r: 0.68 });
          break;
        case 'bench':
          mesh = createBench(this.textures);
          this.circleColliders.push({ x: p.x, z: p.z, r: 0.62 });
          break;
        case 'rock':
          mesh = createSnowRock(sc, this.textures);
          this.circleColliders.push({ x: p.x, z: p.z, r: 0.72 * sc });
          break;
      }
      mesh.position.set(p.x, 0, p.z);
      if (p.rotY) mesh.rotation.y = p.rotY;
      this.stageGroup.add(mesh);
    });

    // Fences
    this.stage.fences.forEach((f) => {
      this.stageGroup.add(createFenceSegment(f.x1, f.z1, f.x2, f.z2));
      const steps = 4;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        this.circleColliders.push({
          x: f.x1 + (f.x2 - f.x1) * t,
          z: f.z1 + (f.z2 - f.z1) * t,
          r: 0.22,
        });
      }
    });

    // Subtle stone road-corner bollards outlining the buried road network
    const placedBollards: { x: number; z: number }[] = [];
    const isInsideAnyRoad = (px: number, pz: number, pad: number): boolean =>
      this.stage.roads.some(
        (rd) =>
          Math.abs(px - rd.x) < rd.w / 2 + pad &&
          Math.abs(pz - rd.z) < rd.d / 2 + pad,
      );
    const isClearForBollard = (px: number, pz: number): boolean => {
      if (Math.abs(px) > HALF_AREA - 1.2 || Math.abs(pz) > HALF_AREA - 1.2) return false;
      if (isInsideAnyRoad(px, pz, 0.2)) return false;
      if (Math.hypot(px - this.stage.spawn.x, pz - this.stage.spawn.z) < 2.1) return false;
      for (const b of this.boxColliders) {
        if (Math.abs(px - b.x) < b.hw + 0.55 && Math.abs(pz - b.z) < b.hd + 0.55) return false;
      }
      for (const c of this.circleColliders) {
        if (Math.hypot(px - c.x, pz - c.z) < c.r + 0.65) return false;
      }
      for (const pb of placedBollards) {
        if (Math.hypot(px - pb.x, pz - pb.z) < 2.35) return false;
      }
      return true;
    };
    this.stage.roads.forEach((r) => {
      const hw = r.w / 2 + 0.52;
      const hd = r.d / 2 + 0.52;
      const corners: [number, number][] = [
        [r.x - hw, r.z - hd],
        [r.x + hw, r.z - hd],
        [r.x - hw, r.z + hd],
        [r.x + hw, r.z + hd],
      ];
      corners.forEach(([bx, bz]) => {
        if (!isClearForBollard(bx, bz)) return;
        const bollard = createRoadBollard();
        bollard.position.set(bx, 0, bz);
        this.stageGroup.add(bollard);
        placedBollards.push({ x: bx, z: bz });
        this.circleColliders.push({ x: bx, z: bz, r: 0.18 });
      });
    });

    // Load fresh deformable snowfield
    this.snowField.loadStage(this.stage);

    // Spawn buried bonus treats along valid road cells
    this.spawnTreats(this.stage.treatCount);

    // Reset truck & round metrics
    this.resetTruckPosition();
    this.bladeSnowLoad = 0;
    this.plow.updateSnowLoad(0);
    this.applyUpgradeVisuals();
    this.score = 0;
    this.stageCoins = 0;
    this.comboCharge = 0;
    this.comboTierIdx = 0;
    this.comboTimer = 0;
    this.maxComboReached = 1;
    this.boostEnergy = 1;
    this.isBoosting = false;
    this.elapsedSec = 0;
    this.stageBonusEarned = 0;
    this.spotlessBonusEarned = 0;
    this.parBonusEarned = 0;
    this.stageClearedTriggered = false;
    this.treatsFound = 0;
    this.floatingEvent = null;

    if (autoStart) {
      this.mode = 'playing';
      this.audio.unlock();
      this.audio.playClick();
    }
    this.emitHud();
  }

  private spawnTreats(count: number): void {
    const candidates: { x: number; z: number }[] = [];
    for (let gz = 2; gz < SNOW_GRID - 2; gz += 2) {
      for (let gx = 2; gx < SNOW_GRID - 2; gx += 2) {
        const idx = gz * SNOW_GRID + gx;
        if (this.snowField.roadMask[idx] !== 1) continue;
        const wx = this.snowField.gridToWorld(gx);
        const wz = this.snowField.gridToWorld(gz);
        if (Math.hypot(wx - this.stage.spawn.x, wz - this.stage.spawn.z) < 3.2) continue;
        let blocked = false;
        for (const c of this.circleColliders) {
          if (Math.hypot(wx - c.x, wz - c.z) < c.r + 1.05) {
            blocked = true;
            break;
          }
        }
        if (!blocked) candidates.push({ x: wx, z: wz });
      }
    }

    // Spread treats nicely across the village
    const chosen: { x: number; z: number }[] = [];
    for (let i = 0; i < count && candidates.length > 0; i++) {
      let bestIdx = 0;
      let bestScore = -1;
      for (let attempt = 0; attempt < 24; attempt++) {
        const idx = Math.floor(Math.random() * candidates.length);
        const cand = candidates[idx];
        let minDist = 999;
        for (const existing of chosen) {
          minDist = Math.min(minDist, Math.hypot(cand.x - existing.x, cand.z - existing.z));
        }
        const score = chosen.length === 0 ? Math.random() : minDist;
        if (score > bestScore) {
          bestScore = score;
          bestIdx = idx;
        }
      }
      const picked = candidates.splice(bestIdx, 1)[0];
      chosen.push(picked);

      const g = createBonusTreatMesh();
      g.position.set(picked.x, 0.04, picked.z);
      this.treatGroup.add(g);
      this.treats.push({
        group: g,
        x: picked.x,
        z: picked.z,
        collected: false,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  public resetTruckPosition(): void {
    this.truckX = this.stage.spawn.x;
    this.truckZ = this.stage.spawn.z;
    this.truckYaw = this.stage.spawn.rotY;
    this.truckVelX = 0;
    this.truckVelZ = 0;
    this.plow.root.position.set(this.truckX, 0, this.truckZ);
    this.plow.root.rotation.y = this.truckYaw;
  }

  private applyUpgradeVisuals(): void {
    const stats = getDerivedStats(this.save.upgrades);
    this.plow.updateBladeWidth(stats.bladeWidth, this.save.upgrades.bladeWidth);
  }

  // ---- Public API called by React shell ----

  public startGame(): void {
    this.audio.unlock();
    this.audio.playClick();
    if (this.mode === 'stageClear') {
      this.loadStage(this.save.currentStage, true);
      return;
    }
    this.mode = 'playing';
    this.emitHud();
  }

  public togglePause(): void {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.keysHeld.clear();
      this.audio.updateLoop(false, 0, 0, false);
      this.emitHud();
    } else if (this.mode === 'paused') {
      this.audio.unlock();
      this.mode = 'playing';
      this.emitHud();
    }
  }

  public toggleMute(): void {
    this.save.muted = !this.save.muted;
    this.audio.setMuted(this.save.muted);
    persistSave(this.save);
    this.onSaveUpdate({ ...this.save, upgrades: { ...this.save.upgrades } });
    this.emitHud();
  }

  public finishStageNow(): void {
    if (this.mode !== 'playing') return;
    if (this.snowField.getClearedRatio() < STAGE_CLEAR_RATIO) return;
    this.completeStage();
  }

  public buyUpgrade(id: UpgradeId): boolean {
    const currentLv = this.save.upgrades[id];
    const cost = getUpgradeCost(id, currentLv);
    if (cost <= 0 || this.save.coins < cost) return false;

    this.audio.unlock();
    this.save.coins -= cost;
    this.save.upgrades[id] = currentLv + 1;
    persistSave(this.save);
    this.applyUpgradeVisuals();
    this.audio.playUpgrade();

    // Celebratory golden sparkle burst on the truck!
    this.spawnBurst(this.truckX, 1.1, this.truckZ, 0, 1, 14, true);
    this.bodySquash = 0.22;

    this.onSaveUpdate({ ...this.save, upgrades: { ...this.save.upgrades } });
    this.pushEvent(`${id === 'bladeWidth' ? 'Wider Blade!' : 'Upgraded!'}`, '#ffcf6e');
    this.emitHud();
    return true;
  }

  public nextStage(): void {
    const nextIdx = (this.stage.id + 1) % STAGES.length;
    this.loadStage(nextIdx, true);
  }

  public replayStage(): void {
    this.loadStage(this.stage.id, true);
  }

  public setVirtualInput(x: number, y: number, boost: boolean): void {
    this.virtualInputX = x;
    this.virtualInputY = y;
    this.virtualBoost = boost;
  }

  public adjustZoom(delta: number): void {
    this.targetZoom = Math.max(0.68, Math.min(1.42, this.targetZoom + delta));
  }

  private pushEvent(text: string, color: string): void {
    this.floatingEvent = { id: this.eventSeq++, text, color };
    this.floatingEventTimer = 1.45;
  }

  private completeStage(): void {
    if (this.stageClearedTriggered) return;
    this.stageClearedTriggered = true;
    this.mode = 'stageClear';
    this.keysHeld.clear();
    this.audio.updateLoop(false, 0, 0, false);
    this.audio.playStageClear();

    const ratio = this.snowField.getClearedRatio();
    const isSpotless = ratio >= 0.995;
    const underPar = this.elapsedSec <= this.stage.parTimeSec;
    const valMult = getDerivedStats(this.save.upgrades).coinValueMult;

    this.stageBonusEarned = Math.round(this.stage.completionBonus * valMult);
    this.spotlessBonusEarned = isSpotless ? Math.round(this.stage.spotlessBonus * valMult) : 0;
    this.parBonusEarned = underPar ? Math.round(90 * valMult) : 0;
    const totalBonus = this.stageBonusEarned + this.spotlessBonusEarned + this.parBonusEarned;

    this.stageCoins += totalBonus;
    this.save.coins += totalBonus;
    this.score += totalBonus * 5;

    if (this.stage.id >= this.save.unlockedStage && this.stage.id < STAGES.length - 1) {
      this.save.unlockedStage = this.stage.id + 1;
    }

    const prev = this.save.records[this.stage.id];
    const pct = Math.min(100, Math.round(ratio * 100));
    this.save.records[this.stage.id] = {
      cleared: true,
      bestScore: Math.max(prev?.bestScore ?? 0, this.score),
      bestTimeSec: prev?.bestTimeSec ? Math.min(prev.bestTimeSec, this.elapsedSec) : this.elapsedSec,
      bestCombo: Math.max(prev?.bestCombo ?? 1, this.maxComboReached),
      bestPercent: Math.max(prev?.bestPercent ?? 0, pct),
    };

    persistSave(this.save);
    this.onSaveUpdate({ ...this.save, upgrades: { ...this.save.upgrades } });

    // Golden celebration burst
    this.spawnBurst(this.truckX, 1.3, this.truckZ, 0, 1, 32, true);
    this.shakeIntensity = 0.28;
    this.emitHud();
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    count: number,
    isGold: boolean,
  ): void {
    let spawned = 0;
    for (let i = 0; i < MAX_SNOW_PARTICLES && spawned < count; i++) {
      const p = this.snowParticles[i];
      if (p.active) continue;

      const spread = (Math.random() - 0.5) * (isGold ? 5.6 : 4.2);
      const speed = isGold ? 2.4 + Math.random() * 3.4 : 1.6 + Math.random() * 3.2;
      const sideX = -dirZ;
      const sideZ = dirX;
      const sign = Math.random() > 0.5 ? 1 : -1;

      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.9;
      p.y = y + Math.random() * 0.25;
      p.z = z + (Math.random() - 0.5) * 0.9;
      p.vx = isGold
        ? Math.cos(Math.random() * Math.PI * 2) * speed
        : dirX * speed * 0.45 + sideX * sign * (1.2 + Math.random() * 2.1) + spread * 0.2;
      p.vy = isGold ? 3.4 + Math.random() * 2.8 : 2.1 + Math.random() * 2.2;
      p.vz = isGold
        ? Math.sin(Math.random() * Math.PI * 2) * speed
        : dirZ * speed * 0.45 + sideZ * sign * (1.2 + Math.random() * 2.1) + spread * 0.2;
      p.life = 0;
      p.maxLife = isGold ? 0.65 + Math.random() * 0.35 : 0.42 + Math.random() * 0.32;
      p.scale = isGold ? 0.75 + Math.random() * 0.55 : 0.65 + Math.random() * 0.85;
      p.rotX = Math.random() * Math.PI;
      p.rotY = Math.random() * Math.PI;
      p.vRot = (Math.random() - 0.5) * 9;
      p.isGold = isGold;

      this.snowBurstMesh.setColorAt(i, isGold ? _goldCol : _snowCol);
      spawned++;
    }
    if (this.snowBurstMesh.instanceColor) {
      this.snowBurstMesh.instanceColor.needsUpdate = true;
    }
  }

  private spawnSmokePuff(): void {
    if (this.chimneyTips.length === 0) return;
    const tip = this.chimneyTips[Math.floor(Math.random() * this.chimneyTips.length)];
    for (let i = 0; i < MAX_SMOKE_PUFFS; i++) {
      const s = this.smokePuffs[i];
      if (s.active) continue;
      s.active = true;
      s.x = tip.x + (Math.random() - 0.5) * 0.14;
      s.y = tip.y;
      s.z = tip.z + (Math.random() - 0.5) * 0.14;
      s.vx = 0.35 + Math.random() * 0.25;
      s.vz = -0.18 + (Math.random() - 0.5) * 0.2;
      s.vy = 0.78 + Math.random() * 0.35;
      s.life = 0;
      s.maxLife = 3.2 + Math.random() * 1.4;
      s.baseScale = 0.42 + Math.random() * 0.22;
      s.sprite.visible = true;
      s.sprite.position.set(s.x, s.y, s.z);
      break;
    }
  }

  private spawnExhaustPuff(): void {
    // Exhaust stack tip in truck local space: (0.64, 2.04, -0.44)
    const sinY = Math.sin(this.truckYaw);
    const cosY = Math.cos(this.truckYaw);
    const lx = 0.64;
    const lz = -0.44;
    const wx = this.truckX + lx * cosY + lz * sinY;
    const wz = this.truckZ - lx * sinY + lz * cosY;

    for (let i = 0; i < MAX_SMOKE_PUFFS; i++) {
      const s = this.smokePuffs[i];
      if (s.active) continue;
      s.active = true;
      s.x = wx;
      s.y = 2.04;
      s.z = wz;
      s.vx = -sinY * (this.isBoosting ? 1.1 : 0.45) + (Math.random() - 0.5) * 0.2;
      s.vz = -cosY * (this.isBoosting ? 1.1 : 0.45) + (Math.random() - 0.5) * 0.2;
      s.vy = this.isBoosting ? 1.35 : 0.88 + Math.random() * 0.25;
      s.life = 0;
      s.maxLife = this.isBoosting ? 0.95 : 1.35;
      s.baseScale = this.isBoosting ? 0.28 : 0.19;
      s.sprite.visible = true;
      s.sprite.position.set(s.x, s.y, s.z);
      break;
    }
  }

  private resolveCollisions(): void {
    const limit = HALF_AREA - 0.95;
    if (this.truckX < -limit) {
      this.truckX = -limit;
      this.truckVelX = Math.max(0, this.truckVelX);
    } else if (this.truckX > limit) {
      this.truckX = limit;
      this.truckVelX = Math.min(0, this.truckVelX);
    }
    if (this.truckZ < -limit) {
      this.truckZ = -limit;
      this.truckVelZ = Math.max(0, this.truckVelZ);
    } else if (this.truckZ > limit) {
      this.truckZ = limit;
      this.truckVelZ = Math.min(0, this.truckVelZ);
    }

    // Circle colliders (trees, lamps, snowman, fences)
    for (let i = 0; i < this.circleColliders.length; i++) {
      const c = this.circleColliders[i];
      const dx = this.truckX - c.x;
      const dz = this.truckZ - c.z;
      const distSq = dx * dx + dz * dz;
      const minD = TRUCK_RADIUS + c.r;
      if (distSq < minD * minD && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = minD - dist;
        this.truckX += nx * overlap;
        this.truckZ += nz * overlap;
        const vn = this.truckVelX * nx + this.truckVelZ * nz;
        if (vn < 0) {
          this.truckVelX -= nx * vn * 1.2;
          this.truckVelZ -= nz * vn * 1.2;
          if (Math.abs(vn) > 2.2) {
            this.audio.playBump(Math.abs(vn) / 6);
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.1);
          }
        }
      }
    }

    // Box colliders (cabins)
    for (let i = 0; i < this.boxColliders.length; i++) {
      const b = this.boxColliders[i];
      const closestX = Math.max(b.x - b.hw, Math.min(b.x + b.hw, this.truckX));
      const closestZ = Math.max(b.z - b.hd, Math.min(b.z + b.hd, this.truckZ));
      const dx = this.truckX - closestX;
      const dz = this.truckZ - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < TRUCK_RADIUS * TRUCK_RADIUS) {
        const dist = Math.sqrt(distSq) || 0.001;
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = TRUCK_RADIUS - dist;
        this.truckX += nx * overlap;
        this.truckZ += nz * overlap;
        const vn = this.truckVelX * nx + this.truckVelZ * nz;
        if (vn < 0) {
          this.truckVelX -= nx * vn * 1.15;
          this.truckVelZ -= nz * vn * 1.15;
          if (Math.abs(vn) > 2.0) {
            this.audio.playBump(Math.abs(vn) / 6);
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.11);
          }
        }
      }
    }
  }

  private stepSimulation(dt: number): void {
    this.simTime += dt;

    // Gentle rotating amber beacon & headlight pulse
    this.plow.beaconGroup.rotation.y += dt * (this.isBoosting ? 12 : 6.5);

    // Chimney smoke emitter
    this.chimneySpawnTimer -= dt;
    if (this.chimneySpawnTimer <= 0) {
      this.spawnSmokePuff();
      this.chimneySpawnTimer = 0.34;
    }

    // Truck exhaust stack puffs (lively idle & brisk chugging while driving/boosting)
    this.exhaustSpawnTimer -= dt;
    if (this.exhaustSpawnTimer <= 0) {
      this.spawnExhaustPuff();
      const speedMag = Math.hypot(this.truckVelX, this.truckVelZ);
      this.exhaustSpawnTimer = this.isBoosting
        ? 0.09
        : speedMag > 0.6
          ? 0.16
          : 0.46;
    }

    // Update smoke puffs
    for (let i = 0; i < MAX_SMOKE_PUFFS; i++) {
      const s = this.smokePuffs[i];
      if (!s.active) continue;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        s.sprite.visible = false;
        continue;
      }
      const t = s.life / s.maxLife;
      s.x += s.vx * dt + Math.sin(this.simTime * 1.4 + i) * 0.14 * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.sprite.position.set(s.x, s.y, s.z);
      const sc = s.baseScale * (1 + t * 2.4);
      s.sprite.scale.set(sc, sc, 1);
      (s.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(t * Math.PI) * 0.42;
    }

    // Update ambient falling snowflakes
    for (let i = 0; i < FALLING_SNOW_COUNT; i++) {
      const speed = this.fallingSnowSeeds[i * 2];
      const phase = this.fallingSnowSeeds[i * 2 + 1];
      let x = this.fallingSnowPos[i * 3];
      let y = this.fallingSnowPos[i * 3 + 1];
      let z = this.fallingSnowPos[i * 3 + 2];

      y -= speed * dt;
      x += Math.sin(this.simTime * 0.9 + phase) * 0.55 * dt + 0.25 * dt;
      z += Math.cos(this.simTime * 0.7 + phase) * 0.35 * dt;

      if (y < 0) {
        y = 17 + Math.random() * 2;
        x = (Math.random() - 0.5) * 44;
        z = (Math.random() - 0.5) * 44;
      }
      this.fallingSnowPos[i * 3] = x;
      this.fallingSnowPos[i * 3 + 1] = y;
      this.fallingSnowPos[i * 3 + 2] = z;
    }
    (this.fallingSnowGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    // Twinkle golden-hour sunlight ice crystals on the snowfield
    for (let i = 0; i < SPARKLE_COUNT; i++) {
      const rate = this.sparkleSeeds[i * 2];
      const phase = this.sparkleSeeds[i * 2 + 1];
      const pulse = Math.max(0, Math.sin(this.simTime * rate + phase));
      const intensity = Math.pow(pulse, 6); // crisp brief glint
      this.sparkleColors[i * 3] = intensity * 1.0;
      this.sparkleColors[i * 3 + 1] = intensity * 0.94;
      this.sparkleColors[i * 3 + 2] = intensity * 0.78;
    }
    (this.sparkleGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;

    // Update snow-spray & golden sparkle burst particles
    let anyParticle = false;
    for (let i = 0; i < MAX_SNOW_PARTICLES; i++) {
      const p = this.snowParticles[i];
      if (!p.active) continue;
      anyParticle = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _mat4.makeTranslation(0, -50, 0);
        this.snowBurstMesh.setMatrixAt(i, _mat4);
        continue;
      }
      const t = p.life / p.maxLife;
      p.vy -= 9.8 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rotX += p.vRot * dt;
      p.rotY += p.vRot * 0.7 * dt;
      if (p.y < 0.08) {
        p.y = 0.08;
        p.vy *= -0.25;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
      const sc = p.scale * (1 - t * t);
      _pos.set(p.x, p.y, p.z);
      _euler.set(p.rotX, p.rotY, 0);
      _quat.setFromEuler(_euler);
      _scale.setScalar(Math.max(0.01, sc));
      _mat4.compose(_pos, _quat, _scale);
      this.snowBurstMesh.setMatrixAt(i, _mat4);
    }
    if (anyParticle) {
      this.snowBurstMesh.instanceMatrix.needsUpdate = true;
    }

    // Animate buried bonus treats bobbing gently
    for (const tr of this.treats) {
      if (tr.collected) continue;
      tr.phase += dt * 2.6;
      tr.group.rotation.y += dt * 1.1;
      tr.group.position.y = 0.08 + Math.sin(tr.phase) * 0.1;
    }

    // Floating event fade timer
    if (this.floatingEventTimer > 0) {
      this.floatingEventTimer -= dt;
      if (this.floatingEventTimer <= 0) {
        this.floatingEvent = null;
      }
    }

    if (this.mode !== 'playing') {
      this.audio.updateLoop(false, 0, 0, false);
      // Update gentle title-screen camera orbit
      if (this.mode === 'title') {
        this.orbitAngle += dt * 0.09;
        const radius = 26;
        this.camera.position.set(
          Math.cos(this.orbitAngle) * radius,
          20,
          Math.sin(this.orbitAngle) * radius,
        );
        this.camera.lookAt(-1.2, 0.4, 0.4);
      }
      return;
    }

    // Active playing hitstop freeze-frame for punchy milestones
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    this.elapsedSec += dt;
    this.boostSoundCooldown = Math.max(0, this.boostSoundCooldown - dt);

    const stats = getDerivedStats(this.save.upgrades);

    // Gather camera-relative input (W/Up moves screen-up = (-1, -1) in isometric world)
    let rawRight = this.virtualInputX;
    let rawUp = this.virtualInputY;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) rawRight += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) rawRight -= 1;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) rawUp += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) rawUp -= 1;

    const len = Math.hypot(rawRight, rawUp);
    let wishX = 0;
    let wishZ = 0;
    if (len > 0.05) {
      const nr = rawRight / Math.max(1, len);
      const nu = rawUp / Math.max(1, len);
      // Isometric camera sits along (+1, +1, +1):
      // screen-up = (-1, -1)/sqrt2, screen-right = (+1, -1)/sqrt2
      const invS2 = Math.SQRT1_2;
      wishX = (nr - nu) * invS2;
      wishZ = (-nr - nu) * invS2;
    }

    // Boost handling
    const wantBoost =
      (this.keysHeld.has('Space') || this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight') || this.virtualBoost) &&
      len > 0.08;
    const wasBoosting = this.isBoosting;
    if (wantBoost && this.boostEnergy > (wasBoosting ? 0.02 : 0.14)) {
      this.isBoosting = true;
      this.boostEnergy = Math.max(0, this.boostEnergy - stats.boostDrainRate * dt);
      if (!wasBoosting && this.boostSoundCooldown <= 0) {
        this.audio.playBoostBurst();
        this.boostSoundCooldown = 0.25;
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.09);
      }
    } else {
      this.isBoosting = false;
      this.boostEnergy = Math.min(1, this.boostEnergy + stats.boostRechargeRate * dt);
    }

    this.plow.boostFlameLeft.visible = this.isBoosting;
    this.plow.boostFlameRight.visible = this.isBoosting;
    if (this.isBoosting) {
      const flicker = 0.78 + Math.random() * 0.45;
      this.plow.boostFlameLeft.scale.set(1, flicker, 1);
      this.plow.boostFlameRight.scale.set(1, flicker, 1);
    }

    // Snow drag resistance under truck
    const snowUnder = this.snowField.getDepthAt(this.truckX, this.truckZ);
    const snowSlowFactor = this.isBoosting
      ? 1.0
      : Math.max(stats.driftResistance, 1.0 - snowUnder * 0.24);
    const targetSpeed = stats.maxSpeed * (this.isBoosting ? stats.boostMult : 1.0) * snowSlowFactor;

    if (len > 0.08) {
      const desiredYaw = Math.atan2(wishX, wishZ);
      let angleDiff = desiredYaw - this.truckYaw;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      this.truckYaw += angleDiff * (1 - Math.exp(-stats.turnRate * dt));

      const fwdX = Math.sin(this.truckYaw);
      const fwdZ = Math.cos(this.truckYaw);
      const align = Math.max(0.25, fwdX * wishX + fwdZ * wishZ);

      const accelVec = stats.accel * (this.isBoosting ? 1.55 : 1.0) * align;
      this.truckVelX += fwdX * accelVec * dt;
      this.truckVelZ += fwdZ * accelVec * dt;

      this.bodyPitch = THREE.MathUtils.damp(this.bodyPitch, -0.055 * (this.isBoosting ? 1.4 : 1), 9, dt);
      this.bodyRoll = THREE.MathUtils.damp(this.bodyRoll, THREE.MathUtils.clamp(-angleDiff * 0.14, -0.11, 0.11), 8, dt);
    } else {
      const drag = Math.exp(-6.2 * dt);
      this.truckVelX *= drag;
      this.truckVelZ *= drag;
      this.bodyPitch = THREE.MathUtils.damp(this.bodyPitch, 0, 8, dt);
      this.bodyRoll = THREE.MathUtils.damp(this.bodyRoll, 0, 8, dt);
    }

    // Clamp & lateral grip
    const fwdX = Math.sin(this.truckYaw);
    const fwdZ = Math.cos(this.truckYaw);
    const rightX = -fwdZ;
    const rightZ = fwdX;
    let fwdSpeed = this.truckVelX * fwdX + this.truckVelZ * fwdZ;
    let latSpeed = this.truckVelX * rightX + this.truckVelZ * rightZ;

    fwdSpeed = Math.max(-targetSpeed * 0.45, Math.min(targetSpeed, fwdSpeed));
    latSpeed *= Math.exp(-stats.lateralGrip * dt);

    this.truckVelX = fwdX * fwdSpeed + rightX * latSpeed;
    this.truckVelZ = fwdZ * fwdSpeed + rightZ * latSpeed;

    this.truckX += this.truckVelX * dt;
    this.truckZ += this.truckVelZ * dt;
    this.resolveCollisions();

    // Update wheel spin & subtle squash-and-stretch body hop
    const speedMag = Math.hypot(this.truckVelX, this.truckVelZ);
    this.wheelSpin += (fwdSpeed / 0.36) * dt;
    this.plow.wheels.forEach((w) => {
      w.rotation.x = this.wheelSpin;
    });

    this.bodySquash = THREE.MathUtils.damp(this.bodySquash, 0, 12, dt);
    this.plow.bodyGroup.scale.set(1 + this.bodySquash * 0.12, 1 - this.bodySquash * 0.1, 1 + this.bodySquash * 0.08);
    this.plow.bodyGroup.rotation.x = this.bodyPitch;
    this.plow.bodyGroup.rotation.z = this.bodyRoll;
    this.plow.root.position.set(this.truckX, 0, this.truckZ);
    this.plow.root.rotation.y = this.truckYaw;

    // Blade sweep plowing ahead of the truck
    const bladeDist = 1.88;
    const bladeX = this.truckX + fwdX * bladeDist;
    const bladeZ = this.truckZ + fwdZ * bladeDist;

    let snowIntensity01 = 0;
    if (speedMag > 0.35) {
      const result = this.snowField.plowBlade(
        bladeX,
        bladeZ,
        fwdX,
        fwdZ,
        stats.bladeWidth,
        this.isBoosting,
      );
      if (result.clearedAmount > 0.04) {
        snowIntensity01 = Math.min(1, result.clearedAmount / 1.8);
        this.bladeLift = Math.min(1, this.bladeLift + result.clearedAmount * 0.25);

        // Emit tactile snow chunks from the blade edges
        const burstCount = Math.min(this.isBoosting ? 8 : 5, Math.ceil(result.clearedAmount * 1.9));
        this.spawnBurst(bladeX, 0.26, bladeZ, fwdX, fwdZ, burstCount, false);

        // Update combo multiplier & reward coins!
        this.comboTimer = stats.comboDuration;
        this.comboCharge += result.clearedAmount;
        const nextTier = Math.min(
          stats.maxComboIndex,
          Math.floor(this.comboCharge / 14),
        );
        if (nextTier > this.comboTierIdx) {
          this.comboTierIdx = nextTier;
          const mult = COMBO_TIERS[this.comboTierIdx];
          this.maxComboReached = Math.max(this.maxComboReached, mult);
          this.audio.playComboChime(this.comboTierIdx);
          this.bodySquash = 0.24;
          if (mult >= 5) {
            this.hitstopTimer = 0.036;
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.14);
          }
          this.pushEvent(`${mult}x Combo!`, '#ffcf6e');
        }

        const mult = COMBO_TIERS[this.comboTierIdx];
        const earnedCoins = Math.round(
          (result.newlyClearedRoad * 1.0 + result.clearedAmount * 0.35) *
            mult *
            stats.coinValueMult,
        );
        if (earnedCoins > 0) {
          this.stageCoins += earnedCoins;
          this.save.coins += earnedCoins;
        }
        this.score += Math.round((result.clearedAmount * 14 + result.newlyClearedRoad * 28) * mult);
      }
    }

    // Combo decay
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboTimer = 0;
        this.comboCharge = 0;
        this.comboTierIdx = 0;
      }
    }

    // Subtle blade rumble & live curling snow wave inside the concave scoop
    this.bladeLift = THREE.MathUtils.damp(this.bladeLift, 0, 10, dt);
    this.plow.bladePivot.position.y = 0.36 + this.bladeLift * 0.04;
    const targetWave = snowIntensity01 > 0.02 ? Math.min(1, snowIntensity01 * 1.28) : 0;
    this.bladeSnowLoad = THREE.MathUtils.damp(this.bladeSnowLoad, targetWave, targetWave > this.bladeSnowLoad ? 10 : 4.2, dt);
    this.plow.updateSnowLoad(this.bladeSnowLoad);

    // Collect buried golden festive treats!
    for (const tr of this.treats) {
      if (tr.collected) continue;
      if (Math.hypot(this.truckX - tr.x, this.truckZ - tr.z) < 1.55 || Math.hypot(bladeX - tr.x, bladeZ - tr.z) < 1.35) {
        tr.collected = true;
        tr.group.visible = false;
        this.treatsFound++;
        const mult = COMBO_TIERS[this.comboTierIdx];
        const bonusCoins = Math.round(35 * stats.coinValueMult * Math.min(3, 1 + (mult - 1) * 0.25));
        this.stageCoins += bonusCoins;
        this.save.coins += bonusCoins;
        this.score += 250 * mult;
        this.boostEnergy = Math.min(1, this.boostEnergy + 0.45);
        this.comboTimer = stats.comboDuration;
        this.audio.playTreatPickup();
        this.spawnBurst(tr.x, 0.5, tr.z, 0, 1, 20, true);
        this.hitstopTimer = 0.042;
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.16);
        this.bodySquash = 0.26;
        this.pushEvent(`+${bonusCoins} Coins · Treat!`, '#ffcf6e');
      }
    }

    // Flush snowfield vertex updates once per frame max
    this.snowField.flushIfDirty();

    // Update audio loops
    this.audio.updateLoop(true, speedMag / stats.maxSpeed, snowIntensity01, this.isBoosting);

    // Auto-clear on spotless 100% (at 90%+ player can also click Finish anytime)
    const ratio = this.snowField.getClearedRatio();
    if (ratio >= 0.995) {
      this.completeStage();
      return;
    }

    // Smooth damped isometric follow camera + subtle look-ahead + decaying shake
    this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 11, dt);
    const shakeX = (Math.random() - 0.5) * this.shakeIntensity;
    const shakeZ = (Math.random() - 0.5) * this.shakeIntensity;
    _camTarget.set(
      this.truckX * 0.72 + fwdX * 1.15 + shakeX,
      0.3,
      this.truckZ * 0.72 + fwdZ * 1.15 + shakeZ,
    );
    _camOffset.set(22, 22.5, 22);
    _camDesired.copy(_camTarget).add(_camOffset);

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 5.2, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 5.2, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 5.2, dt);
    this.camera.lookAt(_camTarget.x, _camTarget.y, _camTarget.z);

    // Periodic save flush
    if (Math.floor(this.elapsedSec) !== Math.floor(this.elapsedSec - dt) && Math.floor(this.elapsedSec) % 5 === 0) {
      persistSave(this.save);
    }

    // Smooth zoom damping
    if (Math.abs(this.zoomLevel - this.targetZoom) > 0.001) {
      this.zoomLevel = THREE.MathUtils.damp(this.zoomLevel, this.targetZoom, 8, dt);
      this.camera.zoom = this.zoomLevel;
      this.camera.updateProjectionMatrix();
    }

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.06) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private emitHud(): void {
    const ratio = this.snowField.getClearedRatio();
    const stats = getDerivedStats(this.save.upgrades);
    const speedMag = Math.hypot(this.truckVelX, this.truckVelZ);
    const pct = Math.min(100, Math.round(ratio * 100));

    this.onHudUpdate({
      mode: this.mode,
      stageId: this.stage.id,
      stageName: this.stage.name,
      stageSubtitle: this.stage.subtitle,
      clearedPercent: pct,
      clearedCells: this.snowField.clearedRoadCells,
      totalRoadCells: this.snowField.totalRoadCells,
      score: this.score,
      stageCoins: this.stageCoins,
      totalCoins: this.save.coins,
      combo: COMBO_TIERS[this.comboTierIdx],
      comboTimer01: this.comboTimer > 0 ? Math.min(1, this.comboTimer / stats.comboDuration) : 0,
      maxComboReached: this.maxComboReached,
      boostEnergy01: this.boostEnergy,
      isBoosting: this.isBoosting,
      elapsedSec: this.elapsedSec,
      parTimeSec: this.stage.parTimeSec,
      treatsFound: this.treatsFound,
      treatsTotal: this.treats.length,
      canFinishEarly: ratio >= STAGE_CLEAR_RATIO && this.mode === 'playing',
      isSpotless: ratio >= 0.995,
      muted: this.save.muted,
      speedKmh: Math.round(speedMag * 4.5),
      stageBonusEarned: this.stageBonusEarned,
      spotlessBonusEarned: this.spotlessBonusEarned,
      parBonusEarned: this.parBonusEarned,
      floatingEvent: this.floatingEvent,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private readonly loop = (ts: number): void => {
    if (this.disposed) return;
    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.loop(performance.now()));
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private readonly handleResize = (): void => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const aspect = width / Math.max(1, height);
    const frustum = 14.5;
    this.camera.left = (-frustum * aspect) / 2;
    this.camera.right = (frustum * aspect) / 2;
    this.camera.top = frustum / 2;
    this.camera.bottom = -frustum / 2;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  };

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'Space'
    ) {
      e.preventDefault();
    }
    this.keysHeld.add(e.code);
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private readonly handleBlur = (): void => {
    this.keysHeld.clear();
    this.virtualInputX = 0;
    this.virtualInputY = 0;
    this.virtualBoost = false;
  };

  private readonly handleWheel = (e: WheelEvent): void => {
    if (this.mode !== 'playing') return;
    e.preventDefault();
    this.adjustZoom(e.deltaY > 0 ? -0.07 : 0.07);
  };

  private readonly handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private readonly handleContextRestored = (): void => {
    this.handleResize();
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.renderer.domElement.addEventListener('wheel', this.handleWheel, { passive: false });
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    persistSave(this.save);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.renderer.domElement.removeEventListener('wheel', this.handleWheel);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.audio.dispose();
    this.snowField.dispose();
    this.textures.dispose();
    this.fallingSnowGeo.dispose();
    this.sparkleGeo.dispose();
    this.sparkleMat.dispose();
    this.snowBurstMesh.geometry.dispose();
    (this.snowBurstMesh.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

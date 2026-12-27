export type GameMode = 'title' | 'playing' | 'paused' | 'stageClear';

export type UpgradeId =
  | 'bladeWidth'
  | 'engineTorque'
  | 'turboBoost'
  | 'comboHold'
  | 'snowValue'
  | 'tireChains';

export type UpgradeLevels = Record<UpgradeId, number>;

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costMultiplier: number;
  effectLabel: (level: number) => string;
}

export interface RoadRect {
  x: number;
  z: number;
  w: number;
  d: number;
  depth?: number;
}

export interface CabinSpec {
  x: number;
  z: number;
  rotY: number;
  style: 'chalet' | 'cottage' | 'bakery' | 'lodge';
  scale?: number;
}

export interface PropSpec {
  x: number;
  z: number;
  kind: 'pine' | 'lamp' | 'snowman' | 'stall' | 'mailbox' | 'woodrack' | 'rock' | 'bench';
  rotY?: number;
  scale?: number;
}

export interface FenceSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
}

export interface StageDef {
  id: number;
  name: string;
  subtitle: string;
  parTimeSec: number;
  completionBonus: number;
  spotlessBonus: number;
  spawn: { x: number; z: number; rotY: number };
  roads: RoadRect[];
  cabins: CabinSpec[];
  props: PropSpec[];
  fences: FenceSegment[];
  treatCount: number;
  baseSnowDepth: number;
  driftStrength: number;
  ambientSky: number;
  fogColor: number;
  sunColor: number;
  sunPos: [number, number, number];
}

export interface StageRecord {
  bestScore: number;
  bestTimeSec: number;
  bestCombo: number;
  bestPercent: number;
  cleared: boolean;
}

export interface SaveData {
  coins: number;
  upgrades: UpgradeLevels;
  currentStage: number;
  unlockedStage: number;
  muted: boolean;
  records: Record<number, StageRecord>;
}

export interface FloatingEvent {
  id: number;
  text: string;
  color: string;
}

export interface HudSnapshot {
  mode: GameMode;
  stageId: number;
  stageName: string;
  stageSubtitle: string;
  clearedPercent: number;
  clearedCells: number;
  totalRoadCells: number;
  score: number;
  stageCoins: number;
  totalCoins: number;
  combo: number;
  comboTimer01: number;
  maxComboReached: number;
  boostEnergy01: number;
  isBoosting: boolean;
  elapsedSec: number;
  parTimeSec: number;
  treatsFound: number;
  treatsTotal: number;
  canFinishEarly: boolean;
  isSpotless: boolean;
  muted: boolean;
  speedKmh: number;
  stageBonusEarned: number;
  spotlessBonusEarned: number;
  parBonusEarned: number;
  floatingEvent: FloatingEvent | null;
}

export interface CircleCollider {
  x: number;
  z: number;
  r: number;
}

export interface BoxCollider {
  x: number;
  z: number;
  hw: number;
  hd: number;
}

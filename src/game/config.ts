import { StageDef, UpgradeDef, UpgradeId, UpgradeLevels } from './types';

export const PLAY_AREA_SIZE = 28;
export const HALF_AREA = PLAY_AREA_SIZE / 2;
export const SNOW_GRID = 44;
export const CELL_SIZE = PLAY_AREA_SIZE / SNOW_GRID;

export const CLEAR_THRESHOLD = 0.08;
export const STAGE_CLEAR_RATIO = 0.90;

export const COMBO_TIERS = [1, 2, 3, 5, 8, 12];

export const DEFAULT_UPGRADES: UpgradeLevels = {
  bladeWidth: 1,
  engineTorque: 1,
  turboBoost: 1,
  comboHold: 1,
  snowValue: 1,
  tireChains: 1,
};

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    id: 'bladeWidth',
    name: 'Blade Width',
    description: 'Widens the steel plow blade to carve broader lanes each pass.',
    maxLevel: 5,
    baseCost: 75,
    costMultiplier: 1.75,
    effectLabel: (lv) => `${(1.85 + (lv - 1) * 0.42).toFixed(2)}m`,
  },
  {
    id: 'engineTorque',
    name: 'Engine Torque',
    description: 'Raises top speed and pushes effortlessly through deep drifts.',
    maxLevel: 5,
    baseCost: 65,
    costMultiplier: 1.7,
    effectLabel: (lv) => `${Math.round((5.4 + (lv - 1) * 0.85) * 4.5)} km/h`,
  },
  {
    id: 'turboBoost',
    name: 'Turbo Auger',
    description: 'Stronger boost surge that blasts stubborn powder far aside.',
    maxLevel: 5,
    baseCost: 85,
    costMultiplier: 1.75,
    effectLabel: (lv) => `+${Math.round(35 + (lv - 1) * 14)}%`,
  },
  {
    id: 'comboHold',
    name: 'Combo Hold',
    description: 'Keeps multipliers active longer between turns and unlocks higher caps.',
    maxLevel: 5,
    baseCost: 90,
    costMultiplier: 1.8,
    effectLabel: (lv) => `${(2.6 + (lv - 1) * 0.7).toFixed(1)}s · x${COMBO_TIERS[Math.min(COMBO_TIERS.length - 1, lv)]}`,
  },
  {
    id: 'snowValue',
    name: 'Warmth Value',
    description: 'Earns extra coins for every drift cleared and buried treat uncovered.',
    maxLevel: 5,
    baseCost: 100,
    costMultiplier: 1.85,
    effectLabel: (lv) => `${(1 + (lv - 1) * 0.35).toFixed(2)}x`,
  },
  {
    id: 'tireChains',
    name: 'Tire Chains',
    description: 'Sharper steering grip and tighter cornering across packed snow.',
    maxLevel: 5,
    baseCost: 60,
    costMultiplier: 1.65,
    effectLabel: (lv) => `+${Math.round((lv - 1) * 20)}% grip`,
  },
];

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number {
  const def = UPGRADE_DEFS.find((u) => u.id === id);
  if (!def || currentLevel >= def.maxLevel) return 0;
  return Math.round((def.baseCost * Math.pow(def.costMultiplier, currentLevel - 1)) / 5) * 5;
}

export function getDerivedStats(upgrades: UpgradeLevels) {
  return {
    bladeWidth: 1.85 + (upgrades.bladeWidth - 1) * 0.42,
    maxSpeed: 5.4 + (upgrades.engineTorque - 1) * 0.85,
    accel: 12.5 + (upgrades.engineTorque - 1) * 2.2,
    driftResistance: 0.42 + (upgrades.engineTorque - 1) * 0.08,
    boostMult: 1.35 + (upgrades.turboBoost - 1) * 0.14,
    boostDrainRate: Math.max(0.28, 0.56 - (upgrades.turboBoost - 1) * 0.06),
    boostRechargeRate: 0.28 + (upgrades.turboBoost - 1) * 0.075,
    comboDuration: 2.6 + (upgrades.comboHold - 1) * 0.7,
    maxComboIndex: Math.min(COMBO_TIERS.length - 1, upgrades.comboHold),
    coinValueMult: 1 + (upgrades.snowValue - 1) * 0.35,
    turnRate: 4.8 + (upgrades.tireChains - 1) * 0.78,
    lateralGrip: 6.2 + (upgrades.tireChains - 1) * 1.4,
  };
}

export const STAGES: StageDef[] = [
  {
    id: 0,
    name: 'Pinebrook Lane',
    subtitle: 'Village lane & bakery square',
    parTimeSec: 95,
    completionBonus: 180,
    spotlessBonus: 140,
    spawn: { x: -7.5, z: 0, rotY: Math.PI / 2 },
    baseSnowDepth: 0.92,
    driftStrength: 0.35,
    treatCount: 5,
    ambientSky: 0x6f8bab,
    fogColor: 0x7c97b5,
    sunColor: 0xffb866,
    sunPos: [22, 16, 12],
    roads: [
      { x: 0, z: 0, w: 20, d: 4.4, depth: 0.9 },
      { x: 0, z: 0, w: 7.4, d: 7.8, depth: 1.05 },
      { x: -5.2, z: -5.4, w: 3.4, d: 6.6, depth: 0.95 },
      { x: 5.2, z: 5.4, w: 3.4, d: 6.6, depth: 0.98 },
      { x: 5.2, z: -4.2, w: 3.4, d: 4.6, depth: 0.9 },
    ],
    cabins: [
      { x: -5.6, z: -10.3, rotY: 0, style: 'bakery', scale: 1.05 },
      { x: 5.8, z: -8.6, rotY: 0, style: 'cottage', scale: 0.95 },
      { x: -6.8, z: 6.8, rotY: Math.PI, style: 'chalet', scale: 1.02 },
      { x: 10.6, z: 6.6, rotY: -Math.PI / 2, style: 'cottage', scale: 0.9 },
    ],
    props: [
      { x: 0, z: 0, kind: 'snowman', scale: 0.95 },
      { x: -9.8, z: -3.2, kind: 'lamp' },
      { x: 9.8, z: 3.2, kind: 'lamp' },
      { x: -2.2, z: 4.6, kind: 'lamp' },
      { x: 2.2, z: -4.6, kind: 'lamp' },
      { x: -3.1, z: -5.8, kind: 'mailbox' },
      { x: 7.5, z: -5.4, kind: 'woodrack', rotY: -Math.PI / 2 },
      { x: -2.9, z: 6.4, kind: 'bench', rotY: Math.PI / 2 },
      { x: -11.4, z: -8.8, kind: 'pine', scale: 1.15 },
      { x: -12.0, z: 4.5, kind: 'pine', scale: 1.0 },
      { x: -11.0, z: 9.8, kind: 'pine', scale: 1.2 },
      { x: 11.4, z: -8.5, kind: 'pine', scale: 1.18 },
      { x: 12.1, z: -2.8, kind: 'pine', scale: 0.95 },
      { x: 0.2, z: -10.8, kind: 'pine', scale: 1.08 },
      { x: 0.4, z: 10.5, kind: 'pine', scale: 1.12 },
      { x: -9.5, z: 10.9, kind: 'rock', scale: 1.0 },
      { x: 9.2, z: 10.8, kind: 'rock', scale: 0.9 },
      { x: -0.2, z: -7.5, kind: 'rock', scale: 0.8 },
    ],
    fences: [
      { x1: -10.5, z1: -3.2, x2: -7.6, z2: -3.2 },
      { x1: -2.8, z1: -3.2, x2: 2.8, z2: -3.2 },
      { x1: 7.5, z1: -3.2, x2: 10.5, z2: -3.2 },
      { x1: -10.5, z1: 3.2, x2: -4.6, z2: 3.2 },
    ],
  },
  {
    id: 1,
    name: 'Frostmarket Square',
    subtitle: 'Alpine market plaza & crossroads',
    parTimeSec: 120,
    completionBonus: 260,
    spotlessBonus: 200,
    spawn: { x: 0, z: 8.6, rotY: 0 },
    baseSnowDepth: 1.08,
    driftStrength: 0.48,
    treatCount: 7,
    ambientSky: 0x5c7596,
    fogColor: 0x6982a1,
    sunColor: 0xffb35e,
    sunPos: [-20, 15, 16],
    roads: [
      { x: 0, z: 0, w: 12.2, d: 12.2, depth: 1.15 },
      { x: 0, z: 0, w: 22.0, d: 3.8, depth: 0.98 },
      { x: 0, z: 0, w: 3.8, d: 21.0, depth: 0.98 },
      { x: -7.8, z: 7.2, w: 4.8, d: 3.4, depth: 1.02 },
      { x: 7.8, z: -7.2, w: 4.8, d: 3.4, depth: 1.05 },
    ],
    cabins: [
      { x: -8.6, z: -8.8, rotY: 0.35, style: 'lodge', scale: 1.0 },
      { x: 8.6, z: 8.8, rotY: -Math.PI + 0.3, style: 'bakery', scale: 1.0 },
      { x: -9.8, z: 10.6, rotY: Math.PI, style: 'cottage', scale: 0.88 },
      { x: 9.8, z: -10.8, rotY: 0, style: 'chalet', scale: 0.92 },
    ],
    props: [
      { x: 0, z: 0, kind: 'snowman', scale: 1.08 },
      { x: -4.2, z: -4.2, kind: 'stall', rotY: Math.PI / 4 },
      { x: 4.2, z: -4.2, kind: 'stall', rotY: -Math.PI / 4 },
      { x: -4.2, z: 4.2, kind: 'stall', rotY: (3 * Math.PI) / 4 },
      { x: 4.2, z: 4.2, kind: 'stall', rotY: -(3 * Math.PI) / 4 },
      { x: -6.8, z: -2.4, kind: 'lamp' },
      { x: 6.8, z: -2.4, kind: 'lamp' },
      { x: -6.8, z: 2.4, kind: 'lamp' },
      { x: 6.8, z: 2.4, kind: 'lamp' },
      { x: -2.6, z: 7.4, kind: 'bench', rotY: Math.PI / 2 },
      { x: 2.6, z: -7.4, kind: 'bench', rotY: Math.PI / 2 },
      { x: -12.1, z: -4.5, kind: 'pine', scale: 1.1 },
      { x: -12.4, z: 3.5, kind: 'pine', scale: 1.15 },
      { x: 12.1, z: -4.2, kind: 'pine', scale: 1.05 },
      { x: 12.3, z: 4.0, kind: 'pine', scale: 1.2 },
      { x: -4.8, z: -11.4, kind: 'pine', scale: 1.08 },
      { x: 4.8, z: 11.4, kind: 'pine', scale: 1.1 },
      { x: -11.8, z: -11.2, kind: 'rock', scale: 1.1 },
      { x: 11.6, z: 11.2, kind: 'rock', scale: 1.0 },
    ],
    fences: [
      { x1: -10.8, z1: -2.8, x2: -7.2, z2: -2.8 },
      { x1: 7.2, z1: 2.8, x2: 10.8, z2: 2.8 },
    ],
  },
  {
    id: 2,
    name: 'Summit Chalet Loop',
    subtitle: 'Deep powder drifts & lodge courtyard',
    parTimeSec: 135,
    completionBonus: 360,
    spotlessBonus: 280,
    spawn: { x: 0, z: 8.2, rotY: Math.PI / 2 },
    baseSnowDepth: 1.24,
    driftStrength: 0.56,
    treatCount: 9,
    ambientSky: 0x6f6882,
    fogColor: 0x7b718c,
    sunColor: 0xffa663,
    sunPos: [22, 13, -12],
    roads: [
      { x: 0, z: -7.6, w: 18.6, d: 4.0, depth: 1.32 },
      { x: 0, z: 7.6, w: 18.6, d: 4.0, depth: 1.25 },
      { x: -7.6, z: 0, w: 4.0, d: 18.6, depth: 1.3 },
      { x: 7.6, z: 0, w: 4.0, d: 18.6, depth: 1.28 },
      { x: 0, z: 0, w: 8.0, d: 8.0, depth: 1.4 },
      { x: 0, z: 0, w: 18.0, d: 3.0, depth: 1.22 },
      { x: 0, z: 0, w: 3.0, d: 18.0, depth: 1.22 },
    ],
    cabins: [
      { x: 0, z: -11.9, rotY: 0, style: 'lodge', scale: 1.15 },
      { x: -11.8, z: -6.2, rotY: Math.PI / 2, style: 'chalet', scale: 0.96 },
      { x: 11.8, z: 6.2, rotY: -Math.PI / 2, style: 'bakery', scale: 0.96 },
    ],
    props: [
      { x: -4.1, z: -4.1, kind: 'pine', scale: 0.92 },
      { x: 4.1, z: -4.1, kind: 'pine', scale: 0.88 },
      { x: -4.1, z: 4.1, kind: 'pine', scale: 0.9 },
      { x: 4.1, z: 4.1, kind: 'snowman', scale: 1.0 },
      { x: -10.3, z: 0, kind: 'lamp' },
      { x: 10.3, z: 0, kind: 'lamp' },
      { x: 0, z: 10.3, kind: 'lamp' },
      { x: -5.4, z: -10.3, kind: 'lamp' },
      { x: 5.4, z: -10.3, kind: 'lamp' },
      { x: -11.2, z: 2.8, kind: 'woodrack', rotY: Math.PI / 2 },
      { x: 11.2, z: -2.8, kind: 'woodrack', rotY: -Math.PI / 2 },
      { x: -11.8, z: 10.8, kind: 'pine', scale: 1.2 },
      { x: 11.8, z: -10.8, kind: 'pine', scale: 1.22 },
      { x: -12.4, z: 6.8, kind: 'rock', scale: 1.05 },
      { x: 12.4, z: -6.8, kind: 'rock', scale: 1.1 },
    ],
    fences: [
      { x1: -10.5, z1: 10.5, x2: -2.5, z2: 10.5 },
      { x1: 2.5, z1: 10.5, x2: 10.5, z2: 10.5 },
    ],
  },
];

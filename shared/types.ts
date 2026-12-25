export type AgeLevel = '4-5' | '6-7' | '8-9' | '10-11' | '12+';

export const AGE_LEVELS: readonly { id: AgeLevel; label: string; subtitle: string }[] = [
  { id: '4-5', label: 'Ages 4–5', subtitle: 'Kindergarten · Simple words & concrete ideas' },
  { id: '6-7', label: 'Ages 6–7', subtitle: 'Early Elementary · Clear recall & short sentences' },
  { id: '8-9', label: 'Ages 8–9', subtitle: 'Elementary · Cause & effect, main ideas' },
  { id: '10-11', label: 'Ages 10–11', subtitle: 'Upper Elementary · Deeper concepts & logic' },
  { id: '12+', label: 'Ages 12+', subtitle: 'Middle School+ · Synthesis & subject terms' },
] as const;

export type BiomeId = 'meadow' | 'glacier' | 'volcano' | 'nebula' | 'blossom';

export type MusicMood = 'adventurous' | 'playful' | 'mysterious' | 'cozy';

export interface BiomeDefinition {
  id: BiomeId;
  name: string;
  tagline: string;
  defaultMood: MusicMood;
  unlockLevel: number;
  palette: {
    groundA: string;
    groundB: string;
    path: string;
    waterA: string;
    waterB: string;
    treeTrunk: string;
    treeLeafA: string;
    treeLeafB: string;
    rockA: string;
    rockB: string;
    accent: string;
    skyTop: string;
    skyBottom: string;
  };
  bossName: string;
  bossKind: EnemyKind;
}

export const BIOMES: Record<BiomeId, BiomeDefinition> = {
  meadow: {
    id: 'meadow',
    name: 'Sunlit Meadow',
    tagline: 'Rolling green hills, flower paths, and sparkling brooks.',
    defaultMood: 'adventurous',
    unlockLevel: 1,
    palette: {
      groundA: '#58b84c',
      groundB: '#4da842',
      path: '#d7b97c',
      waterA: '#3b9be8',
      waterB: '#63b9ff',
      treeTrunk: '#7b4d2b',
      treeLeafA: '#2d7a36',
      treeLeafB: '#3e9946',
      rockA: '#8b95a5',
      rockB: '#6b7485',
      accent: '#facc15',
      skyTop: '#38bdf8',
      skyBottom: '#bae6fd',
    },
    bossName: 'Bramble King',
    bossKind: 'vinebit',
  },
  blossom: {
    id: 'blossom',
    name: 'Blossom Grove',
    tagline: 'Pink petals drifting over tranquil bridges and lantern trails.',
    defaultMood: 'cozy',
    unlockLevel: 1,
    palette: {
      groundA: '#68bd65',
      groundB: '#5cae59',
      path: '#e6d3b3',
      waterA: '#4fb8d9',
      waterB: '#7ad4ed',
      treeTrunk: '#6e453b',
      treeLeafA: '#f472b6',
      treeLeafB: '#fbcfe8',
      rockA: '#94a3b8',
      rockB: '#64748b',
      accent: '#fb7185',
      skyTop: '#f9a8d4',
      skyBottom: '#fef3c7',
    },
    bossName: 'Petal Sprite',
    bossKind: 'bubblegloom',
  },
  glacier: {
    id: 'glacier',
    name: 'Frostpeak Tundra',
    tagline: 'Crystalline ice ponds, snowdrifts, and aurora skies.',
    defaultMood: 'mysterious',
    unlockLevel: 2,
    palette: {
      groundA: '#dbeafe',
      groundB: '#bfdbfe',
      path: '#93c5fd',
      waterA: '#0284c7',
      waterB: '#38bdf8',
      treeTrunk: '#475569',
      treeLeafA: '#1d4ed8',
      treeLeafB: '#60a5fa',
      rockA: '#cbd5e1',
      rockB: '#64748b',
      accent: '#38bdf8',
      skyTop: '#1e3a8a',
      skyBottom: '#7dd3fc',
    },
    bossName: 'Glacier Warden',
    bossKind: 'bonecaster',
  },
  volcano: {
    id: 'volcano',
    name: 'Ember Caldera',
    tagline: 'Basalt trails, glowing lava pools, and fiery guardians.',
    defaultMood: 'adventurous',
    unlockLevel: 3,
    palette: {
      groundA: '#57534e',
      groundB: '#44403c',
      path: '#a8a29e',
      waterA: '#ea580c',
      waterB: '#fbbf24',
      treeTrunk: '#292524',
      treeLeafA: '#dc2626',
      treeLeafB: '#f97316',
      rockA: '#78716c',
      rockB: '#292524',
      accent: '#f97316',
      skyTop: '#7c2d12',
      skyBottom: '#fb923c',
    },
    bossName: 'Cinder Lord',
    bossKind: 'emberfiend',
  },
  nebula: {
    id: 'nebula',
    name: 'Starlight Nebula',
    tagline: 'Floating stardust islands, glowing crystals, and cosmic creatures.',
    defaultMood: 'playful',
    unlockLevel: 4,
    palette: {
      groundA: '#3b2c66',
      groundB: '#2e2152',
      path: '#7c6aa8',
      waterA: '#ec4899',
      waterB: '#a855f7',
      treeTrunk: '#1e1b4b',
      treeLeafA: '#22d3ee',
      treeLeafB: '#c084fc',
      rockA: '#6366f1',
      rockB: '#312e81',
      accent: '#c084fc',
      skyTop: '#0f172a',
      skyBottom: '#4c1d95',
    },
    bossName: 'Astral Owl',
    bossKind: 'starwisp',
  },
};

export type SpellId = 'fireball' | 'frostbolt' | 'spark' | 'quake';

export interface SpellDefinition {
  id: SpellId;
  name: string;
  description: string;
  baseDamage: number;
  color: string;
  accentColor: string;
  effect: 'burn' | 'chill' | 'lucky' | 'shield';
}

export const SPELLS: Record<SpellId, SpellDefinition> = {
  fireball: {
    id: 'fireball',
    name: 'Fireball',
    description: 'High burst damage (34 DMG)',
    baseDamage: 34,
    color: '#f97316',
    accentColor: '#fde047',
    effect: 'burn',
  },
  frostbolt: {
    id: 'frostbolt',
    name: 'Frostbolt',
    description: '24 DMG + chills foe (-40% next hit)',
    baseDamage: 24,
    color: '#38bdf8',
    accentColor: '#e0f2fe',
    effect: 'chill',
  },
  spark: {
    id: 'spark',
    name: 'Star Spark',
    description: '26 DMG + drops +5 bonus coins',
    baseDamage: 26,
    color: '#facc15',
    accentColor: '#fef9c3',
    effect: 'lucky',
  },
  quake: {
    id: 'quake',
    name: 'Terra Shield',
    description: '22 DMG + raises a 12-DMG shield',
    baseDamage: 22,
    color: '#4ade80',
    accentColor: '#bbf7d0',
    effect: 'shield',
  },
};

export type EnemyKind = 'vinebit' | 'bubblegloom' | 'bonecaster' | 'emberfiend' | 'starwisp';

export interface EnemyArchetype {
  kind: EnemyKind;
  name: string;
  maxHp: number;
  attack: number;
  xpReward: number;
  coinReward: number;
  primaryColor: string;
  secondaryColor: string;
  eyeColor: string;
}

export const ENEMY_ARCHETYPES: Record<EnemyKind, EnemyArchetype> = {
  vinebit: {
    kind: 'vinebit',
    name: 'VineBit',
    maxHp: 75,
    attack: 16,
    xpReward: 35,
    coinReward: 12,
    primaryColor: '#22c55e',
    secondaryColor: '#15803d',
    eyeColor: '#fef08a',
  },
  bubblegloom: {
    kind: 'bubblegloom',
    name: 'BubbleGloom',
    maxHp: 85,
    attack: 18,
    xpReward: 40,
    coinReward: 15,
    primaryColor: '#38bdf8',
    secondaryColor: '#0284c7',
    eyeColor: '#ffffff',
  },
  bonecaster: {
    kind: 'bonecaster',
    name: 'BoneCaster',
    maxHp: 95,
    attack: 22,
    xpReward: 50,
    coinReward: 18,
    primaryColor: '#e2e8f0',
    secondaryColor: '#64748b',
    eyeColor: '#a855f7',
  },
  emberfiend: {
    kind: 'emberfiend',
    name: 'EmberFiend',
    maxHp: 105,
    attack: 24,
    xpReward: 60,
    coinReward: 22,
    primaryColor: '#ef4444',
    secondaryColor: '#f97316',
    eyeColor: '#fef08a',
  },
  starwisp: {
    kind: 'starwisp',
    name: 'StarWisp',
    maxHp: 115,
    attack: 26,
    xpReward: 75,
    coinReward: 28,
    primaryColor: '#a855f7',
    secondaryColor: '#22d3ee',
    eyeColor: '#fde047',
  },
};

/**
 * 16x16 palette-indexed pixel sprite for the player hero.
 * Each row is a 16-char string; '.' is transparent, '0'-'9'/'a'-'f' index into `palette`.
 */
export interface HeroSpriteSpec {
  id: string;
  name: string;
  prompt: string;
  palette: Record<string, string>;
  front: string[];
  back: string[];
  side: string[];
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  topicTag: string;
}

export interface StudyDeck {
  id: string;
  shareId: string;
  title: string;
  sourceNotes: string;
  ageLevel: AgeLevel;
  biome: BiomeId;
  mood: MusicMood;
  questions: QuizQuestion[];
  createdAt: string;
}

export interface PlayerProfile {
  username: string;
  isGuest: boolean;
  level: number;
  xp: number;
  coins: number;
  potions: number;
  maxHp: number;
  spellPowerBonus: number;
  defeatedBosses: BiomeId[];
  hero: HeroSpriteSpec;
  activeBiome: BiomeId;
  activeMood: MusicMood;
}

export interface AuthUser {
  id: string;
  username: string;
}

export function xpForNextLevel(level: number): number {
  return 80 + (level - 1) * 45;
}

export function applyXpGain(
  level: number,
  xp: number,
  gainedXp: number,
): { level: number; xp: number; leveledUp: boolean } {
  let currentLevel = level;
  let currentXp = xp + gainedXp;
  let leveledUp = false;

  while (currentXp >= xpForNextLevel(currentLevel)) {
    currentXp -= xpForNextLevel(currentLevel);
    currentLevel += 1;
    leveledUp = true;
  }

  return { level: currentLevel, xp: currentXp, leveledUp };
}

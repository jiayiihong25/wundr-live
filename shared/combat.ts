import {
  ENEMY_ARCHETYPES,
  SPELLS,
  type EnemyKind,
  type SpellId,
} from './types.js';

export type BattlePhase =
  | 'choose_spell'
  | 'answering'
  | 'animating_player'
  | 'animating_enemy'
  | 'victory'
  | 'defeat';

export interface BattleEnemy {
  id: string;
  kind: EnemyKind;
  name: string;
  isBoss: boolean;
  hp: number;
  maxHp: number;
  attack: number;
  xpReward: number;
  coinReward: number;
  chilledTurns: number;
}

export interface BattleState {
  phase: BattlePhase;
  playerHp: number;
  playerMaxHp: number;
  playerShield: number;
  playerSpellBonus: number;
  potions: number;
  enemy: BattleEnemy;
  selectedSpell: SpellId | null;
  streak: number;
  bonusCoins: number;
  correctCount: number;
  wrongCount: number;
  lastLog: string;
}

export function createBattleEnemy(
  id: string,
  kind: EnemyKind,
  playerLevel: number,
  isBoss: boolean,
  customName?: string,
): BattleEnemy {
  const base = ENEMY_ARCHETYPES[kind];
  const levelScale = 1 + Math.max(0, playerLevel - 1) * 0.12;
  const bossMultiplier = isBoss ? 1.55 : 1;

  const maxHp = Math.round(base.maxHp * levelScale * bossMultiplier);
  const attack = Math.round(base.attack * levelScale * (isBoss ? 1.25 : 1));

  return {
    id,
    kind,
    name: customName ?? (isBoss ? `Boss ${base.name}` : base.name),
    isBoss,
    hp: maxHp,
    maxHp,
    attack,
    xpReward: Math.round(base.xpReward * (isBoss ? 2.2 : 1)),
    coinReward: Math.round(base.coinReward * (isBoss ? 2.5 : 1)),
    chilledTurns: 0,
  };
}

export function createInitialBattleState(params: {
  playerHp: number;
  playerMaxHp: number;
  playerSpellBonus: number;
  potions: number;
  enemy: BattleEnemy;
}): BattleState {
  return {
    phase: 'choose_spell',
    playerHp: params.playerHp,
    playerMaxHp: params.playerMaxHp,
    playerShield: 0,
    playerSpellBonus: params.playerSpellBonus,
    potions: params.potions,
    enemy: params.enemy,
    selectedSpell: null,
    streak: 0,
    bonusCoins: 0,
    correctCount: 0,
    wrongCount: 0,
    lastLog: params.enemy.isBoss
      ? `A mighty ${params.enemy.name} guards the realm! Pick a spell!`
      : `A wild ${params.enemy.name} appeared! Pick a spell to cast.`,
  };
}

export function selectSpell(state: BattleState, spellId: SpellId): BattleState {
  if (state.phase !== 'choose_spell') return state;
  return {
    ...state,
    phase: 'answering',
    selectedSpell: spellId,
    lastLog: `Answer to charge your ${SPELLS[spellId].name}!`,
  };
}

export function resolveQuizAnswer(
  state: BattleState,
  isCorrect: boolean,
): {
  next: BattleState;
  damageDealt: number;
  damageTaken: number;
  coinsEarned: number;
} {
  if (state.phase !== 'answering' || !state.selectedSpell) {
    return { next: state, damageDealt: 0, damageTaken: 0, coinsEarned: 0 };
  }

  const spell = SPELLS[state.selectedSpell];

  if (isCorrect) {
    const nextStreak = state.streak + 1;
    const streakBonus = nextStreak >= 3 ? 6 : nextStreak === 2 ? 3 : 0;
    const damageDealt = spell.baseDamage + state.playerSpellBonus + streakBonus;
    const nextEnemyHp = Math.max(0, state.enemy.hp - damageDealt);
    const chilledTurns = spell.effect === 'chill' ? 2 : Math.max(0, state.enemy.chilledTurns - 1);
    const coinsEarned = spell.effect === 'lucky' ? 5 : 0;
    const addedShield = spell.effect === 'shield' ? 12 : 0;

    const won = nextEnemyHp <= 0;
    const streakText = nextStreak >= 2 ? ` (${nextStreak}x streak!)` : '';

    return {
      damageDealt,
      damageTaken: 0,
      coinsEarned,
      next: {
        ...state,
        phase: won ? 'victory' : 'choose_spell',
        playerShield: Math.min(30, state.playerShield + addedShield),
        streak: nextStreak,
        bonusCoins: state.bonusCoins + coinsEarned,
        correctCount: state.correctCount + 1,
        selectedSpell: null,
        enemy: {
          ...state.enemy,
          hp: nextEnemyHp,
          chilledTurns,
        },
        lastLog: won
          ? `${spell.name} dealt ${damageDealt} DMG! ${state.enemy.name} is defeated!`
          : `${spell.name} hit for ${damageDealt} DMG${streakText}!`,
      },
    };
  }

  // Wrong answer -> enemy counterattacks
  const chillMultiplier = state.enemy.chilledTurns > 0 ? 0.6 : 1;
  const rawDamage = Math.max(6, Math.round(state.enemy.attack * chillMultiplier));
  const absorbed = Math.min(state.playerShield, rawDamage);
  const damageTaken = rawDamage - absorbed;
  const nextPlayerHp = Math.max(0, state.playerHp - damageTaken);
  const lost = nextPlayerHp <= 0;

  return {
    damageDealt: 0,
    damageTaken,
    coinsEarned: 0,
    next: {
      ...state,
      phase: lost ? 'defeat' : 'choose_spell',
      playerHp: nextPlayerHp,
      playerShield: state.playerShield - absorbed,
      streak: 0,
      wrongCount: state.wrongCount + 1,
      selectedSpell: null,
      enemy: {
        ...state.enemy,
        chilledTurns: Math.max(0, state.enemy.chilledTurns - 1),
      },
      lastLog: lost
        ? `${state.enemy.name} struck for ${damageTaken} DMG! Rest at the shrine and try again.`
        : absorbed > 0
          ? `${state.enemy.name} attacked! Shield blocked ${absorbed}, you took ${damageTaken} DMG.`
          : `${state.enemy.name} countered for ${damageTaken} DMG!`,
    },
  };
}

export function usePotionInBattle(state: BattleState): BattleState {
  if (state.phase !== 'choose_spell') return state;
  if (state.potions <= 0 || state.playerHp >= state.playerMaxHp) return state;

  const healAmount = Math.round(state.playerMaxHp * 0.45);
  const nextHp = Math.min(state.playerMaxHp, state.playerHp + healAmount);

  return {
    ...state,
    playerHp: nextHp,
    potions: state.potions - 1,
    lastLog: `Drank a Berry Potion and restored ${nextHp - state.playerHp} HP!`,
  };
}

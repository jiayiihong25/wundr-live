import { describe, it, expect } from 'vitest';
import { applyXpGain, xpForNextLevel } from '../shared/types.js';
import {
  createBattleEnemy,
  createInitialBattleState,
  resolveQuizAnswer,
  selectSpell,
  usePotionInBattle,
} from '../shared/combat.js';
import {
  collidesWithWorld,
  generateWorldMap,
  moveWithCollision,
  TILE_SIZE,
} from '../shared/world.js';

describe('XP progression', () => {
  it('levels up and carries over remaining XP', () => {
    const needed = xpForNextLevel(1);
    const res = applyXpGain(1, 0, needed + 25);
    expect(res.level).toBe(2);
    expect(res.xp).toBe(25);
    expect(res.leveledUp).toBe(true);
  });
});

describe('Turn-based combat state machine', () => {
  it('applies distinct spell effects and streak bonuses on correct answers', () => {
    const enemy = createBattleEnemy('e1', 'vinebit', 1, false);
    let state = createInitialBattleState({
      playerHp: 100,
      playerMaxHp: 100,
      playerSpellBonus: 0,
      potions: 2,
      enemy,
    });

    // Frostbolt chills the enemy
    state = selectSpell(state, 'frostbolt');
    const first = resolveQuizAnswer(state, true);
    expect(first.damageDealt).toBe(24);
    expect(first.next.enemy.chilledTurns).toBe(2);
    expect(first.next.streak).toBe(1);

    // Wrong answer while chilled takes reduced damage
    const secondPrompt = selectSpell(first.next, 'fireball');
    const miss = resolveQuizAnswer(secondPrompt, false);
    expect(miss.damageTaken).toBeLessThan(enemy.attack);
    expect(miss.next.streak).toBe(0);

    // Star Spark awards bonus coins
    const thirdPrompt = selectSpell(miss.next, 'spark');
    const sparkHit = resolveQuizAnswer(thirdPrompt, true);
    expect(sparkHit.coinsEarned).toBe(5);
    expect(sparkHit.next.bonusCoins).toBe(5);
  });

  it('allows healing with a potion only when injured', () => {
    const enemy = createBattleEnemy('e2', 'bubblegloom', 1, false);
    const state = createInitialBattleState({
      playerHp: 50,
      playerMaxHp: 100,
      playerSpellBonus: 0,
      potions: 1,
      enemy,
    });

    const healed = usePotionInBattle(state);
    expect(healed.playerHp).toBe(95);
    expect(healed.potions).toBe(0);

    // Cannot use another potion at 0 potions
    const noChange = usePotionInBattle(healed);
    expect(noChange.playerHp).toBe(95);
  });
});

describe('Tilemap world generation and collision', () => {
  it('spawns player on a walkable tile and blocks border walls', () => {
    const map = generateWorldMap('meadow');
    expect(collidesWithWorld(map, map.spawnX, map.spawnY, TILE_SIZE, TILE_SIZE)).toBe(false);
    expect(collidesWithWorld(map, 0, 0, TILE_SIZE, TILE_SIZE)).toBe(true);
    expect(map.enemies.some((e) => e.isBoss)).toBe(true);
    expect(map.stations.length).toBe(4);
  });

  it('slides cleanly along solid tiles', () => {
    const map = generateWorldMap('glacier');
    const moved = moveWithCollision(map, map.spawnX, map.spawnY, 8, 0, TILE_SIZE);
    expect(moved.x).toBe(map.spawnX + 8);
    expect(moved.y).toBe(map.spawnY);
  });
});

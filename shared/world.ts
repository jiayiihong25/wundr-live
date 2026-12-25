import { BIOMES, type BiomeId, type EnemyKind } from './types.js';

export type TileKind = 'grass' | 'path' | 'water' | 'tree' | 'rock' | 'flower' | 'bridge';

export const TILE_SIZE = 48;
export const MAP_COLS = 28;
export const MAP_ROWS = 20;

export type InteractiveKind = 'hero_studio' | 'study_portal' | 'shrine' | 'merchant';

export interface WorldStation {
  id: string;
  kind: InteractiveKind;
  label: string;
  subtitle: string;
  tileX: number;
  tileY: number;
}

export interface WorldEnemy {
  id: string;
  kind: EnemyKind;
  name: string;
  isBoss: boolean;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  patrolTimer: number;
  defeated: boolean;
}

export interface WorldMap {
  biome: BiomeId;
  cols: number;
  rows: number;
  tiles: TileKind[][];
  spawnX: number;
  spawnY: number;
  stations: WorldStation[];
  enemies: WorldEnemy[];
}

export function isSolidTile(tile: TileKind): boolean {
  return tile === 'water' || tile === 'tree' || tile === 'rock';
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const BIOME_SEED: Record<BiomeId, number> = {
  meadow: 101,
  blossom: 202,
  glacier: 303,
  volcano: 404,
  nebula: 505,
};

const BIOME_ENEMY_POOL: Record<BiomeId, EnemyKind[]> = {
  meadow: ['vinebit', 'bubblegloom', 'vinebit', 'bonecaster'],
  blossom: ['bubblegloom', 'vinebit', 'starwisp', 'bubblegloom'],
  glacier: ['bonecaster', 'bubblegloom', 'bonecaster', 'starwisp'],
  volcano: ['emberfiend', 'bonecaster', 'emberfiend', 'vinebit'],
  nebula: ['starwisp', 'emberfiend', 'bonecaster', 'starwisp'],
};

export function generateWorldMap(biome: BiomeId): WorldMap {
  const rand = seededRandom(BIOME_SEED[biome]);
  const tiles: TileKind[][] = [];

  for (let r = 0; r < MAP_ROWS; r++) {
    const row: TileKind[] = [];
    for (let c = 0; c < MAP_COLS; c++) {
      // Natural border of trees and rocks
      if (r === 0 || r === MAP_ROWS - 1 || c === 0 || c === MAP_COLS - 1) {
        row.push((r + c) % 3 === 0 ? 'rock' : 'tree');
        continue;
      }
      row.push('grass');
    }
    tiles.push(row);
  }

  // Carve a scenic river with a bridge separating safe village (left) from adventure wilds (right)
  const riverCol = 11;
  for (let r = 1; r < MAP_ROWS - 1; r++) {
    const wobble = Math.round(Math.sin(r * 0.45) * 1);
    const c = riverCol + wobble;
    tiles[r][c] = 'water';
    if (c + 1 < MAP_COLS - 1) tiles[r][c + 1] = 'water';
  }

  // Main horizontal road from Hero Village across the bridge to the Boss Clearing
  for (let c = 3; c < MAP_COLS - 3; c++) {
    const r = 10;
    if (tiles[r][c] === 'water') {
      tiles[r][c] = 'bridge';
      tiles[r - 1][c] = 'bridge';
    } else {
      tiles[r][c] = 'path';
    }
  }

  // Vertical village plaza road
  for (let r = 4; r <= 15; r++) {
    if (tiles[r][6] === 'grass') tiles[r][6] = 'path';
  }

  // Scatter decorative trees, rocks, and flowers outside roads & village plaza
  for (let r = 2; r < MAP_ROWS - 2; r++) {
    for (let c = 2; c < MAP_COLS - 2; c++) {
      if (tiles[r][c] !== 'grass') continue;
      // Keep village center & boss arena clear
      const inVillageClear = c >= 3 && c <= 9 && r >= 4 && r <= 15;
      const inBossArena = c >= 21 && c <= 25 && r >= 7 && r <= 13;
      if (inVillageClear || inBossArena) {
        if (rand() < 0.14) tiles[r][c] = 'flower';
        continue;
      }
      const roll = rand();
      if (roll < 0.09) tiles[r][c] = 'tree';
      else if (roll < 0.13) tiles[r][c] = 'rock';
      else if (roll < 0.23) tiles[r][c] = 'flower';
    }
  }

  const stations: WorldStation[] = [
    {
      id: 'station-hero',
      kind: 'hero_studio',
      label: 'Hero Studio',
      subtitle: 'Draw or prompt your pixel hero',
      tileX: 4,
      tileY: 6,
    },
    {
      id: 'station-portal',
      kind: 'study_portal',
      label: 'Study Portal',
      subtitle: 'Load notes, PDF & change worlds',
      tileX: 8,
      tileY: 6,
    },
    {
      id: 'station-shrine',
      kind: 'shrine',
      label: 'Healing Shrine',
      subtitle: 'Restore full HP for free',
      tileX: 4,
      tileY: 13,
    },
    {
      id: 'station-merchant',
      kind: 'merchant',
      label: 'Owl Merchant',
      subtitle: 'Spend coins on potions & power',
      tileX: 8,
      tileY: 13,
    },
  ];

  // Clear tiles under stations so they are always walkable nearby
  for (const s of stations) {
    tiles[s.tileY][s.tileX] = 'path';
  }

  const pool = BIOME_ENEMY_POOL[biome];
  const enemySpots: [number, number][] = [
    [15, 5],
    [17, 14],
    [20, 6],
    [19, 15],
  ];

  const enemies: WorldEnemy[] = enemySpots.map(([tx, ty], i) => {
    tiles[ty][tx] = 'grass';
    const kind = pool[i % pool.length];
    return {
      id: `${biome}-enemy-${i + 1}`,
      kind,
      name: kind.charAt(0).toUpperCase() + kind.slice(1),
      isBoss: false,
      x: tx * TILE_SIZE,
      y: ty * TILE_SIZE,
      homeX: tx * TILE_SIZE,
      homeY: ty * TILE_SIZE,
      vx: 0,
      vy: 0,
      patrolTimer: 1 + i * 0.5,
      defeated: false,
    };
  });

  // Biome Boss in the eastern clearing
  const biomeDef = BIOMES[biome];
  const bossX = 23 * TILE_SIZE;
  const bossY = 10 * TILE_SIZE;
  tiles[10][23] = 'path';
  enemies.push({
    id: `${biome}-boss`,
    kind: biomeDef.bossKind,
    name: biomeDef.bossName,
    isBoss: true,
    x: bossX,
    y: bossY,
    homeX: bossX,
    homeY: bossY,
    vx: 0,
    vy: 0,
    patrolTimer: 0,
    defeated: false,
  });

  return {
    biome,
    cols: MAP_COLS,
    rows: MAP_ROWS,
    tiles,
    spawnX: 6 * TILE_SIZE,
    spawnY: 10 * TILE_SIZE,
    stations,
    enemies,
  };
}

/**
 * Checks whether an entity bounding box at (x, y) collides with any solid tile.
 */
export function collidesWithWorld(
  map: WorldMap,
  x: number,
  y: number,
  width: number,
  height: number,
): boolean {
  const pad = 6;
  const left = Math.floor((x + pad) / TILE_SIZE);
  const right = Math.floor((x + width - pad) / TILE_SIZE);
  const top = Math.floor((y + pad) / TILE_SIZE);
  const bottom = Math.floor((y + height - pad) / TILE_SIZE);

  if (left < 0 || top < 0 || right >= map.cols || bottom >= map.rows) {
    return true;
  }

  for (let r = top; r <= bottom; r++) {
    for (let c = left; c <= right; c++) {
      if (isSolidTile(map.tiles[r][c])) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Axis-separated movement so the player slides smoothly along walls and trees.
 */
export function moveWithCollision(
  map: WorldMap,
  x: number,
  y: number,
  dx: number,
  dy: number,
  size: number,
): { x: number; y: number } {
  let nextX = x;
  let nextY = y;

  if (dx !== 0 && !collidesWithWorld(map, x + dx, y, size, size)) {
    nextX = x + dx;
  }
  if (dy !== 0 && !collidesWithWorld(map, nextX, y + dy, size, size)) {
    nextY = y + dy;
  }

  return { x: nextX, y: nextY };
}

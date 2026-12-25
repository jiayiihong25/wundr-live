import {
  BIOMES,
  ENEMY_ARCHETYPES,
  type BiomeId,
  type EnemyKind,
  type HeroSpriteSpec,
} from '../../shared/types';
import type { InteractiveKind, TileKind } from '../../shared/world';

export type Facing = 'down' | 'up' | 'left' | 'right';

const ENEMY_GRIDS: Record<EnemyKind, string[]> = {
  vinebit: [
    '......2222......',
    '....22111122....',
    '...2111111112...',
    '..211111111112..',
    '..111311113111..',
    '..111311113111..',
    '..111111111111..',
    '...1114444111...',
    '..211111111112..',
    '.22111111111122.',
    '..2.11111111.2..',
    '....111..111....',
    '...222....222...',
    '................',
    '................',
    '................',
  ],
  bubblegloom: [
    '.....111111.....',
    '...1111111111...',
    '..113311111111..',
    '.11131111111111.',
    '.11111111111111.',
    '.11143111134111.',
    '.11144111144111.',
    '.11111122111111.',
    '..111111111111..',
    '..211111111112..',
    '...2211221122...',
    '....2..22..2....',
    '................',
    '................',
    '................',
    '................',
  ],
  bonecaster: [
    '....11111111....',
    '...1111111111...',
    '..111111111111..',
    '..114311113411..',
    '..114411114411..',
    '...1111441111...',
    '....11411411....',
    '....22222222....',
    '...2221111222...',
    '..222211112222..',
    '...2222222222...',
    '....222..222....',
    '....111..111....',
    '................',
    '................',
    '................',
  ],
  emberfiend: [
    '.......22.......',
    '......2222......',
    '....22111122....',
    '...2111111112...',
    '..211111111112..',
    '..111311113111..',
    '..111331133111..',
    '..111111111111..',
    '..211444444112..',
    '...2111111112...',
    '....21111112....',
    '....111..111....',
    '...222....222...',
    '................',
    '................',
    '................',
  ],
  starwisp: [
    '.......33.......',
    '......3113......',
    '....22111122....',
    '..221111111122..',
    '.31111111111113.',
    '..211311113112..',
    '...1131111311...',
    '...1111111111...',
    '..211122221112..',
    '...2111111112...',
    '....211..112....',
    '.....3....3.....',
    '................',
    '................',
    '................',
    '................',
  ],
};

export function drawPixelGrid(
  ctx: CanvasRenderingContext2D,
  grid: string[],
  palette: Record<string, string>,
  x: number,
  y: number,
  size: number,
  flipX = false,
): void {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 16;
  const px = size / cols;
  const py = size / rows;

  for (let r = 0; r < rows; r++) {
    const row = grid[r];
    for (let c = 0; c < cols; c++) {
      const ch = row[c];
      if (!ch || ch === '.') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      const drawCol = flipX ? cols - 1 - c : c;
      ctx.fillRect(
        Math.floor(x + drawCol * px),
        Math.floor(y + r * py),
        Math.ceil(px),
        Math.ceil(py),
      );
    }
  }
}

export function drawHeroSprite(
  ctx: CanvasRenderingContext2D,
  hero: HeroSpriteSpec,
  x: number,
  y: number,
  size: number,
  facing: Facing,
  animTime: number,
  isMoving: boolean,
): void {
  const bob = isMoving ? Math.round(Math.sin(animTime * 14) * 2.5) : Math.round(Math.sin(animTime * 3) * 1);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x + size / 2, y + size - 4, size * 0.32, size * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  const grid =
    facing === 'up' ? hero.back : facing === 'left' || facing === 'right' ? hero.side : hero.front;
  const flipX = facing === 'left';

  drawPixelGrid(ctx, grid, hero.palette, x, y + bob, size, flipX);
}

export function drawEnemySprite(
  ctx: CanvasRenderingContext2D,
  kind: EnemyKind,
  x: number,
  y: number,
  size: number,
  animTime: number,
  isBoss = false,
  chilled = false,
): void {
  const arch = ENEMY_ARCHETYPES[kind];
  const bob = Math.round(Math.sin(animTime * (isBoss ? 3.2 : 4.5)) * (isBoss ? 4 : 2.5));

  // Boss aura ring
  if (isBoss) {
    const pulse = 0.55 + Math.sin(animTime * 5) * 0.2;
    ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x + size / 2, y + size - 6, size * 0.45, size * 0.18, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
  ctx.beginPath();
  ctx.ellipse(x + size / 2, y + size - 5, size * 0.34, size * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  const palette: Record<string, string> = {
    '1': chilled ? '#7dd3fc' : arch.primaryColor,
    '2': chilled ? '#0284c7' : arch.secondaryColor,
    '3': arch.eyeColor,
    '4': '#0f172a',
  };

  drawPixelGrid(ctx, ENEMY_GRIDS[kind], palette, x, y + bob, size, false);

  // Pixel crown for bosses
  if (isBoss) {
    const cx = x + size * 0.3;
    const cy = y + bob - size * 0.14;
    const cw = size * 0.4;
    const ch = size * 0.16;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(cx, cy + ch * 0.45, cw, ch * 0.55);
    ctx.fillRect(cx, cy, cw * 0.22, ch);
    ctx.fillRect(cx + cw * 0.39, cy - ch * 0.15, cw * 0.22, ch * 1.15);
    ctx.fillRect(cx + cw * 0.78, cy, cw * 0.22, ch);
  }
}

export function drawTile(
  ctx: CanvasRenderingContext2D,
  biomeId: BiomeId,
  tile: TileKind,
  col: number,
  row: number,
  x: number,
  y: number,
  size: number,
  animTime: number,
): void {
  const p = BIOMES[biomeId].palette;
  const checker = (col + row) % 2 === 0;

  // Base ground
  ctx.fillStyle = checker ? p.groundA : p.groundB;
  ctx.fillRect(x, y, size, size);

  if (tile === 'path') {
    ctx.fillStyle = p.path;
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x + 8, y + 10, 6, 4);
    ctx.fillRect(x + 28, y + 30, 8, 4);
    return;
  }

  if (tile === 'bridge') {
    ctx.fillStyle = p.waterA;
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(x, y + 4, size, size - 8);
    ctx.fillStyle = '#b45309';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(x + i * 12 + 2, y + 7, 8, size - 14);
    }
    ctx.fillStyle = '#451a03';
    ctx.fillRect(x, y + 4, size, 3);
    ctx.fillRect(x, y + size - 7, size, 3);
    return;
  }

  if (tile === 'water') {
    ctx.fillStyle = p.waterA;
    ctx.fillRect(x, y, size, size);
    const wave = Math.floor((animTime * 2 + col * 0.7 + row * 0.5) % 2);
    ctx.fillStyle = p.waterB;
    ctx.fillRect(x + 6 + wave * 6, y + 12, 14, 4);
    ctx.fillRect(x + 22 - wave * 6, y + 30, 14, 4);
    return;
  }

  if (tile === 'flower') {
    const sway = Math.round(Math.sin(animTime * 3 + col + row) * 1.5);
    ctx.fillStyle = p.treeLeafA;
    ctx.fillRect(x + 22, y + 24, 4, 12);
    ctx.fillStyle = p.accent;
    ctx.fillRect(x + 18 + sway, y + 18, 12, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 22 + sway, y + 21, 4, 4);
    return;
  }

  if (tile === 'rock') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.fillRect(x + 6, y + 34, size - 12, 8);
    ctx.fillStyle = p.rockB;
    ctx.fillRect(x + 8, y + 16, size - 16, 22);
    ctx.fillStyle = p.rockA;
    ctx.fillRect(x + 10, y + 12, size - 22, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(x + 14, y + 15, 8, 5);
    return;
  }

  if (tile === 'tree') {
    // Ground shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.fillRect(x + 8, y + 36, size - 16, 8);
    // Trunk
    ctx.fillStyle = p.treeTrunk;
    ctx.fillRect(x + 18, y + 26, 12, 16);
    // Layered pixel canopy
    ctx.fillStyle = p.treeLeafA;
    ctx.fillRect(x + 6, y + 10, size - 12, 20);
    ctx.fillRect(x + 12, y + 4, size - 24, 10);
    ctx.fillStyle = p.treeLeafB;
    ctx.fillRect(x + 10, y + 8, size - 24, 10);
    return;
  }

  // Subtle grass tuft
  if ((col * 7 + row * 13) % 5 === 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x + 14, y + 18, 3, 6);
    ctx.fillRect(x + 20, y + 15, 3, 8);
  }
}

export function drawStation(
  ctx: CanvasRenderingContext2D,
  kind: InteractiveKind,
  label: string,
  x: number,
  y: number,
  size: number,
  animTime: number,
  isNearby: boolean,
): void {
  const pulse = Math.sin(animTime * 4) * 3;

  // Base pedestal
  ctx.fillStyle = isNearby ? 'rgba(250, 204, 21, 0.35)' : 'rgba(15, 23, 42, 0.25)';
  ctx.beginPath();
  ctx.ellipse(x + size / 2, y + size - 4, size * 0.52, size * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  if (kind === 'study_portal') {
    // Swirling arcane study portal
    const cx = x + size / 2;
    const cy = y + size / 2 - 4;
    ctx.fillStyle = '#312e81';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 20, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8b5cf6';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 14 + pulse * 0.4, 18 + pulse * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 7, 10, animTime * 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'hero_studio') {
    // Pixel easel & palette
    ctx.fillStyle = '#92400e';
    ctx.fillRect(x + 12, y + 12, 4, 30);
    ctx.fillRect(x + 32, y + 12, 4, 30);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(x + 10, y + 6, 28, 22);
    ctx.fillStyle = '#ec4899';
    ctx.fillRect(x + 15, y + 11, 8, 8);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x + 24, y + 14, 9, 8);
  } else if (kind === 'shrine') {
    // Glowing heart healing fountain
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(x + 10, y + 22, 28, 18);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x + 14, y + 24, 20, 8);
    ctx.fillStyle = '#fb7185';
    const hy = y + 8 + Math.round(pulse * 0.6);
    ctx.fillRect(x + 17, hy, 5, 5);
    ctx.fillRect(x + 26, hy, 5, 5);
    ctx.fillRect(x + 15, hy + 3, 18, 6);
    ctx.fillRect(x + 19, hy + 9, 10, 4);
    ctx.fillRect(x + 22, hy + 13, 4, 3);
  } else {
    // Owl Merchant stall
    ctx.fillStyle = '#78350f';
    ctx.fillRect(x + 6, y + 24, 36, 18);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(x + 4, y + 8, 40, 12);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(x + 12, y + 8, 8, 12);
    ctx.fillRect(x + 28, y + 8, 8, 12);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x + 18, y + 27, 12, 8);
  }

  // Crisp floating label
  ctx.font = '700 11px Nunito, sans-serif';
  ctx.textAlign = 'center';
  const textW = ctx.measureText(label).width + 12;
  ctx.fillStyle = isNearby ? '#facc15' : 'rgba(15, 23, 42, 0.78)';
  ctx.fillRect(x + size / 2 - textW / 2, y - 16, textW, 16);
  ctx.fillStyle = isNearby ? '#0f172a' : '#f8fafc';
  ctx.fillText(label, x + size / 2, y - 4);
}

export function renderHeroPreviewDataUrl(hero: HeroSpriteSpec, size = 96): string {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;
  drawPixelGrid(ctx, hero.front, hero.palette, 0, 0, size, false);
  return canvas.toDataURL('image/png');
}

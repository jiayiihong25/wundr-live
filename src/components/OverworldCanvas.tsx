import { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import {
  moveWithCollision,
  TILE_SIZE,
  type WorldEnemy,
  type WorldMap,
  type WorldStation,
} from '../../shared/world';
import type { HeroSpriteSpec } from '../../shared/types';
import {
  drawEnemySprite,
  drawHeroSprite,
  drawStation,
  drawTile,
  type Facing,
} from '../engine/pixelArt';

interface OverworldCanvasProps {
  map: WorldMap;
  hero: HeroSpriteSpec;
  paused: boolean;
  onInteractStation: (station: WorldStation) => void;
  onEncounterEnemy: (enemy: WorldEnemy) => void;
}

const PLAYER_SPEED = 200; // px/sec
const ENEMY_PATROL_SPEED = 52;
const ENEMY_CHASE_SPEED = 88;
const AGGRO_RADIUS = TILE_SIZE * 3.4;

export function OverworldCanvas({
  map,
  hero,
  paused,
  onInteractStation,
  onEncounterEnemy,
}: OverworldCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const virtualDirRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const playerRef = useRef({
    x: map.spawnX,
    y: map.spawnY,
    facing: 'down' as Facing,
    isMoving: false,
  });
  const nearbyStationRef = useRef<WorldStation | null>(null);
  const [nearbyStation, setNearbyStation] = useState<WorldStation | null>(null);

  // Reset spawn position when switching biomes
  useEffect(() => {
    playerRef.current = {
      x: map.spawnX,
      y: map.spawnY,
      facing: 'down',
      isMoving: false,
    };
  }, [map.biome, map.spawnX, map.spawnY]);

  // Keyboard listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paused) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      keysRef.current.add(e.key.toLowerCase());

      if ((e.key === 'e' || e.key === 'E' || e.key === ' ' || e.key === 'Enter') && nearbyStationRef.current) {
        onInteractStation(nearbyStationRef.current);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };

    const onBlur = () => {
      keysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [paused, onInteractStation]);

  // Main 60fps canvas game loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let animTime = 0;
    let encounterCooldown = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
    };

    resize();
    window.addEventListener('resize', resize);

    const frame = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      animTime += dt;
      if (encounterCooldown > 0) encounterCooldown -= dt;

      const viewW = canvas.clientWidth;
      const viewH = canvas.clientHeight;
      const player = playerRef.current;

      if (!paused) {
        // Read movement vector
        let dx = virtualDirRef.current.dx;
        let dy = virtualDirRef.current.dy;
        const keys = keysRef.current;
        if (keys.has('arrowup') || keys.has('w')) dy -= 1;
        if (keys.has('arrowdown') || keys.has('s')) dy += 1;
        if (keys.has('arrowleft') || keys.has('a')) dx -= 1;
        if (keys.has('arrowright') || keys.has('d')) dx += 1;

        const len = Math.hypot(dx, dy);
        if (len > 0) {
          dx = (dx / len) * PLAYER_SPEED * dt;
          dy = (dy / len) * PLAYER_SPEED * dt;

          if (Math.abs(dx) > Math.abs(dy)) {
            player.facing = dx < 0 ? 'left' : 'right';
          } else {
            player.facing = dy < 0 ? 'up' : 'down';
          }
          player.isMoving = true;
          const next = moveWithCollision(map, player.x, player.y, dx, dy, TILE_SIZE);
          player.x = next.x;
          player.y = next.y;
        } else {
          player.isMoving = false;
        }

        // Check nearby village station
        let closest: WorldStation | null = null;
        let bestDist = TILE_SIZE * 1.65;
        for (const st of map.stations) {
          const sx = st.tileX * TILE_SIZE;
          const sy = st.tileY * TILE_SIZE;
          const d = Math.hypot(player.x - sx, player.y - sy);
          if (d < bestDist) {
            bestDist = d;
            closest = st;
          }
        }
        if (closest?.id !== nearbyStationRef.current?.id) {
          nearbyStationRef.current = closest;
          setNearbyStation(closest);
        }

        // Update roaming enemies + check battle contact
        for (const enemy of map.enemies) {
          if (enemy.defeated) continue;

          const distToPlayer = Math.hypot(player.x - enemy.x, player.y - enemy.y);

          if (!enemy.isBoss) {
            if (distToPlayer < AGGRO_RADIUS && distToPlayer > 4) {
              const ex = ((player.x - enemy.x) / distToPlayer) * ENEMY_CHASE_SPEED * dt;
              const ey = ((player.y - enemy.y) / distToPlayer) * ENEMY_CHASE_SPEED * dt;
              const moved = moveWithCollision(map, enemy.x, enemy.y, ex, ey, TILE_SIZE);
              enemy.x = moved.x;
              enemy.y = moved.y;
            } else {
              enemy.patrolTimer -= dt;
              if (enemy.patrolTimer <= 0) {
                enemy.patrolTimer = 1.4 + Math.random() * 1.8;
                const angle = Math.random() * Math.PI * 2;
                const distFromHome = Math.hypot(enemy.x - enemy.homeX, enemy.y - enemy.homeY);
                if (distFromHome > TILE_SIZE * 2.2) {
                  const backAngle = Math.atan2(enemy.homeY - enemy.y, enemy.homeX - enemy.x);
                  enemy.vx = Math.cos(backAngle) * ENEMY_PATROL_SPEED;
                  enemy.vy = Math.sin(backAngle) * ENEMY_PATROL_SPEED;
                } else {
                  enemy.vx = Math.cos(angle) * ENEMY_PATROL_SPEED * 0.7;
                  enemy.vy = Math.sin(angle) * ENEMY_PATROL_SPEED * 0.7;
                }
              }
              const moved = moveWithCollision(
                map,
                enemy.x,
                enemy.y,
                enemy.vx * dt,
                enemy.vy * dt,
                TILE_SIZE,
              );
              enemy.x = moved.x;
              enemy.y = moved.y;
            }
          }

          const hitRadius = enemy.isBoss ? TILE_SIZE * 0.95 : TILE_SIZE * 0.72;
          if (distToPlayer < hitRadius && encounterCooldown <= 0) {
            encounterCooldown = 1.2;
            keysRef.current.clear();
            virtualDirRef.current = { dx: 0, dy: 0 };
            // Nudge player slightly back so exiting battle doesn't immediately re-trigger
            const pushAngle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
            const pushed = moveWithCollision(
              map,
              player.x,
              player.y,
              Math.cos(pushAngle) * 28,
              Math.sin(pushAngle) * 28,
              TILE_SIZE,
            );
            player.x = pushed.x;
            player.y = pushed.y;
            onEncounterEnemy(enemy);
            break;
          }
        }
      }

      // Compute camera centered on player, clamped to map bounds
      const worldW = map.cols * TILE_SIZE;
      const worldH = map.rows * TILE_SIZE;
      let camX = player.x + TILE_SIZE / 2 - viewW / 2;
      let camY = player.y + TILE_SIZE / 2 - viewH / 2;
      camX = worldW <= viewW ? -(viewW - worldW) / 2 : Math.max(0, Math.min(camX, worldW - viewW));
      camY = worldH <= viewH ? -(viewH - worldH) / 2 : Math.max(0, Math.min(camY, worldH - viewH));

      // Clear background
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, viewW, viewH);

      ctx.save();
      ctx.translate(-Math.round(camX), -Math.round(camY));

      // Draw visible tiles only
      const startCol = Math.max(0, Math.floor(camX / TILE_SIZE) - 1);
      const endCol = Math.min(map.cols - 1, Math.ceil((camX + viewW) / TILE_SIZE) + 1);
      const startRow = Math.max(0, Math.floor(camY / TILE_SIZE) - 1);
      const endRow = Math.min(map.rows - 1, Math.ceil((camY + viewH) / TILE_SIZE) + 1);

      for (let r = startRow; r <= endRow; r++) {
        for (let c = startCol; c <= endCol; c++) {
          drawTile(
            ctx,
            map.biome,
            map.tiles[r][c],
            c,
            r,
            c * TILE_SIZE,
            r * TILE_SIZE,
            TILE_SIZE,
            animTime,
          );
        }
      }

      // Zone signpost
      ctx.font = '700 12px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(12 * TILE_SIZE - 54, 8 * TILE_SIZE + 8, 128, 22);
      ctx.fillStyle = '#fef08a';
      ctx.fillText('⚔️ Adventure Wilds →', 12 * TILE_SIZE + 10, 8 * TILE_SIZE + 23);

      // Draw stations
      for (const st of map.stations) {
        drawStation(
          ctx,
          st.kind,
          st.label,
          st.tileX * TILE_SIZE,
          st.tileY * TILE_SIZE,
          TILE_SIZE,
          animTime,
          nearbyStationRef.current?.id === st.id,
        );
      }

      // Y-sort entities (hero + alive enemies) for proper RPG depth
      type Renderable = { y: number; draw: () => void };
      const entities: Renderable[] = [
        {
          y: player.y,
          draw: () =>
            drawHeroSprite(
              ctx,
              hero,
              player.x,
              player.y,
              TILE_SIZE,
              player.facing,
              animTime,
              player.isMoving,
            ),
        },
      ];

      for (const enemy of map.enemies) {
        if (enemy.defeated) continue;
        const spriteSize = enemy.isBoss ? TILE_SIZE * 1.45 : TILE_SIZE;
        const offset = enemy.isBoss ? -TILE_SIZE * 0.22 : 0;
        const aggroed = !enemy.isBoss && Math.hypot(player.x - enemy.x, player.y - enemy.y) < AGGRO_RADIUS;

        entities.push({
          y: enemy.y,
          draw: () => {
            drawEnemySprite(
              ctx,
              enemy.kind,
              enemy.x + offset,
              enemy.y + offset,
              spriteSize,
              animTime,
              enemy.isBoss,
            );
            if (aggroed) {
              ctx.fillStyle = '#ef4444';
              ctx.font = '800 16px Fredoka, sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText('!', enemy.x + TILE_SIZE / 2, enemy.y - 6);
            }
            if (enemy.isBoss) {
              ctx.font = '700 11px Nunito, sans-serif';
              ctx.textAlign = 'center';
              const tag = `👑 ${enemy.name}`;
              const tw = ctx.measureText(tag).width + 12;
              ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
              ctx.fillRect(enemy.x + TILE_SIZE / 2 - tw / 2, enemy.y - 26, tw, 17);
              ctx.fillStyle = '#facc15';
              ctx.fillText(tag, enemy.x + TILE_SIZE / 2, enemy.y - 14);
            }
          },
        });
      }

      entities.sort((a, b) => a.y - b.y);
      for (const ent of entities) ent.draw();

      ctx.restore();

      // Corner Minimap
      const mmScale = 5;
      const mmW = map.cols * mmScale;
      const mmH = map.rows * mmScale;
      const mmX = viewW - mmW - 14;
      const mmY = 14;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.fillRect(mmX - 4, mmY - 4, mmW + 8, mmH + 8);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(mmX - 4, mmY - 4, mmW + 8, mmH + 8);

      for (let r = 0; r < map.rows; r++) {
        for (let c = 0; c < map.cols; c++) {
          const t = map.tiles[r][c];
          if (t === 'water') ctx.fillStyle = '#38bdf8';
          else if (t === 'path' || t === 'bridge') ctx.fillStyle = '#eab308';
          else if (t === 'tree' || t === 'rock') ctx.fillStyle = '#334155';
          else ctx.fillStyle = '#22c55e';
          ctx.fillRect(mmX + c * mmScale, mmY + r * mmScale, mmScale, mmScale);
        }
      }

      for (const st of map.stations) {
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(mmX + st.tileX * mmScale, mmY + st.tileY * mmScale, mmScale + 1, mmScale + 1);
      }

      for (const enemy of map.enemies) {
        if (enemy.defeated) continue;
        ctx.fillStyle = enemy.isBoss ? '#facc15' : '#ef4444';
        const s = enemy.isBoss ? mmScale + 2 : mmScale;
        ctx.fillRect(
          mmX + (enemy.x / TILE_SIZE) * mmScale,
          mmY + (enemy.y / TILE_SIZE) * mmScale,
          s,
          s,
        );
      }

      // Hero dot on minimap
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(
        mmX + (player.x / TILE_SIZE) * mmScale - 1,
        mmY + (player.y / TILE_SIZE) * mmScale - 1,
        mmScale + 2,
        mmScale + 2,
      );

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [map, hero, paused, onEncounterEnemy]);

  const setVirtualDir = (dx: number, dy: number) => {
    virtualDirRef.current = { dx, dy };
  };

  return (
    <div className="relative h-full w-full select-none overflow-hidden">
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Interactive station prompt */}
      {nearbyStation && !paused && (
        <div className="pointer-events-auto absolute bottom-5 left-1/2 -translate-x-1/2">
          <button
            onClick={() => onInteractStation(nearbyStation)}
            className="flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-slate-900/95 px-5 py-3 text-left shadow-xl shadow-black/50 transition hover:scale-105 hover:bg-slate-800"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400 text-slate-950">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <div className="font-display text-base font-bold text-amber-300">
                {nearbyStation.label}
              </div>
              <div className="text-xs text-slate-300">{nearbyStation.subtitle}</div>
            </div>
            <kbd className="ml-2 rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs font-bold text-amber-200">
              E / Space
            </kbd>
          </button>
        </div>
      )}

      {/* Touch / Mouse D-Pad for mobile & tablet kids */}
      {!paused && (
        <div className="pointer-events-auto absolute bottom-5 left-5 grid grid-cols-3 gap-1.5 opacity-80 sm:opacity-60 sm:hover:opacity-100">
          <div />
          <button
            aria-label="Move Up"
            onPointerDown={() => setVirtualDir(0, -1)}
            onPointerUp={() => setVirtualDir(0, 0)}
            onPointerLeave={() => setVirtualDir(0, 0)}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-600 bg-slate-900/90 text-lg font-bold text-white active:bg-amber-400 active:text-slate-950"
          >
            ▲
          </button>
          <div />
          <button
            aria-label="Move Left"
            onPointerDown={() => setVirtualDir(-1, 0)}
            onPointerUp={() => setVirtualDir(0, 0)}
            onPointerLeave={() => setVirtualDir(0, 0)}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-600 bg-slate-900/90 text-lg font-bold text-white active:bg-amber-400 active:text-slate-950"
          >
            ◀
          </button>
          <button
            aria-label="Move Down"
            onPointerDown={() => setVirtualDir(0, 1)}
            onPointerUp={() => setVirtualDir(0, 0)}
            onPointerLeave={() => setVirtualDir(0, 0)}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-600 bg-slate-900/90 text-lg font-bold text-white active:bg-amber-400 active:text-slate-950"
          >
            ▼
          </button>
          <button
            aria-label="Move Right"
            onPointerDown={() => setVirtualDir(1, 0)}
            onPointerUp={() => setVirtualDir(0, 0)}
            onPointerLeave={() => setVirtualDir(0, 0)}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-600 bg-slate-900/90 text-lg font-bold text-white active:bg-amber-400 active:text-slate-950"
          >
            ▶
          </button>
        </div>
      )}
    </div>
  );
}

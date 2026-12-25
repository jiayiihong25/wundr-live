import { useEffect, useRef, useState } from 'react';
import { Flame, Heart, Shield, Snowflake, Sparkles, Trophy, Zap } from 'lucide-react';
import {
  BIOMES,
  SPELLS,
  type BiomeId,
  type HeroSpriteSpec,
  type QuizQuestion,
  type SpellId,
} from '../../shared/types';
import {
  createInitialBattleState,
  resolveQuizAnswer,
  selectSpell,
  usePotionInBattle,
  type BattleEnemy,
  type BattleState,
} from '../../shared/combat';
import { drawEnemySprite, drawHeroSprite } from '../engine/pixelArt';
import { chiptune } from '../engine/audio';

interface BattleViewProps {
  biome: BiomeId;
  hero: HeroSpriteSpec;
  enemy: BattleEnemy;
  questions: QuizQuestion[];
  playerHp: number;
  playerMaxHp: number;
  playerSpellBonus: number;
  potions: number;
  onFinish: (result: {
    outcome: 'victory' | 'defeat' | 'run';
    remainingHp: number;
    remainingPotions: number;
    xpEarned: number;
    coinsEarned: number;
    correctCount: number;
    wrongCount: number;
  }) => void;
}

interface FloatingFx {
  text: string;
  color: string;
  x: number;
  y: number;
  life: number;
}

interface ActiveProjectile {
  fromPlayer: boolean;
  progress: number;
  color: string;
  accent: string;
}

const SPELL_ICONS: Record<SpellId, typeof Flame> = {
  fireball: Flame,
  frostbolt: Snowflake,
  spark: Zap,
  quake: Shield,
};

export function BattleView({
  biome,
  hero,
  enemy,
  questions,
  playerHp,
  playerMaxHp,
  playerSpellBonus,
  potions,
  onFinish,
}: BattleViewProps) {
  const [battle, setBattle] = useState<BattleState>(() =>
    createInitialBattleState({
      playerHp,
      playerMaxHp,
      playerSpellBonus,
      potions,
      enemy,
    }),
  );
  const [questionIndex, setQuestionIndex] = useState(0);
  const [feedback, setFeedback] = useState<{
    chosenIndex: number;
    isCorrect: boolean;
    explanation: string;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxRef = useRef<{
    projectile: ActiveProjectile | null;
    floats: FloatingFx[];
    shake: number;
    enemyHurt: number;
    playerHurt: number;
  }>({
    projectile: null,
    floats: [],
    shake: 0,
    enemyHurt: 0,
    playerHurt: 0,
  });
  const battleRef = useRef(battle);
  battleRef.current = battle;

  const currentQuestion = questions[questionIndex % questions.length];

  // Animated code-driven RPG battle stage
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let t = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(parent.clientWidth * dpr);
      canvas.height = Math.floor(parent.clientHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
    };

    resize();
    window.addEventListener('resize', resize);

    const draw = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      t += dt;

      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const p = BIOMES[biome].palette;
      const fx = fxRef.current;
      const b = battleRef.current;

      if (fx.shake > 0) fx.shake = Math.max(0, fx.shake - dt * 28);
      if (fx.enemyHurt > 0) fx.enemyHurt = Math.max(0, fx.enemyHurt - dt);
      if (fx.playerHurt > 0) fx.playerHurt = Math.max(0, fx.playerHurt - dt);

      ctx.save();
      if (fx.shake > 0) {
        ctx.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake);
      }

      // Sky gradient
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, p.skyTop);
      grad.addColorStop(1, p.skyBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Decorative pixel clouds / stars
      for (let i = 0; i < 6; i++) {
        const cx = ((i * 190 + t * (10 + i * 2)) % (w + 120)) - 60;
        const cy = 26 + (i % 3) * 28;
        ctx.fillStyle = biome === 'nebula' ? 'rgba(253, 224, 71, 0.7)' : 'rgba(255,255,255,0.28)';
        if (biome === 'nebula') {
          ctx.fillRect(cx, cy, 4, 4);
        } else {
          ctx.fillRect(cx, cy, 46, 12);
          ctx.fillRect(cx + 10, cy - 8, 26, 8);
        }
      }

      // Rolling ground horizon
      const groundY = Math.round(h * 0.62);
      ctx.fillStyle = p.treeLeafA;
      ctx.beginPath();
      ctx.ellipse(w * 0.25, groundY, w * 0.35, 34, 0, Math.PI, 0);
      ctx.ellipse(w * 0.78, groundY, w * 0.32, 42, 0, Math.PI, 0);
      ctx.fill();

      ctx.fillStyle = p.groundA;
      ctx.fillRect(0, groundY, w, h - groundY);
      ctx.fillStyle = p.groundB;
      ctx.fillRect(0, groundY + 26, w, h - groundY);

      // Battle platforms
      const heroX = Math.round(w * 0.2);
      const heroY = Math.round(groundY - 58);
      const enemyX = Math.round(w * 0.72);
      const enemyY = Math.round(groundY - (b.enemy.isBoss ? 86 : 64));

      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.beginPath();
      ctx.ellipse(heroX + 48, groundY + 34, 56, 15, 0, 0, Math.PI * 2);
      ctx.ellipse(enemyX + 54, groundY + 34, 62, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      // Hero sprite (flash when hurt)
      if (fx.playerHurt <= 0 || Math.floor(t * 24) % 2 === 0) {
        drawHeroSprite(ctx, hero, heroX, heroY, 96, 'right', t, false);
      }

      // Shield aura around hero
      if (b.playerShield > 0) {
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(heroX + 48, heroY + 48, 54 + Math.sin(t * 6) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Enemy sprite
      if (b.enemy.hp > 0 && (fx.enemyHurt <= 0 || Math.floor(t * 24) % 2 === 0)) {
        const esize = b.enemy.isBoss ? 124 : 98;
        drawEnemySprite(
          ctx,
          b.enemy.kind,
          enemyX,
          enemyY,
          esize,
          t,
          b.enemy.isBoss,
          b.enemy.chilledTurns > 0,
        );
      }

      // Projectile animation
      if (fx.projectile) {
        fx.projectile.progress += dt * 2.8;
        const prog = Math.min(1, fx.projectile.progress);
        const startX = fx.projectile.fromPlayer ? heroX + 76 : enemyX + 16;
        const endX = fx.projectile.fromPlayer ? enemyX + 40 : heroX + 44;
        const px = startX + (endX - startX) * prog;
        const arc = Math.sin(prog * Math.PI) * 38;
        const py = groundY - 22 - arc;

        ctx.fillStyle = fx.projectile.color;
        ctx.beginPath();
        ctx.arc(px, py, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = fx.projectile.accent;
        ctx.beginPath();
        ctx.arc(px, py, 8, 0, Math.PI * 2);
        ctx.fill();

        if (prog >= 1) {
          fx.projectile = null;
        }
      }

      // Floating combat numbers
      fx.floats = fx.floats
        .map((f) => ({ ...f, y: f.y - dt * 36, life: f.life - dt }))
        .filter((f) => f.life > 0);

      for (const f of fx.floats) {
        ctx.globalAlpha = Math.min(1, f.life * 1.4);
        ctx.font = '800 22px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0f172a';
        ctx.fillText(f.text, f.x + 2, f.y + 2);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
        ctx.globalAlpha = 1;
      }

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [biome, hero]);

  const handlePickSpell = (spellId: SpellId) => {
    chiptune.playSfx('interact');
    setFeedback(null);
    setBattle((prev) => selectSpell(prev, spellId));
  };

  const handleAnswer = (choiceIndex: number) => {
    if (!currentQuestion || feedback || !battle.selectedSpell) return;
    const isCorrect = choiceIndex === currentQuestion.correctIndex;
    const spell = SPELLS[battle.selectedSpell];

    setFeedback({
      chosenIndex: choiceIndex,
      isCorrect,
      explanation: currentQuestion.explanation,
    });

    const w = canvasRef.current?.clientWidth ?? 640;
    const h = canvasRef.current?.clientHeight ?? 260;

    if (isCorrect) {
      chiptune.playSfx(spell.id);
      chiptune.playSfx('correct');
      fxRef.current.projectile = {
        fromPlayer: true,
        progress: 0,
        color: spell.color,
        accent: spell.accentColor,
      };
    } else {
      chiptune.playSfx('wrong');
      fxRef.current.projectile = {
        fromPlayer: false,
        progress: 0,
        color: '#a855f7',
        accent: '#f43f5e',
      };
    }

    const resolution = resolveQuizAnswer(battle, isCorrect);

    window.setTimeout(() => {
      if (isCorrect) {
        fxRef.current.enemyHurt = 0.45;
        fxRef.current.shake = 10;
        fxRef.current.floats.push({
          text: `-${resolution.damageDealt}`,
          color: '#fde047',
          x: w * 0.74,
          y: h * 0.36,
          life: 1.2,
        });
        if (resolution.coinsEarned > 0) {
          chiptune.playSfx('coin');
          fxRef.current.floats.push({
            text: `+${resolution.coinsEarned}🪙`,
            color: '#facc15',
            x: w * 0.24,
            y: h * 0.3,
            life: 1.2,
          });
        }
      } else {
        fxRef.current.playerHurt = 0.45;
        fxRef.current.shake = 10;
        fxRef.current.floats.push({
          text: `-${resolution.damageTaken}`,
          color: '#fb7185',
          x: w * 0.24,
          y: h * 0.36,
          life: 1.2,
        });
      }

      if (resolution.next.phase === 'victory') {
        chiptune.playSfx('victory');
      }
      setBattle(resolution.next);
    }, 360);
  };

  const handleNextTurnAfterFeedback = () => {
    setFeedback(null);
    setQuestionIndex((i) => i + 1);
  };

  const handlePotion = () => {
    const next = usePotionInBattle(battle);
    if (next !== battle) {
      chiptune.playSfx('heal');
      const w = canvasRef.current?.clientWidth ?? 640;
      const h = canvasRef.current?.clientHeight ?? 260;
      fxRef.current.floats.push({
        text: `+${next.playerHp - battle.playerHp} HP`,
        color: '#4ade80',
        x: w * 0.24,
        y: h * 0.32,
        life: 1.2,
      });
      setBattle(next);
    }
  };

  const playerHpPct = Math.max(0, Math.round((battle.playerHp / battle.playerMaxHp) * 100));
  const enemyHpPct = Math.max(0, Math.round((battle.enemy.hp / battle.enemy.maxHp) * 100));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm sm:p-6">
      <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border-2 border-slate-700 bg-slate-900 shadow-2xl">
        {/* Top HUD Bars */}
        <div className="grid grid-cols-2 gap-4 border-b border-slate-800 bg-slate-950/90 px-5 py-3.5">
          {/* Hero HP */}
          <div>
            <div className="mb-1 flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5 text-emerald-300">
                <Heart className="h-3.5 w-3.5 fill-emerald-400" /> {hero.name}
                {battle.playerShield > 0 && (
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] text-emerald-300">
                    🛡️ {battle.playerShield}
                  </span>
                )}
              </span>
              <span className="text-slate-300">
                {battle.playerHp} / {battle.playerMaxHp} HP
              </span>
            </div>
            <div className="h-3.5 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-lime-400 transition-all duration-300"
                style={{ width: `${playerHpPct}%` }}
              />
            </div>
          </div>

          {/* Enemy HP */}
          <div>
            <div className="mb-1 flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5 text-rose-300">
                {battle.enemy.isBoss ? '👑 ' : '👾 '}
                {battle.enemy.name}
                {battle.enemy.chilledTurns > 0 && (
                  <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[11px] text-sky-300">
                    ❄️ Chilled
                  </span>
                )}
              </span>
              <span className="text-slate-300">
                {battle.enemy.hp} / {battle.enemy.maxHp} HP
              </span>
            </div>
            <div className="h-3.5 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-300"
                style={{ width: `${enemyHpPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Animated Battle Stage */}
        <div className="relative h-52 w-full shrink-0 sm:h-64">
          <canvas ref={canvasRef} className="block h-full w-full" />
          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 rounded-full border border-slate-700/80 bg-slate-950/85 px-4 py-1 text-center text-xs font-bold text-amber-200 shadow-lg sm:text-sm">
            {battle.lastLog}
          </div>
          {battle.streak >= 2 && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-amber-400 px-3 py-0.5 text-xs font-extrabold text-slate-950 shadow">
              🔥 {battle.streak}x Answer Streak!
            </div>
          )}
        </div>

        {/* Bottom Command / Quiz Panel */}
        <div className="flex-1 overflow-y-auto p-5">
          {battle.phase === 'victory' ? (
            <div className="flex flex-col items-center gap-4 py-3 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-300">
                <Trophy className="h-8 w-8" />
              </div>
              <div>
                <h3 className="font-display text-2xl font-bold text-amber-300">
                  {battle.enemy.isBoss ? `Biome Boss Defeated!` : `Victory!`}
                </h3>
                <p className="mt-1 text-sm text-slate-300">
                  You earned <strong className="text-sky-300">+{battle.enemy.xpReward} XP</strong> and{' '}
                  <strong className="text-amber-300">
                    +{battle.enemy.coinReward + battle.bonusCoins} Coins
                  </strong>{' '}
                  ({battle.correctCount} right, {battle.wrongCount} missed).
                </p>
              </div>
              <button
                onClick={() =>
                  onFinish({
                    outcome: 'victory',
                    remainingHp: battle.playerHp,
                    remainingPotions: battle.potions,
                    xpEarned: battle.enemy.xpReward,
                    coinsEarned: battle.enemy.coinReward + battle.bonusCoins,
                    correctCount: battle.correctCount,
                    wrongCount: battle.wrongCount,
                  })
                }
                className="rounded-2xl bg-amber-400 px-7 py-3 font-display text-base font-bold text-slate-950 shadow-lg transition hover:scale-105 hover:bg-amber-300"
              >
                Continue Exploring →
              </button>
            </div>
          ) : battle.phase === 'defeat' ? (
            <div className="flex flex-col items-center gap-4 py-3 text-center">
              <h3 className="font-display text-2xl font-bold text-rose-300">
                You Fainted — Great Try!
              </h3>
              <p className="text-sm text-slate-300">
                Head back to the village Healing Shrine to restore your HP and come back stronger!
              </p>
              <button
                onClick={() =>
                  onFinish({
                    outcome: 'defeat',
                    remainingHp: Math.round(battle.playerMaxHp * 0.5),
                    remainingPotions: battle.potions,
                    xpEarned: Math.max(5, battle.correctCount * 8),
                    coinsEarned: battle.bonusCoins,
                    correctCount: battle.correctCount,
                    wrongCount: battle.wrongCount,
                  })
                }
                className="rounded-2xl bg-rose-500 px-7 py-3 font-display text-base font-bold text-white shadow-lg transition hover:bg-rose-400"
              >
                Return to Village
              </button>
            </div>
          ) : battle.phase === 'answering' || feedback ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-bold text-indigo-300">
                  <Sparkles className="h-3.5 w-3.5" /> {currentQuestion?.topicTag ?? 'Study Quest'}
                </span>
                {battle.selectedSpell && (
                  <span className="text-xs font-bold text-amber-300">
                    Casting {SPELLS[battle.selectedSpell].name}
                  </span>
                )}
              </div>

              <h3 className="font-display text-lg font-bold text-white sm:text-xl">
                {currentQuestion?.question}
              </h3>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {currentQuestion?.options.map((opt, idx) => {
                  let btnStyle =
                    'border-slate-700 bg-slate-800/90 text-slate-100 hover:border-amber-400 hover:bg-slate-800';
                  if (feedback) {
                    if (idx === currentQuestion.correctIndex) {
                      btnStyle = 'border-emerald-400 bg-emerald-500/25 text-emerald-100';
                    } else if (idx === feedback.chosenIndex && !feedback.isCorrect) {
                      btnStyle = 'border-rose-400 bg-rose-500/25 text-rose-100';
                    } else {
                      btnStyle = 'border-slate-800 bg-slate-900/50 text-slate-500';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      disabled={Boolean(feedback)}
                      onClick={() => handleAnswer(idx)}
                      className={`flex items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-sm font-bold transition ${btnStyle}`}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-950/60 text-xs font-extrabold text-amber-300">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              {feedback && (
                <div
                  className={`flex flex-col items-start justify-between gap-3 rounded-2xl border p-3.5 sm:flex-row sm:items-center ${
                    feedback.isCorrect
                      ? 'border-emerald-500/40 bg-emerald-950/60 text-emerald-100'
                      : 'border-rose-500/40 bg-rose-950/60 text-rose-100'
                  }`}
                >
                  <div className="text-sm">
                    <strong className="font-display">
                      {feedback.isCorrect ? '✨ Spot on! ' : '💡 Almost! '}
                    </strong>
                    {feedback.explanation}
                  </div>
                  <button
                    onClick={handleNextTurnAfterFeedback}
                    className="shrink-0 rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-amber-300"
                  >
                    Next Turn →
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-slate-200">
                  Choose a Spell to Cast
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handlePotion}
                    disabled={battle.potions <= 0 || battle.playerHp >= battle.playerMaxHp}
                    className="rounded-xl border border-emerald-500/50 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    🧪 Berry Potion ({battle.potions})
                  </button>
                  <button
                    onClick={() =>
                      onFinish({
                        outcome: 'run',
                        remainingHp: battle.playerHp,
                        remainingPotions: battle.potions,
                        xpEarned: 0,
                        coinsEarned: battle.bonusCoins,
                        correctCount: battle.correctCount,
                        wrongCount: battle.wrongCount,
                      })
                    }
                    className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-300 transition hover:bg-slate-700"
                  >
                    Run Away
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(Object.keys(SPELLS) as SpellId[]).map((spellId) => {
                  const s = SPELLS[spellId];
                  const Icon = SPELL_ICONS[spellId];
                  return (
                    <button
                      key={spellId}
                      onClick={() => handlePickSpell(spellId)}
                      className="group flex flex-col items-start gap-1.5 rounded-2xl border-2 border-slate-700 bg-slate-800/90 p-3.5 text-left transition hover:-translate-y-0.5 hover:border-amber-400 hover:bg-slate-800"
                    >
                      <span
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-950 shadow"
                        style={{ backgroundColor: s.color }}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="font-display text-sm font-bold text-white">{s.name}</div>
                      <div className="text-[11px] leading-snug text-slate-400">{s.description}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

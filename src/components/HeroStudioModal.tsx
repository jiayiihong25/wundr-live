import { useEffect, useMemo, useRef, useState } from 'react';
import { Brush, Eraser, Loader2, Sparkles, Wand2, X } from 'lucide-react';
import type { HeroSpriteSpec } from '../../shared/types';
import { PRESET_HEROES } from '../../shared/heroes';
import { renderHeroPreviewDataUrl } from '../engine/pixelArt';
import { api } from '../api/client';
import { chiptune } from '../engine/audio';

interface HeroStudioModalProps {
  currentHero: HeroSpriteSpec;
  onSelectHero: (hero: HeroSpriteSpec) => void;
  onClose: () => void;
}

const BRUSH_COLORS = ['#1e293b', '#ef4444', '#f97316', '#facc15', '#22c55e', '#38bdf8', '#a855f7', '#f472b6', '#ffffff'];

export function HeroStudioModal({ currentHero, onSelectHero, onClose }: HeroStudioModalProps) {
  const [prompt, setPrompt] = useState('');
  const [previewHero, setPreviewHero] = useState<HeroSpriteSpec>(currentHero);
  const [loading, setLoading] = useState(false);
  const [sourceNote, setSourceNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [brushColor, setBrushColor] = useState('#38bdf8');
  const [hasSketch, setHasSketch] = useState(false);

  const sketchRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const presetPreviews = useMemo(
    () => PRESET_HEROES.map((h) => ({ hero: h, img: renderHeroPreviewDataUrl(h, 80) })),
    [],
  );

  const previewImg = useMemo(() => renderHeroPreviewDataUrl(previewHero, 128), [previewHero]);

  useEffect(() => {
    const canvas = sketchRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);

  const drawAt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sketchRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    ctx.fillStyle = brushColor;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
    setHasSketch(true);
  };

  const clearSketch = () => {
    const canvas = sketchRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHasSketch(false);
  };

  const handleGenerate = async () => {
    if (!prompt.trim() && !hasSketch) {
      setError('Describe your hero or doodle a sketch first!');
      return;
    }
    setLoading(true);
    setError(null);
    setSourceNote(null);

    try {
      const sketchBase64 = hasSketch ? sketchRef.current?.toDataURL('image/png') : undefined;
      const res = await api.generateHero(prompt.trim() || 'Cute sketched pixel hero', sketchBase64);
      setPreviewHero(res.hero);
      setSourceNote(
        res.source === 'gemini'
          ? 'Generated fresh 16×16 pixel art with Gemini!'
          : 'Generated procedurally (add GEMINI_API_KEY in .env for live AI art).',
      );
      chiptune.playSfx('correct');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate hero.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border-2 border-slate-700 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/90 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-pink-500/20 text-pink-300">
              <Brush className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-xl font-bold text-white">Hero Studio</h2>
              <p className="text-xs text-slate-400">Pick a hero, describe one, or doodle a sketch for Gemini</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid flex-1 gap-6 overflow-y-auto p-6 md:grid-cols-2">
          {/* Left: AI prompt + sketchpad */}
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-400">
                Describe Your Hero
              </label>
              <input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="e.g., Space corgi with a golden cape"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Optional Sketch Reference
                </span>
                <button
                  onClick={clearSketch}
                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-white"
                >
                  <Eraser className="h-3.5 w-3.5" /> Clear
                </button>
              </div>
              <canvas
                ref={sketchRef}
                width={200}
                height={200}
                onPointerDown={(e) => {
                  drawingRef.current = true;
                  drawAt(e);
                }}
                onPointerMove={(e) => {
                  if (drawingRef.current) drawAt(e);
                }}
                onPointerUp={() => {
                  drawingRef.current = false;
                }}
                onPointerLeave={() => {
                  drawingRef.current = false;
                }}
                className="mx-auto block h-44 w-44 cursor-crosshair touch-none rounded-2xl border-2 border-slate-700 bg-slate-950"
              />
              <div className="mt-2.5 flex flex-wrap justify-center gap-1.5">
                {BRUSH_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setBrushColor(c)}
                    className={`h-6 w-6 rounded-full border-2 transition ${
                      brushColor === c ? 'scale-115 border-amber-300' : 'border-slate-700'
                    }`}
                    style={{ backgroundColor: c }}
                    aria-label={`Color ${c}`}
                  />
                ))}
              </div>
            </div>

            <button
              onClick={handleGenerate}
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-amber-400 px-4 py-3 font-display text-sm font-bold text-slate-950 shadow-lg transition hover:brightness-110 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              {loading ? 'Crafting Pixel Hero...' : 'Generate Pixel Hero'}
            </button>

            {error && <p className="text-xs font-bold text-rose-400">{error}</p>}
            {sourceNote && <p className="text-xs text-emerald-300">{sourceNote}</p>}
          </div>

          {/* Right: Live preview + Presets */}
          <div className="flex flex-col justify-between space-y-4">
            <div className="flex flex-col items-center rounded-2xl border border-slate-800 bg-slate-950/70 p-5 text-center">
              <img
                src={previewImg}
                alt={previewHero.name}
                className="pixelated h-28 w-28 rounded-xl bg-slate-900/80 p-2"
              />
              <div className="mt-2 font-display text-lg font-bold text-amber-300">
                {previewHero.name}
              </div>
              <div className="text-xs text-slate-400">{previewHero.prompt}</div>
            </div>

            <div>
              <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                Or Pick a Classic Hero
              </div>
              <div className="grid grid-cols-4 gap-2">
                {presetPreviews.map(({ hero, img }) => (
                  <button
                    key={hero.id}
                    onClick={() => {
                      chiptune.playSfx('interact');
                      setPreviewHero(hero);
                    }}
                    className={`flex flex-col items-center rounded-xl border-2 p-2 transition ${
                      previewHero.id === hero.id
                        ? 'border-amber-400 bg-amber-400/15'
                        : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                    }`}
                  >
                    <img src={img} alt={hero.name} className="pixelated h-12 w-12" />
                    <span className="mt-1 truncate text-[10px] font-bold text-slate-200">
                      {hero.name.split(' ')[0]}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => {
                chiptune.playSfx('coin');
                onSelectHero(previewHero);
                onClose();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-400 px-4 py-3 font-display text-base font-bold text-slate-950 shadow-lg transition hover:bg-emerald-300"
            >
              <Sparkles className="h-4 w-4" /> Equip {previewHero.name}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

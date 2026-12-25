import { useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  FileUp,
  Loader2,
  Music,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import {
  AGE_LEVELS,
  BIOMES,
  type AgeLevel,
  type BiomeId,
  type MusicMood,
  type StudyDeck,
} from '../../shared/types';
import { api } from '../api/client';
import { chiptune } from '../engine/audio';

interface StudyPortalModalProps {
  activeDeck: StudyDeck;
  savedDecks: StudyDeck[];
  isSignedIn: boolean;
  onApplyDeck: (deck: StudyDeck) => void;
  onDeckSaved: (deck: StudyDeck) => void;
  onDeckDeleted: (deckId: string) => void;
  onClose: () => void;
}

const MOODS: { id: MusicMood; label: string }[] = [
  { id: 'adventurous', label: '⚔️ Adventurous' },
  { id: 'playful', label: '🎈 Playful' },
  { id: 'cozy', label: '🌸 Cozy' },
  { id: 'mysterious', label: '🔮 Mysterious' },
];

export function StudyPortalModal({
  activeDeck,
  savedDecks,
  isSignedIn,
  onApplyDeck,
  onDeckSaved,
  onDeckDeleted,
  onClose,
}: StudyPortalModalProps) {
  const [title, setTitle] = useState(activeDeck.title);
  const [notes, setNotes] = useState(activeDeck.sourceNotes);
  const [ageLevel, setAgeLevel] = useState<AgeLevel>(activeDeck.ageLevel);
  const [biome, setBiome] = useState<BiomeId>(activeDeck.biome);
  const [mood, setMood] = useState<MusicMood>(activeDeck.mood);
  const [vibeInput, setVibeInput] = useState('');
  const [vibeMessage, setVibeMessage] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [matchingVibe, setMatchingVibe] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const res = await api.extractNotes(file);
      setNotes(res.text);
      if (!title.trim() || title === 'Starter Adventure Deck') {
        setTitle(res.filename.replace(/\.[^.]+$/, ''));
      }
      chiptune.playSfx('coin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleMatchVibe = async () => {
    if (!vibeInput.trim()) return;
    setMatchingVibe(true);
    setError(null);
    try {
      const res = await api.matchTheme(vibeInput);
      setBiome(res.biome);
      setMood(res.mood);
      setVibeMessage(res.reason);
      chiptune.playSfx('interact');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not match world vibe.');
    } finally {
      setMatchingVibe(false);
    }
  };

  const handleBuildQuest = async () => {
    setGenerating(true);
    setError(null);
    try {
      const qRes = await api.generateQuestions(notes, ageLevel, 8);
      const saved = await api.saveDeck({
        title: title.trim() || 'My Study Quest',
        sourceNotes: notes,
        ageLevel,
        biome,
        mood,
        questions: qRes.questions,
      });
      onDeckSaved(saved.deck);
      onApplyDeck(saved.deck);
      chiptune.playSfx('victory');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to build study quest.');
    } finally {
      setGenerating(false);
    }
  };

  const copyShareUrl = async (shareId: string) => {
    const url = `${window.location.origin}/?quest=${shareId}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(shareId);
    chiptune.playSfx('coin');
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteDeck(id);
      onDeckDeleted(id);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border-2 border-slate-700 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/90 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/20 text-violet-300">
              <BookOpen className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-xl font-bold text-white">Study Portal & Worlds</h2>
              <p className="text-xs text-slate-400">
                Paste notes or upload a PDF, pick an age level, and travel to any biome
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid flex-1 gap-6 overflow-y-auto p-6 lg:grid-cols-5">
          {/* Left 3 cols: Create / Configure Quest */}
          <div className="space-y-4 lg:col-span-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Quest Title
                </label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Solar System Quiz"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Age Level
                </label>
                <select
                  value={ageLevel}
                  onChange={(e) => setAgeLevel(e.target.value as AgeLevel)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                >
                  {AGE_LEVELS.map((lvl) => (
                    <option key={lvl.id} value={lvl.id}>
                      {lvl.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Study Notes (Paste or Upload PDF / TXT)
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-2.5 py-1 text-xs font-bold text-violet-200 transition hover:bg-violet-500/25">
                  {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
                  Upload PDF / TXT
                  <input
                    type="file"
                    accept=".pdf,.txt,.md"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <textarea
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Paste facts, vocabulary, science notes, or math topics here! Leave blank to play with fun age-appropriate starter questions."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            {/* AI World & Mood Matcher */}
            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-3.5">
              <div className="mb-2 flex items-center gap-2">
                <input
                  value={vibeInput}
                  onChange={(e) => setVibeInput(e.target.value)}
                  placeholder="Describe a vibe (e.g., 'snowy magic castle' or 'space party')"
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
                <button
                  onClick={handleMatchVibe}
                  disabled={matchingVibe || !vibeInput.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-sky-300 disabled:opacity-50"
                >
                  {matchingVibe ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                  Match Vibe
                </button>
              </div>
              {vibeMessage && <p className="mb-2 text-xs text-sky-300">{vibeMessage}</p>}

              <div className="grid grid-cols-5 gap-1.5">
                {(Object.keys(BIOMES) as BiomeId[]).map((bId) => {
                  const b = BIOMES[bId];
                  return (
                    <button
                      key={bId}
                      onClick={() => setBiome(bId)}
                      className={`rounded-xl border-2 px-2 py-2 text-center text-[11px] font-bold transition ${
                        biome === bId
                          ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                          : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <span
                        className="mx-auto mb-1 block h-3 w-8 rounded-full"
                        style={{ backgroundColor: b.palette.groundA }}
                      />
                      {b.name.split(' ')[0]}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <Music className="h-3.5 w-3.5 text-slate-400" />
                {MOODS.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setMood(m.id)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                      mood === m.id
                        ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                        : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {error && <p className="text-xs font-bold text-rose-400">{error}</p>}

            <button
              onClick={handleBuildQuest}
              disabled={generating}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-500 to-amber-400 px-5 py-3.5 font-display text-base font-bold text-slate-950 shadow-lg transition hover:brightness-110 disabled:opacity-60"
            >
              {generating ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
              {generating ? 'Generating Questions & Opening Portal...' : 'Launch Study Quest & Travel!'}
            </button>
          </div>

          {/* Right 2 cols: Saved Decks & Share Links */}
          <div className="flex flex-col rounded-2xl border border-slate-800 bg-slate-950/60 p-4 lg:col-span-2">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-amber-300">
                Saved Study Quests
              </h3>
              <span className="text-[11px] text-slate-400">
                {isSignedIn ? `${savedDecks.length} saved` : 'Guest session'}
              </span>
            </div>

            {activeDeck.shareId && (
              <div className="mb-3 rounded-xl border border-emerald-500/30 bg-emerald-950/40 p-3">
                <div className="text-[11px] font-bold text-emerald-300">Active Quest Share Link</div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="truncate text-xs text-slate-300">{activeDeck.title}</span>
                  <button
                    onClick={() => copyShareUrl(activeDeck.shareId)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-400 px-2.5 py-1 text-[11px] font-extrabold text-slate-950"
                  >
                    {copiedId === activeDeck.shareId ? (
                      <>
                        <Check className="h-3 w-3" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Share
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            <div className="flex-1 space-y-2 overflow-y-auto">
              {savedDecks.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  {isSignedIn
                    ? 'Build your first quest to save & share it with friends or classmates!'
                    : 'Sign in from the top bar to save your study decks across visits.'}
                </p>
              ) : (
                savedDecks.map((deck) => (
                  <div
                    key={deck.id}
                    className="rounded-xl border border-slate-800 bg-slate-900/90 p-3 transition hover:border-slate-700"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-white">{deck.title}</div>
                        <div className="text-[11px] text-slate-400">
                          Ages {deck.ageLevel} · {BIOMES[deck.biome].name} · {deck.questions.length} Qs
                        </div>
                      </div>
                      <button
                        onClick={() => handleDelete(deck.id)}
                        className="text-slate-500 hover:text-rose-400"
                        aria-label="Delete deck"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-2 flex gap-1.5">
                      <button
                        onClick={() => {
                          onApplyDeck(deck);
                          chiptune.playSfx('interact');
                          onClose();
                        }}
                        className="flex-1 rounded-lg bg-slate-800 py-1.5 text-[11px] font-bold text-amber-300 hover:bg-slate-700"
                      >
                        Play Quest
                      </button>
                      <button
                        onClick={() => copyShareUrl(deck.shareId)}
                        className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold text-slate-300 hover:bg-slate-700"
                      >
                        {copiedId === deck.shareId ? 'Copied!' : 'Copy Link'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Brush,
  Coins,
  Crown,
  Heart,
  LogOut,
  Play,
  Sparkles,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  applyXpGain,
  BIOMES,
  xpForNextLevel,
  type AuthUser,
  type PlayerProfile,
  type StudyDeck,
} from '../shared/types';
import { PRESET_HEROES } from '../shared/heroes';
import { createBattleEnemy, type BattleEnemy } from '../shared/combat';
import { generateWorldMap, type WorldEnemy, type WorldMap, type WorldStation } from '../shared/world';
import { api } from './api/client';
import { chiptune } from './engine/audio';
import { renderHeroPreviewDataUrl } from './engine/pixelArt';
import { OverworldCanvas } from './components/OverworldCanvas';
import { BattleView } from './components/BattleView';
import { HeroStudioModal } from './components/HeroStudioModal';
import { StudyPortalModal } from './components/StudyPortalModal';
import { MerchantModal } from './components/MerchantModal';
import { AuthModal } from './components/AuthModal';

const STARTER_DECK: StudyDeck = {
  id: 'starter-deck',
  shareId: '',
  title: 'Starter Science & Math Quest',
  sourceNotes: '',
  ageLevel: '6-7',
  biome: 'meadow',
  mood: 'adventurous',
  createdAt: new Date().toISOString(),
  questions: [
    {
      id: 's1',
      question: 'What do plants need from the sky to make their own food?',
      options: ['Sunlight', 'Snowballs', 'Sand', 'Rocks'],
      correctIndex: 0,
      explanation: 'Plants use sunlight, water, and air to make food in their leaves!',
      topicTag: 'Science',
    },
    {
      id: 's2',
      question: 'If you collect 8 star coins and find 6 more, how many do you have?',
      options: ['12', '13', '14', '15'],
      correctIndex: 2,
      explanation: '8 + 6 = 14 star coins!',
      topicTag: 'Math',
    },
    {
      id: 's3',
      question: 'Which planet in our solar system is famous for its big icy rings?',
      options: ['Mars', 'Saturn', 'Mercury', 'Venus'],
      correctIndex: 1,
      explanation: 'Saturn is surrounded by dazzling rings made of ice and rock!',
      topicTag: 'Space',
    },
    {
      id: 's4',
      question: 'When water gets super cold and turns solid, what does it become?',
      options: ['Steam', 'Ice', 'Cloud', 'Wind'],
      correctIndex: 1,
      explanation: 'Freezing liquid water turns it into solid ice!',
      topicTag: 'Science',
    },
  ],
};

function makeGuestProfile(): PlayerProfile {
  return {
    username: 'Guest Hero',
    isGuest: true,
    level: 1,
    xp: 0,
    coins: 20,
    potions: 2,
    maxHp: 100,
    spellPowerBonus: 0,
    defeatedBosses: [],
    hero: PRESET_HEROES[0],
    activeBiome: 'meadow',
    activeMood: 'adventurous',
  };
}

export function App() {
  const [started, setStarted] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<PlayerProfile>(makeGuestProfile);
  const [currentHp, setCurrentHp] = useState(100);
  const [activeDeck, setActiveDeck] = useState<StudyDeck>(STARTER_DECK);
  const [savedDecks, setSavedDecks] = useState<StudyDeck[]>([]);
  const [worldMap, setWorldMap] = useState<WorldMap>(() => generateWorldMap('meadow'));
  const [activeBattle, setActiveBattle] = useState<{
    worldEnemyId: string;
    enemy: BattleEnemy;
  } | null>(null);
  const [openModal, setOpenModal] = useState<'hero' | 'portal' | 'merchant' | 'auth' | null>(null);
  const [muted, setMuted] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const heroAvatarUrl = useMemo(() => renderHeroPreviewDataUrl(profile.hero, 64), [profile.hero]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  // Load session + optional shared quest link (?quest=xxxx) on mount
  useEffect(() => {
    void (async () => {
      try {
        const me = await api.me();
        if (me.user && me.profile) {
          setUser(me.user);
          setProfile(me.profile);
          setCurrentHp(me.profile.maxHp);
          setWorldMap(generateWorldMap(me.profile.activeBiome));
          const decksRes = await api.listDecks();
          setSavedDecks(decksRes.decks);
        }
      } catch {
        // Guest fallback
      }

      const params = new URLSearchParams(window.location.search);
      const shareId = params.get('quest');
      if (shareId) {
        try {
          const shared = await api.getSharedDeck(shareId);
          setActiveDeck(shared.deck);
          setProfile((prev) => ({
            ...prev,
            activeBiome: shared.deck.biome,
            activeMood: shared.deck.mood,
          }));
          setWorldMap(generateWorldMap(shared.deck.biome));
          showToast(`Loaded shared quest: "${shared.deck.title}"!`);
        } catch {
          showToast('Shared quest link was not found — using starter quest.');
        }
      }
    })();
  }, [showToast]);

  // Persist profile updates when signed in
  const updateProfile = useCallback(
    (updater: (prev: PlayerProfile) => PlayerProfile) => {
      setProfile((prev) => {
        const next = updater(prev);
        if (user) {
          void api.saveProfile(next).catch(() => {});
        }
        return next;
      });
    },
    [user],
  );

  // Music switcher
  useEffect(() => {
    if (!started) return;
    if (activeBattle) {
      chiptune.startMusic('battle');
    } else {
      chiptune.startMusic(profile.activeMood);
    }
    return () => {
      chiptune.stopMusic();
    };
  }, [started, activeBattle, profile.activeMood]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    chiptune.setMuted(next);
  };

  const handleStartAdventure = () => {
    setStarted(true);
    chiptune.playSfx('victory');
    chiptune.startMusic(profile.activeMood);
  };

  const handleInteractStation = useCallback(
    (station: WorldStation) => {
      chiptune.playSfx('interact');
      if (station.kind === 'hero_studio') {
        setOpenModal('hero');
      } else if (station.kind === 'study_portal') {
        setOpenModal('portal');
      } else if (station.kind === 'merchant') {
        setOpenModal('merchant');
      } else if (station.kind === 'shrine') {
        setCurrentHp(profile.maxHp);
        chiptune.playSfx('heal');
        showToast('💖 Healing Shrine restored your HP to full!');
      }
    },
    [profile.maxHp, showToast],
  );

  const handleEncounterEnemy = useCallback(
    (worldEnemy: WorldEnemy) => {
      chiptune.playSfx('interact');
      const battleEnemy = createBattleEnemy(
        worldEnemy.id,
        worldEnemy.kind,
        profile.level,
        worldEnemy.isBoss,
        worldEnemy.name,
      );
      setActiveBattle({ worldEnemyId: worldEnemy.id, enemy: battleEnemy });
    },
    [profile.level],
  );

  const handleBattleFinish = (result: {
    outcome: 'victory' | 'defeat' | 'run';
    remainingHp: number;
    remainingPotions: number;
    xpEarned: number;
    coinsEarned: number;
    correctCount: number;
    wrongCount: number;
  }) => {
    const current = activeBattle;
    setActiveBattle(null);
    setCurrentHp(Math.max(1, result.remainingHp));

    if (result.outcome === 'victory' && current) {
      setWorldMap((prev) => ({
        ...prev,
        enemies: prev.enemies.map((e) =>
          e.id === current.worldEnemyId ? { ...e, defeated: true } : e,
        ),
      }));

      const xpRes = applyXpGain(profile.level, profile.xp, result.xpEarned);
      const isNewBoss =
        current.enemy.isBoss && !profile.defeatedBosses.includes(profile.activeBiome);

      updateProfile((prev) => ({
        ...prev,
        level: xpRes.level,
        xp: xpRes.xp,
        coins: prev.coins + result.coinsEarned,
        potions: result.remainingPotions,
        maxHp: xpRes.leveledUp ? prev.maxHp + 10 : prev.maxHp,
        defeatedBosses: isNewBoss
          ? [...prev.defeatedBosses, prev.activeBiome]
          : prev.defeatedBosses,
      }));

      if (xpRes.leveledUp) {
        setCurrentHp((hp) => hp + 10);
        chiptune.playSfx('levelup');
        showToast(`🎉 LEVEL UP! You reached Level ${xpRes.level} (+10 Max HP)!`);
      } else if (current.enemy.isBoss) {
        showToast(`👑 You conquered ${BIOMES[profile.activeBiome].name}! Try a new biome in the Study Portal!`);
      } else {
        showToast(`✨ +${result.xpEarned} XP & +${result.coinsEarned} Coins!`);
      }
    } else {
      updateProfile((prev) => ({
        ...prev,
        coins: prev.coins + result.coinsEarned,
        potions: result.remainingPotions,
      }));
    }
  };

  const handlePurchase = (item: 'potion' | 'spellbook' | 'heart') => {
    if (item === 'potion' && profile.coins >= 15) {
      updateProfile((p) => ({ ...p, coins: p.coins - 15, potions: p.potions + 1 }));
      showToast('🧪 Bought a Berry Potion!');
    } else if (item === 'spellbook' && profile.coins >= 35) {
      updateProfile((p) => ({ ...p, coins: p.coins - 35, spellPowerBonus: p.spellPowerBonus + 4 }));
      showToast('📘 Starlight Tome equipped! +4 Spell Power!');
    } else if (item === 'heart' && profile.coins >= 40) {
      updateProfile((p) => ({ ...p, coins: p.coins - 40, maxHp: p.maxHp + 20 }));
      setCurrentHp((hp) => hp + 20);
      showToast('💖 Heart Crystal absorbed! +20 Max HP!');
    }
  };

  const handleApplyDeck = (deck: StudyDeck) => {
    setActiveDeck(deck);
    updateProfile((prev) => ({
      ...prev,
      activeBiome: deck.biome,
      activeMood: deck.mood,
    }));
    setWorldMap(generateWorldMap(deck.biome));
    showToast(`🌀 Traveled to ${BIOMES[deck.biome].name} with "${deck.title}"!`);
  };

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    setSavedDecks([]);
    const guest = makeGuestProfile();
    setProfile(guest);
    setCurrentHp(guest.maxHp);
    showToast('Signed out — playing as Guest Hero.');
  };

  if (!started) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-indigo-950 via-slate-950 to-emerald-950 px-6 text-center">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.18),_transparent_55%)]" />

        <div className="relative z-10 max-w-2xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/10 px-4 py-1.5 text-xs font-extrabold text-amber-300">
            <Sparkles className="h-4 w-4" /> Code-Driven 2D Pixel RPG · Powered by Gemini
          </div>

          <h1 className="font-pixel text-4xl tracking-wider text-amber-300 drop-shadow-[0_4px_0_rgba(15,23,42,1)] sm:text-6xl">
            WUNDR LIVE
          </h1>

          <p className="mx-auto max-w-xl text-base text-slate-300 sm:text-lg">
            Turn your study notes or PDFs into a real playable 2D RPG adventure. Craft your own pixel
            hero, explore tilemap worlds, battle roaming creatures with spells, and conquer biome bosses!
          </p>

          <div className="mx-auto flex w-fit items-center gap-4 rounded-2xl border border-slate-700/80 bg-slate-900/80 px-5 py-3 shadow-xl">
            <img src={heroAvatarUrl} alt={profile.hero.name} className="pixelated h-14 w-14" />
            <div className="text-left">
              <div className="font-display text-base font-bold text-white">{profile.hero.name}</div>
              <div className="text-xs text-slate-400">
                Active Quest: <span className="text-amber-300">{activeDeck.title}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={handleStartAdventure}
              className="inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 px-8 py-4 font-display text-xl font-bold text-slate-950 shadow-xl shadow-amber-500/20 transition hover:scale-105 hover:brightness-110"
            >
              <Play className="h-6 w-6 fill-slate-950" /> Start Adventure
            </button>

            {!user && (
              <button
                onClick={() => setOpenModal('auth')}
                className="inline-flex items-center gap-2 rounded-2xl border-2 border-slate-700 bg-slate-900/90 px-6 py-4 font-display text-base font-bold text-slate-200 transition hover:border-amber-400 hover:text-white"
              >
                <User className="h-5 w-5" /> Sign In / Save Progress
              </button>
            )}
          </div>

          <p className="text-xs text-slate-500">
            Move with WASD or Arrow Keys · Interact with E / Space · Touch D-Pad supported
          </p>
        </div>

        {openModal === 'auth' && (
          <AuthModal
            onSuccess={(u, p) => {
              setUser(u);
              setProfile(p);
              setCurrentHp(p.maxHp);
              setWorldMap(generateWorldMap(p.activeBiome));
              void api.listDecks().then((r) => setSavedDecks(r.decks));
            }}
            onClose={() => setOpenModal(null)}
          />
        )}
      </div>
    );
  }

  const xpNeeded = xpForNextLevel(profile.level);
  const xpPct = Math.min(100, Math.round((profile.xp / xpNeeded) * 100));
  const hpPct = Math.min(100, Math.round((currentHp / profile.maxHp) * 100));
  const enemiesLeft = worldMap.enemies.filter((e) => !e.defeated).length;

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-950">
      {/* Top RPG HUD */}
      <header className="z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/95 px-4 py-2.5 shadow-lg">
        {/* Hero stats */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setOpenModal('hero')}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 transition hover:border-amber-400"
            title="Open Hero Studio"
          >
            <img src={heroAvatarUrl} alt={profile.hero.name} className="pixelated h-9 w-9" />
          </button>

          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-extrabold">
              <span className="font-display text-sm text-white">{profile.hero.name}</span>
              <span className="rounded-md bg-sky-500/20 px-1.5 py-0.5 text-[11px] text-sky-300">
                Lv.{profile.level}
              </span>
              <span className="inline-flex items-center gap-1 text-amber-300">
                <Coins className="h-3.5 w-3.5" /> {profile.coins}
              </span>
              <span className="text-emerald-300">🧪 {profile.potions}</span>
              {profile.defeatedBosses.length > 0 && (
                <span className="inline-flex items-center gap-0.5 text-amber-300" title="Bosses defeated">
                  <Crown className="h-3.5 w-3.5" /> {profile.defeatedBosses.length}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1">
                <Heart className="h-3 w-3 fill-rose-500 text-rose-500" />
                <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full bg-emerald-400 transition-all" style={{ width: `${hpPct}%` }} />
                </div>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-bold text-sky-400">XP</span>
                <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full bg-sky-400 transition-all" style={{ width: `${xpPct}%` }} />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* World & Quest pill */}
        <div className="hidden items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900 px-3.5 py-1.5 text-xs md:flex">
          <span className="font-display font-bold text-amber-300">
            {BIOMES[profile.activeBiome].name}
          </span>
          <span className="text-slate-600">·</span>
          <span className="max-w-44 truncate text-slate-300">{activeDeck.title}</span>
          <span className="text-slate-600">·</span>
          <span className="text-rose-300">{enemiesLeft} foes left</span>
        </div>

        {/* Quick Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setOpenModal('hero')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:border-pink-400 hover:text-white"
          >
            <Brush className="h-3.5 w-3.5 text-pink-400" /> Hero
          </button>
          <button
            onClick={() => setOpenModal('portal')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/50 bg-violet-500/15 px-3 py-1.5 text-xs font-bold text-violet-200 transition hover:bg-violet-500/25"
          >
            <BookOpen className="h-3.5 w-3.5 text-violet-300" /> Study Portal
          </button>
          <button
            onClick={toggleMute}
            className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-300 transition hover:border-amber-400 hover:text-white"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
          </button>
          {user ? (
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-300 transition hover:border-rose-400 hover:text-white"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" /> {user.username}
            </button>
          ) : (
            <button
              onClick={() => setOpenModal('auth')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 transition hover:bg-amber-300"
            >
              <User className="h-3.5 w-3.5" /> Sign In
            </button>
          )}
        </div>
      </header>

      {/* Main 2D Tilemap Canvas */}
      <main className="relative flex-1 overflow-hidden">
        <OverworldCanvas
          map={worldMap}
          hero={profile.hero}
          paused={Boolean(activeBattle || openModal)}
          onInteractStation={handleInteractStation}
          onEncounterEnemy={handleEncounterEnemy}
        />

        {toast && (
          <div className="pointer-events-none absolute top-4 left-1/2 z-30 -translate-x-1/2 rounded-2xl border border-amber-400/60 bg-slate-950/95 px-5 py-2.5 text-sm font-bold text-amber-200 shadow-2xl">
            {toast}
          </div>
        )}
      </main>

      {/* Battle Overlay */}
      {activeBattle && (
        <BattleView
          biome={profile.activeBiome}
          hero={profile.hero}
          enemy={activeBattle.enemy}
          questions={activeDeck.questions}
          playerHp={currentHp}
          playerMaxHp={profile.maxHp}
          playerSpellBonus={profile.spellPowerBonus}
          potions={profile.potions}
          onFinish={handleBattleFinish}
        />
      )}

      {/* Modals */}
      {openModal === 'hero' && (
        <HeroStudioModal
          currentHero={profile.hero}
          onSelectHero={(hero) => updateProfile((p) => ({ ...p, hero }))}
          onClose={() => setOpenModal(null)}
        />
      )}

      {openModal === 'portal' && (
        <StudyPortalModal
          activeDeck={activeDeck}
          savedDecks={savedDecks}
          isSignedIn={Boolean(user)}
          onApplyDeck={handleApplyDeck}
          onDeckSaved={(deck) => setSavedDecks((prev) => [deck, ...prev.filter((d) => d.id !== deck.id)])}
          onDeckDeleted={(id) => setSavedDecks((prev) => prev.filter((d) => d.id !== id))}
          onClose={() => setOpenModal(null)}
        />
      )}

      {openModal === 'merchant' && (
        <MerchantModal
          profile={profile}
          onPurchase={handlePurchase}
          onClose={() => setOpenModal(null)}
        />
      )}

      {openModal === 'auth' && (
        <AuthModal
          onSuccess={(u, p) => {
            setUser(u);
            setProfile(p);
            setCurrentHp(p.maxHp);
            setWorldMap(generateWorldMap(p.activeBiome));
            void api.listDecks().then((r) => setSavedDecks(r.decks));
            showToast(`Welcome, ${u.username}! Your progress is now saved.`);
          }}
          onClose={() => setOpenModal(null)}
        />
      )}
    </div>
  );
}
export default App;

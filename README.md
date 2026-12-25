# Wundr Live

A kid-friendly **2D tilemap educational RPG** rebuilt from scratch with code-driven pixel art, procedural Web Audio chiptune music, a real Express + SQLite backend, and **Google Gemini** for everything AI.

## Features

- **Real 2D Tilemap RPG Overworld (HTML5 Canvas)**: 60fps camera follow, axis-separated wall-sliding collision, 5 handcrafted procedural biomes (`Sunlit Meadow`, `Blossom Grove`, `Frostpeak Tundra`, `Ember Caldera`, `Starlight Nebula`), animated water/flowers, roaming enemies with patrol + aggro AI, biome bosses, minimap, keyboard (WASD/Arrows) + touch D-pad.
- **Tactical Study Battles**: 4 distinct spells (`Fireball`, `Frostbolt` chill, `Star Spark` bonus coins, `Terra Shield` damage absorption), answer streaks, Berry Potions, animated projectiles, floating damage numbers, and instant friendly explanations after every question.
- **100% Code-Driven Pixel Art & Web Audio Synth**: Zero hard-coded PNG UI overlays or external MP3s. Heroes, enemies, tilesets, village stations, and 4 looping chiptune moods + retro SFX are all synthesized in code.
- **Powered by Gemini (with Graceful Fallbacks)**:
  - **Study Portal**: Paste notes or upload a `.pdf` / `.txt` file, pick an age bracket (`4–5` up to `12+`), generate a Study Quest with Gemini, save it, and copy a **shareable link** (`/?quest=<shareId>`).
  - **Hero Studio**: Describe a hero or doodle a sketch to generate a 16×16 directional pixel sprite, or pick from built-in classics.
  - **World Vibe Matcher**: Describe any mood/setting and Gemini matches the biome and chiptune soundtrack.
- **Accounts, Progression & Persistence**: Username/password auth (scrypt + HTTP-only cookies), SQLite (`node:sqlite`) persistence for XP, levels, coins, Owl Merchant upgrades, defeated bosses, custom heroes, and saved study decks.

## Quick Start

```bash
npm install
cp .env.example .env
# Optional: add your GEMINI_API_KEY in .env (game runs with built-in fallbacks without it)
npm run dev
```

- Frontend dev server: `http://localhost:5173`
- Backend API: `http://localhost:3001`

## Production Build & Run

```bash
npm test
npm run build
npm start
```

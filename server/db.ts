import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AgeLevel, BiomeId, MusicMood, PlayerProfile, QuizQuestion, StudyDeck } from '../shared/types.js';
import { PRESET_HEROES } from '../shared/heroes.js';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'wundr.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS profiles (
    user_id TEXT PRIMARY KEY,
    profile_json TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS decks (
    id TEXT PRIMARY KEY,
    share_id TEXT NOT NULL UNIQUE,
    user_id TEXT,
    title TEXT NOT NULL,
    source_notes TEXT NOT NULL,
    age_level TEXT NOT NULL,
    biome TEXT NOT NULL,
    mood TEXT NOT NULL,
    questions_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);

export function defaultProfile(username: string, isGuest: boolean): PlayerProfile {
  return {
    username,
    isGuest,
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

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

export function createUser(username: string, password: string): { id: string; username: string } {
  const id = crypto.randomUUID();
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPassword(password, salt);
  const now = new Date().toISOString();

  const insertUser = db.prepare(
    'INSERT INTO users (id, username, password_hash, salt, created_at) VALUES (?, ?, ?, ?, ?)',
  );
  insertUser.run(id, username.trim(), hash, salt, now);

  const profile = defaultProfile(username.trim(), false);
  const insertProfile = db.prepare(
    'INSERT INTO profiles (user_id, profile_json, updated_at) VALUES (?, ?, ?)',
  );
  insertProfile.run(id, JSON.stringify(profile), now);

  return { id, username: username.trim() };
}

export function verifyUser(username: string, password: string): { id: string; username: string } | null {
  const row = db
    .prepare('SELECT id, username, password_hash, salt FROM users WHERE username = ?')
    .get(username.trim()) as
    | { id: string; username: string; password_hash: string; salt: string }
    | undefined;

  if (!row) return null;

  const candidate = hashPassword(password, row.salt);
  const valid = crypto.timingSafeEqual(
    Buffer.from(candidate, 'hex'),
    Buffer.from(row.password_hash, 'hex'),
  );
  return valid ? { id: row.id, username: row.username } : null;
}

export function createSession(userId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(
    token,
    userId,
    new Date().toISOString(),
  );
  return token;
}

export function getUserBySession(token: string): { id: string; username: string } | null {
  const row = db
    .prepare(
      `SELECT u.id, u.username
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`,
    )
    .get(token) as { id: string; username: string } | undefined;
  return row ?? null;
}

export function deleteSession(token: string): void {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export function getProfile(userId: string, username: string): PlayerProfile {
  const row = db
    .prepare('SELECT profile_json FROM profiles WHERE user_id = ?')
    .get(userId) as { profile_json: string } | undefined;

  if (!row) {
    const fresh = defaultProfile(username, false);
    saveProfile(userId, fresh);
    return fresh;
  }

  return JSON.parse(row.profile_json) as PlayerProfile;
}

export function saveProfile(userId: string, profile: PlayerProfile): void {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO profiles (user_id, profile_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET profile_json = excluded.profile_json, updated_at = excluded.updated_at`,
  ).run(userId, JSON.stringify({ ...profile, isGuest: false }), now);
}

function rowToDeck(row: Record<string, unknown>): StudyDeck {
  return {
    id: String(row.id),
    shareId: String(row.share_id),
    title: String(row.title),
    sourceNotes: String(row.source_notes),
    ageLevel: row.age_level as AgeLevel,
    biome: row.biome as BiomeId,
    mood: row.mood as MusicMood,
    questions: JSON.parse(String(row.questions_json)) as QuizQuestion[],
    createdAt: String(row.created_at),
  };
}

export function createDeck(params: {
  userId: string | null;
  title: string;
  sourceNotes: string;
  ageLevel: AgeLevel;
  biome: BiomeId;
  mood: MusicMood;
  questions: QuizQuestion[];
}): StudyDeck {
  const id = crypto.randomUUID();
  const shareId = crypto.randomBytes(4).toString('hex');
  const createdAt = new Date().toISOString();

  db.prepare(
    `INSERT INTO decks (id, share_id, user_id, title, source_notes, age_level, biome, mood, questions_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    shareId,
    params.userId,
    params.title,
    params.sourceNotes,
    params.ageLevel,
    params.biome,
    params.mood,
    JSON.stringify(params.questions),
    createdAt,
  );

  return {
    id,
    shareId,
    title: params.title,
    sourceNotes: params.sourceNotes,
    ageLevel: params.ageLevel,
    biome: params.biome,
    mood: params.mood,
    questions: params.questions,
    createdAt,
  };
}

export function listDecksForUser(userId: string): StudyDeck[] {
  const rows = db
    .prepare('SELECT * FROM decks WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
    .all(userId) as Record<string, unknown>[];
  return rows.map(rowToDeck);
}

export function getDeckByShareId(shareId: string): StudyDeck | null {
  const row = db
    .prepare('SELECT * FROM decks WHERE share_id = ?')
    .get(shareId) as Record<string, unknown> | undefined;
  return row ? rowToDeck(row) : null;
}

export function deleteDeck(deckId: string, userId: string): boolean {
  const result = db
    .prepare('DELETE FROM decks WHERE id = ? AND user_id = ?')
    .run(deckId, userId);
  return Number(result.changes) > 0;
}

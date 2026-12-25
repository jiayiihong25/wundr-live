import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { z } from 'zod';
import {
  createDeck,
  createSession,
  createUser,
  deleteDeck,
  deleteSession,
  getDeckByShareId,
  getProfile,
  getUserBySession,
  listDecksForUser,
  saveProfile,
  verifyUser,
} from './db.js';
import {
  generateHeroWithGemini,
  generateQuestionsWithGemini,
  matchThemeWithGemini,
} from './gemini.js';
import type { PlayerProfile } from '../shared/types.js';

const app = express();
const PORT = Number(process.env.PORT ?? 3001);
const SESSION_COOKIE = 'wundr_session';

app.use(express.json({ limit: '4mb' }));
app.use(cookieParser());

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function getAuthUser(req: Request): { id: string; username: string } | null {
  const token = req.cookies?.[SESSION_COOKIE];
  if (typeof token !== 'string' || !token) return null;
  return getUserBySession(token);
}

function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 1000 * 60 * 60 * 24 * 30,
  });
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

// Auth routes
const AuthBodySchema = z.object({
  username: z
    .string()
    .trim()
    .min(2, 'Username must be at least 2 characters')
    .max(24, 'Username must be 24 characters or fewer')
    .regex(/^[a-zA-Z0-9_-]+$/, 'Use letters, numbers, underscores, or hyphens'),
  password: z.string().min(4, 'Password must be at least 4 characters').max(72),
});

app.post('/api/auth/register', (req, res) => {
  const parsed = AuthBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' });
    return;
  }

  try {
    const user = createUser(parsed.data.username, parsed.data.password);
    const token = createSession(user.id);
    setSessionCookie(res, token);
    const profile = getProfile(user.id, user.username);
    res.status(201).json({ user, profile });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '';
    if (message.includes('UNIQUE')) {
      res.status(409).json({ error: 'That hero username is already taken.' });
      return;
    }
    res.status(500).json({ error: 'Could not create account.' });
  }
});

app.post('/api/auth/login', (req, res) => {
  const parsed = AuthBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid credentials' });
    return;
  }

  const user = verifyUser(parsed.data.username, parsed.data.password);
  if (!user) {
    res.status(401).json({ error: 'Wrong username or password.' });
    return;
  }

  const token = createSession(user.id);
  setSessionCookie(res, token);
  const profile = getProfile(user.id, user.username);
  res.json({ user, profile });
});

app.post('/api/auth/logout', (req, res) => {
  const token = req.cookies?.[SESSION_COOKIE];
  if (typeof token === 'string' && token) {
    deleteSession(token);
  }
  res.clearCookie(SESSION_COOKIE);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const user = getAuthUser(req);
  if (!user) {
    res.json({ user: null, profile: null });
    return;
  }
  const profile = getProfile(user.id, user.username);
  res.json({ user, profile });
});

// Profile persistence
app.put('/api/profile', (req, res) => {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Sign in to save your profile.' });
    return;
  }

  const profile = req.body?.profile as PlayerProfile | undefined;
  if (!profile || typeof profile.level !== 'number' || !profile.hero) {
    res.status(400).json({ error: 'Invalid profile payload.' });
    return;
  }

  saveProfile(user.id, { ...profile, username: user.username, isGuest: false });
  res.json({ ok: true });
});

// Study Notes PDF/TXT extraction
app.post('/api/notes/extract', upload.single('file'), async (req, res) => {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: 'No file uploaded.' });
    return;
  }

  try {
    if (file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf')) {
      const pdfParse = (await import('pdf-parse')).default;
      const result = await pdfParse(file.buffer);
      res.json({
        filename: file.originalname,
        text: result.text.trim().slice(0, 12000),
      });
      return;
    }

    const text = file.buffer.toString('utf8').trim().slice(0, 12000);
    res.json({ filename: file.originalname, text });
  } catch (err) {
    console.error('[Notes] Failed to parse uploaded file:', err);
    res.status(422).json({ error: 'Could not read that file. Try a text-based PDF or .txt file.' });
  }
});

// AI endpoints
const QuestionsRequestSchema = z.object({
  notes: z.string().max(12000).default(''),
  ageLevel: z.enum(['4-5', '6-7', '8-9', '10-11', '12+']).default('6-7'),
  count: z.number().int().min(4).max(16).default(8),
});

app.post('/api/ai/questions', async (req, res) => {
  const parsed = QuestionsRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid question request.' });
    return;
  }

  const result = await generateQuestionsWithGemini(
    parsed.data.notes,
    parsed.data.ageLevel,
    parsed.data.count,
  );
  res.json(result);
});

const HeroRequestSchema = z.object({
  prompt: z.string().min(1).max(200),
  sketchBase64: z.string().max(2_000_000).optional(),
});

app.post('/api/ai/hero', async (req, res) => {
  const parsed = HeroRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please describe your hero first!' });
    return;
  }

  const result = await generateHeroWithGemini(parsed.data.prompt, parsed.data.sketchBase64);
  res.json(result);
});

const ThemeRequestSchema = z.object({
  vibe: z.string().min(1).max(200),
});

app.post('/api/ai/theme', async (req, res) => {
  const parsed = ThemeRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please describe a world vibe!' });
    return;
  }

  const result = await matchThemeWithGemini(parsed.data.vibe);
  res.json(result);
});

// Study Decks + Shareable Links
const CreateDeckSchema = z.object({
  title: z.string().trim().min(1).max(80),
  sourceNotes: z.string().max(12000).default(''),
  ageLevel: z.enum(['4-5', '6-7', '8-9', '10-11', '12+']),
  biome: z.enum(['meadow', 'blossom', 'glacier', 'volcano', 'nebula']),
  mood: z.enum(['adventurous', 'playful', 'mysterious', 'cozy']),
  questions: z.array(
    z.object({
      id: z.string(),
      question: z.string(),
      options: z.tuple([z.string(), z.string(), z.string(), z.string()]),
      correctIndex: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
      explanation: z.string(),
      topicTag: z.string(),
    }),
  ).min(1),
});

app.get('/api/decks', (req, res) => {
  const user = getAuthUser(req);
  if (!user) {
    res.json({ decks: [] });
    return;
  }
  res.json({ decks: listDecksForUser(user.id) });
});

app.post('/api/decks', (req, res) => {
  const parsed = CreateDeckSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid study deck data.' });
    return;
  }

  const user = getAuthUser(req);
  const deck = createDeck({
    userId: user?.id ?? null,
    ...parsed.data,
  });
  res.status(201).json({ deck });
});

app.get('/api/decks/share/:shareId', (req, res) => {
  const deck = getDeckByShareId(req.params.shareId);
  if (!deck) {
    res.status(404).json({ error: 'Study quest link not found.' });
    return;
  }
  res.json({ deck });
});

app.delete('/api/decks/:id', (req, res) => {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Sign in to delete saved decks.' });
    return;
  }
  const deleted = deleteDeck(req.params.id, user.id);
  res.json({ ok: deleted });
});

// Serve built frontend in production
const DIST_DIR = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`✨ Wundr Live API running on http://localhost:${PORT}`);
});

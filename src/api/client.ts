import type {
  AgeLevel,
  AuthUser,
  BiomeId,
  HeroSpriteSpec,
  MusicMood,
  PlayerProfile,
  QuizQuestion,
  StudyDeck,
} from '../../shared/types';

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init?.headers ?? {}),
    },
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  health: () => apiFetch<{ ok: boolean; geminiConfigured: boolean }>('/api/health'),

  me: () => apiFetch<{ user: AuthUser | null; profile: PlayerProfile | null }>('/api/auth/me'),

  register: (username: string, password: string) =>
    apiFetch<{ user: AuthUser; profile: PlayerProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  login: (username: string, password: string) =>
    apiFetch<{ user: AuthUser; profile: PlayerProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  logout: () => apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  saveProfile: (profile: PlayerProfile) =>
    apiFetch<{ ok: boolean }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify({ profile }),
    }),

  extractNotes: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return apiFetch<{ filename: string; text: string }>('/api/notes/extract', {
      method: 'POST',
      body: form,
    });
  },

  generateQuestions: (notes: string, ageLevel: AgeLevel, count = 8) =>
    apiFetch<{ questions: QuizQuestion[]; source: 'gemini' | 'fallback' }>('/api/ai/questions', {
      method: 'POST',
      body: JSON.stringify({ notes, ageLevel, count }),
    }),

  generateHero: (prompt: string, sketchBase64?: string) =>
    apiFetch<{ hero: HeroSpriteSpec; source: 'gemini' | 'fallback' }>('/api/ai/hero', {
      method: 'POST',
      body: JSON.stringify({ prompt, sketchBase64 }),
    }),

  matchTheme: (vibe: string) =>
    apiFetch<{ biome: BiomeId; mood: MusicMood; reason: string; source: 'gemini' | 'fallback' }>(
      '/api/ai/theme',
      {
        method: 'POST',
        body: JSON.stringify({ vibe }),
      },
    ),

  listDecks: () => apiFetch<{ decks: StudyDeck[] }>('/api/decks'),

  saveDeck: (deck: {
    title: string;
    sourceNotes: string;
    ageLevel: AgeLevel;
    biome: BiomeId;
    mood: MusicMood;
    questions: QuizQuestion[];
  }) =>
    apiFetch<{ deck: StudyDeck }>('/api/decks', {
      method: 'POST',
      body: JSON.stringify(deck),
    }),

  getSharedDeck: (shareId: string) =>
    apiFetch<{ deck: StudyDeck }>(`/api/decks/share/${encodeURIComponent(shareId)}`),

  deleteDeck: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/decks/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import {
  BIOMES,
  type AgeLevel,
  type BiomeId,
  type HeroSpriteSpec,
  type MusicMood,
  type QuizQuestion,
} from '../shared/types.js';
import { buildProceduralHero } from '../shared/heroes.js';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

const QuizQuestionSchema = z.object({
  question: z.string().min(5),
  options: z.tuple([z.string().min(1), z.string().min(1), z.string().min(1), z.string().min(1)]),
  correctIndex: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  explanation: z.string().min(3),
  topicTag: z.string().min(1).default('Study'),
});

const QuizBatchSchema = z.object({
  questions: z.array(QuizQuestionSchema).min(1),
});

const AGE_GUIDELINES: Record<AgeLevel, string> = {
  '4-5': 'Kindergarten (ages 4-5): very short sentences, simple concrete words, 1-3 word answer choices, friendly tone.',
  '6-7': 'Early Elementary (ages 6-7): clear, encouraging language testing recall and basic understanding.',
  '8-9': 'Elementary (ages 8-9): grade-appropriate vocabulary, cause-and-effect, and main idea questions.',
  '10-11': 'Upper Elementary (ages 10-11): critical thinking, connecting details, and clear explanations.',
  '12+': 'Middle School+ (ages 12+): subject-specific vocabulary, synthesis, and application questions.',
};

const FALLBACK_BANK: Record<AgeLevel, Omit<QuizQuestion, 'id'>[]> = {
  '4-5': [
    {
      question: 'Which part of a plant drinks up water from the soil?',
      options: ['Roots', 'Petals', 'Clouds', 'Rocks'],
      correctIndex: 0,
      explanation: 'Roots grow underground and soak up water for the plant!',
      topicTag: 'Nature',
    },
    {
      question: 'What is 3 + 4?',
      options: ['5', '6', '7', '8'],
      correctIndex: 2,
      explanation: 'Count up 4 from 3: 4, 5, 6, 7!',
      topicTag: 'Math',
    },
    {
      question: 'Which animal hatches from an egg?',
      options: ['Puppy', 'Turtle', 'Kitten', 'Bear'],
      correctIndex: 1,
      explanation: 'Turtles are reptiles and hatch from eggs!',
      topicTag: 'Animals',
    },
    {
      question: 'What shape has 3 straight sides?',
      options: ['Circle', 'Square', 'Triangle', 'Star'],
      correctIndex: 2,
      explanation: 'A triangle always has 3 sides and 3 corners!',
      topicTag: 'Shapes',
    },
  ],
  '6-7': [
    {
      question: 'What do plants need from the sun to make their own food?',
      options: ['Sunlight', 'Snow', 'Sand', 'Wind'],
      correctIndex: 0,
      explanation: 'Plants use sunlight, water, and air to make food in their leaves.',
      topicTag: 'Science',
    },
    {
      question: 'If you have 12 apples and share 5 with a friend, how many are left?',
      options: ['6', '7', '8', '9'],
      correctIndex: 1,
      explanation: '12 minus 5 equals 7 apples left.',
      topicTag: 'Math',
    },
    {
      question: 'Which planet is known as the Red Planet?',
      options: ['Earth', 'Venus', 'Mars', 'Saturn'],
      correctIndex: 2,
      explanation: 'Mars looks red because its dusty ground is rich in iron.',
      topicTag: 'Space',
    },
    {
      question: 'Water turning from a liquid into ice is called what?',
      options: ['Melting', 'Freezing', 'Boiling', 'Floating'],
      correctIndex: 1,
      explanation: 'When liquid water gets very cold, it freezes into solid ice.',
      topicTag: 'Science',
    },
  ],
  '8-9': [
    {
      question: 'What is the process plants use to turn sunlight into energy?',
      options: ['Photosynthesis', 'Evaporation', 'Hibernation', 'Gravity'],
      correctIndex: 0,
      explanation: 'Photosynthesis uses sunlight, water, and carbon dioxide to make sugar and oxygen.',
      topicTag: 'Science',
    },
    {
      question: 'Which fraction is equal to one half (1/2)?',
      options: ['2/6', '3/6', '4/6', '5/6'],
      correctIndex: 1,
      explanation: '3 is half of 6, so 3/6 is equivalent to 1/2.',
      topicTag: 'Math',
    },
    {
      question: 'In the water cycle, what happens when water vapor cools into clouds?',
      options: ['Condensation', 'Erosion', 'Pollination', 'Friction'],
      correctIndex: 0,
      explanation: 'Condensation is when water vapor cools and forms tiny droplets in clouds.',
      topicTag: 'Earth Science',
    },
    {
      question: 'What is 8 × 7?',
      options: ['54', '56', '62', '64'],
      correctIndex: 1,
      explanation: '8 groups of 7 equals 56.',
      topicTag: 'Math',
    },
  ],
  '10-11': [
    {
      question: 'Which gas do humans breathe in that cells need to release energy?',
      options: ['Carbon Dioxide', 'Nitrogen', 'Oxygen', 'Helium'],
      correctIndex: 2,
      explanation: 'Our lungs absorb oxygen and carry it through the bloodstream to cells.',
      topicTag: 'Biology',
    },
    {
      question: 'What is the perimeter of a rectangle with length 9 and width 4?',
      options: ['13', '26', '36', '18'],
      correctIndex: 1,
      explanation: 'Perimeter = 9 + 4 + 9 + 4 = 26.',
      topicTag: 'Math',
    },
    {
      question: 'Which force pulls planets into orbit around the Sun?',
      options: ['Magnetism', 'Friction', 'Gravity', 'Electricity'],
      correctIndex: 2,
      explanation: 'The Sun’s gravity keeps all the planets orbiting around it.',
      topicTag: 'Physics',
    },
    {
      question: 'Which layer of Earth is the hottest and lies at the very center?',
      options: ['Crust', 'Mantle', 'Inner Core', 'Atmosphere'],
      correctIndex: 2,
      explanation: 'The solid iron-nickel inner core is at the center of the Earth.',
      topicTag: 'Geology',
    },
  ],
  '12+': [
    {
      question: 'Which organelle is responsible for producing ATP in eukaryotic cells?',
      options: ['Ribosome', 'Mitochondrion', 'Golgi apparatus', 'Vacuole'],
      correctIndex: 1,
      explanation: 'Mitochondria carry out cellular respiration to produce ATP energy.',
      topicTag: 'Biology',
    },
    {
      question: 'Solve for x: 3x + 7 = 22',
      options: ['3', '4', '5', '6'],
      correctIndex: 2,
      explanation: 'Subtract 7 to get 3x = 15, then divide by 3 to get x = 5.',
      topicTag: 'Algebra',
    },
    {
      question: 'What type of bond forms when atoms share pairs of electrons?',
      options: ['Ionic bond', 'Covalent bond', 'Metallic bond', 'Hydrogen bond'],
      correctIndex: 1,
      explanation: 'Covalent bonds involve sharing electron pairs between atoms.',
      topicTag: 'Chemistry',
    },
    {
      question: 'Which branch of government interprets laws in a constitutional system?',
      options: ['Executive', 'Legislative', 'Judicial', 'Municipal'],
      correctIndex: 2,
      explanation: 'The judicial branch (courts) interprets laws and resolves legal disputes.',
      topicTag: 'Civics',
    },
  ],
};

function stripJsonFences(raw: string): string {
  return raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/, '').trim();
}

export async function generateQuestionsWithGemini(
  notes: string,
  ageLevel: AgeLevel,
  count = 8,
): Promise<{ questions: QuizQuestion[]; source: 'gemini' | 'fallback' }> {
  const ai = getAiClient();
  const trimmedNotes = notes.trim().slice(0, 6000);

  if (ai && trimmedNotes.length >= 20) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `You are an enthusiastic elementary/student educational game designer.
Create ${count} unique multiple-choice quiz questions strictly from the study notes below.

Age level: ${AGE_GUIDELINES[ageLevel]}

Return ONLY valid JSON matching:
{
  "questions": [
    {
      "question": "Clear question text?",
      "options": ["Choice A", "Choice B", "Choice C", "Choice D"],
      "correctIndex": 0,
      "explanation": "One encouraging sentence explaining why the answer is right.",
      "topicTag": "Short 1-2 word topic"
    }
  ]
}

Rules:
- Vary correctIndex across 0, 1, 2, 3.
- Every question must be answerable from the study notes.
- Keep options concise so they fit cleanly on RPG battle buttons.

STUDY NOTES:
${trimmedNotes}`,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.7,
        },
      });

      const text = response.text ?? '';
      const parsed = QuizBatchSchema.parse(JSON.parse(stripJsonFences(text)));
      return {
        source: 'gemini',
        questions: parsed.questions.map((q) => ({
          id: crypto.randomUUID(),
          ...q,
        })),
      };
    } catch (err) {
      console.warn('[Gemini] Question generation failed, using fallback:', err);
    }
  }

  // Fallback: blend age-level bank with simple cloze questions extracted from user notes if provided
  const fallbackList: QuizQuestion[] = FALLBACK_BANK[ageLevel].map((q) => ({
    id: crypto.randomUUID(),
    ...q,
  }));

  if (trimmedNotes.length >= 40) {
    const sentences = trimmedNotes
      .split(/[.!?\n]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 25 && s.length <= 140);

    for (const sentence of sentences.slice(0, 4)) {
      const words = sentence.split(/\s+/).filter((w) => /^[a-zA-Z]{5,}$/.test(w));
      if (words.length === 0) continue;
      const target = words[words.length - 1];
      const blanked = sentence.replace(target, '_____');
      const distractors = ['Adventure', 'Sunlight', 'Energy', 'Pattern', 'Forest', 'Discovery']
        .filter((d) => d.toLowerCase() !== target.toLowerCase())
        .slice(0, 3);
      const options: [string, string, string, string] = [
        target,
        distractors[0],
        distractors[1],
        distractors[2],
      ];
      fallbackList.unshift({
        id: crypto.randomUUID(),
        question: `Fill in the blank from your notes: "${blanked}"`,
        options,
        correctIndex: 0,
        explanation: `Your notes state: "${sentence}."`,
        topicTag: 'Your Notes',
      });
    }
  }

  return { source: 'fallback', questions: fallbackList.slice(0, count) };
}

const HeroGridSchema = z.object({
  name: z.string().min(1).max(32),
  palette: z.record(z.string().regex(/^[0-9a-f]$/), z.string().regex(/^#[0-9a-fA-F]{6}$/)),
  front: z.array(z.string().length(16)).length(16),
  back: z.array(z.string().length(16)).length(16),
  side: z.array(z.string().length(16)).length(16),
});

export async function generateHeroWithGemini(
  prompt: string,
  sketchBase64?: string,
): Promise<{ hero: HeroSpriteSpec; source: 'gemini' | 'fallback' }> {
  const ai = getAiClient();
  const cleanPrompt = prompt.trim() || 'Cute pixel adventurer';

  if (ai) {
    try {
      const instruction = `You are a retro 16x16 pixel-art character designer for a kid-friendly RPG.
Design a cute, readable, cohesive 16x16 pixel character matching: "${cleanPrompt}".

Return ONLY valid JSON:
{
  "name": "Short fun hero name (max 24 chars)",
  "palette": {
    "1": "#1e293b",
    "2": "#f8c9a0",
    "3": "#38bdf8",
    "4": "#0284c7",
    "5": "#facc15",
    "6": "#7c2d12",
    "7": "#ffffff"
  },
  "front": ["16 strings of length 16 using '.' for transparent and keys from palette"],
  "back": ["16 strings of length 16"],
  "side": ["16 strings of length 16 facing right"]
}

Rules:
- Every array must have EXACTLY 16 strings, and EVERY string must be EXACTLY 16 characters long.
- Use '.' for transparent background and keys '1'-'7' (matching your palette hex colors) for pixels.
- Make the character centered, cute, recognizable, with clear eyes on front and side views.`;

      const contents: Array<string | { inlineData: { data: string; mimeType: string } }> = [
        instruction,
      ];

      if (sketchBase64) {
        const cleaned = sketchBase64.replace(/^data:image\/\w+;base64,/, '');
        contents.push({
          inlineData: {
            data: cleaned,
            mimeType: 'image/png',
          },
        });
      }

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.6,
        },
      });

      const parsed = HeroGridSchema.parse(JSON.parse(stripJsonFences(response.text ?? '')));
      return {
        source: 'gemini',
        hero: {
          id: `ai-${crypto.randomBytes(4).toString('hex')}`,
          name: parsed.name,
          prompt: cleanPrompt,
          palette: parsed.palette,
          front: parsed.front,
          back: parsed.back,
          side: parsed.side,
        },
      };
    } catch (err) {
      console.warn('[Gemini] Hero generation failed, using procedural fallback:', err);
    }
  }

  return {
    source: 'fallback',
    hero: buildProceduralHero(cleanPrompt),
  };
}

const ThemeSchema = z.object({
  biome: z.enum(['meadow', 'blossom', 'glacier', 'volcano', 'nebula']),
  mood: z.enum(['adventurous', 'playful', 'mysterious', 'cozy']),
  reason: z.string().min(3),
});

export async function matchThemeWithGemini(
  vibe: string,
): Promise<{ biome: BiomeId; mood: MusicMood; reason: string; source: 'gemini' | 'fallback' }> {
  const ai = getAiClient();
  const clean = vibe.trim();

  if (ai && clean.length >= 2) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Match the user's vibe "${clean}" to one RPG biome and one chiptune music mood.
Biomes: meadow (sunny green hills), blossom (cherry blossoms, cozy garden), glacier (snowy ice mountains), volcano (lava fire caldera), nebula (space stars galaxy).
Moods: adventurous, playful, mysterious, cozy.

Return ONLY valid JSON:
{"biome": "meadow", "mood": "adventurous", "reason": "One short fun sentence explaining the match."}`,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.4,
        },
      });

      const parsed = ThemeSchema.parse(JSON.parse(stripJsonFences(response.text ?? '')));
      return { ...parsed, source: 'gemini' };
    } catch (err) {
      console.warn('[Gemini] Theme matching failed, using local fallback:', err);
    }
  }

  const lower = clean.toLowerCase();
  let biome: BiomeId = 'meadow';
  if (/(space|star|galaxy|cosmic|planet|moon|nebula|purple)/.test(lower)) biome = 'nebula';
  else if (/(fire|lava|volcano|dragon|hot|desert|ember)/.test(lower)) biome = 'volcano';
  else if (/(snow|ice|winter|cold|frost|arctic|mountain)/.test(lower)) biome = 'glacier';
  else if (/(flower|cherry|blossom|pink|spring|garden|cute|calm)/.test(lower)) biome = 'blossom';

  let mood: MusicMood = BIOMES[biome].defaultMood;
  if (/(cozy|calm|peaceful|chill|relax)/.test(lower)) mood = 'cozy';
  else if (/(funny|silly|playful|happy|party)/.test(lower)) mood = 'playful';
  else if (/(spooky|mystery|secret|magic|night)/.test(lower)) mood = 'mysterious';
  else if (/(epic|fast|hero|battle|exciting)/.test(lower)) mood = 'adventurous';

  return {
    biome,
    mood,
    reason: `Matched "${clean || 'your adventure'}" to ${BIOMES[biome].name} with a ${mood} chiptune soundtrack.`,
    source: 'fallback',
  };
}

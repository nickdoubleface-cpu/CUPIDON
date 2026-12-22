export type AvatarMemorySource = 'user' | 'avatar' | 'self_autonomy';
export type AvatarMood = 'neutral' | 'warm' | 'concerned' | 'attentive';

export interface AvatarMemoryEntry {
  id: string;
  source: AvatarMemorySource;
  text: string;
  salience: number;
  strength: number;
  recalls: number;
  createdAt: number;
}

interface WorkingMemoryEntry {
  source: AvatarMemorySource;
  text: string;
  at: number;
}

interface SemanticMemoryEntry {
  count: number;
  weight: number;
}

export interface AvatarMemoryState {
  workingMemory: WorkingMemoryEntry[];
  episodicMemory: AvatarMemoryEntry[];
  semanticMemory: Record<string, SemanticMemoryEntry>;
  mood: AvatarMood;
  lastTickAt: number;
}

export interface AvatarExpressionCue {
  smile: number;
  jaw: number;
  blink: number;
  headYaw: number;
}

export interface AvatarResponse {
  reply: string;
  expressions: AvatarExpressionCue;
}

export interface AutonomyTick {
  acted: boolean;
  reason?: 'below_2_percent_threshold';
  action?: { type: 'subtle_glance_and_sigh' | 'micro_head_tilt'; note: string };
  expressions?: AvatarExpressionCue;
}

const STORAGE_PREFIX = 'cupidon_human_ai_v1';
const MAX_TEXT_LENGTH = 500;
const MAX_EPISODES = 100;
const MAX_SEMANTIC_TERMS = 120;
const MAX_WORKING_ENTRIES = 5;
const AUTONOMY_RATE = 0.02;
const RESPONSE_COMPLEXITY = 0.3;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isMemorySource(value: unknown): value is AvatarMemorySource {
  return value === 'user' || value === 'avatar' || value === 'self_autonomy';
}

function isStoredTextEntry(
  value: unknown,
): value is Record<string, unknown> & { source: AvatarMemorySource; text: string } {
  return (
    isRecord(value) &&
    isMemorySource(value.source) &&
    typeof value.text === 'string'
  );
}

function isStoredEpisode(
  value: unknown,
): value is Record<string, unknown> & {
  id: string;
  source: AvatarMemorySource;
  text: string;
} {
  return isStoredTextEntry(value) && typeof value.id === 'string';
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function getBrowserStorage(): { storage: Storage | null; error: string } {
  try {
    return { storage: window.localStorage, error: '' };
  } catch {
    return { storage: null, error: 'Navigatè a pa pèmèt memwa lokal pou sesyon sa a.' };
  }
}

function createEmptyState(): AvatarMemoryState {
  return {
    workingMemory: [],
    episodicMemory: [],
    semanticMemory: {},
    mood: 'neutral',
    lastTickAt: Date.now(),
  };
}

function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function getTokens(text: string, minLength: number): string[] {
  return normalizeText(text).match(new RegExp(`[a-z0-9]{${minLength},}`, 'g')) ?? [];
}

export class HumanAvatarAI {
  readonly avatarId: string;
  readonly avatarName: string;
  readonly autonomy = AUTONOMY_RATE;
  readonly responseComplexity = RESPONSE_COMPLEXITY;
  readonly state: AvatarMemoryState;
  storageError: string;

  private readonly storage: Storage | null;
  private readonly storageKey: string;

  constructor(avatarId: string, avatarName: string, userId: string, storage?: Storage | null) {
    this.avatarId = avatarId;
    this.avatarName = avatarName;
    this.storageKey = `${STORAGE_PREFIX}:${encodeURIComponent(userId)}:${encodeURIComponent(avatarId)}`;

    if (storage === undefined) {
      const result = getBrowserStorage();
      this.storage = result.storage;
      this.storageError = result.error;
    } else {
      this.storage = storage;
      this.storageError = storage ? '' : 'Memwa lokal la pa disponib.';
    }

    this.state = this.loadState();
  }

  private loadState(): AvatarMemoryState {
    if (!this.storage) return createEmptyState();

    try {
      const raw = this.storage.getItem(this.storageKey);
      if (!raw) return createEmptyState();
      const parsed: unknown = JSON.parse(raw);
      if (!isRecord(parsed)) throw new Error('Fòma memwa a pa valab.');

      const workingMemory = Array.isArray(parsed.workingMemory)
        ? parsed.workingMemory
            .filter(isStoredTextEntry)
            .slice(-MAX_WORKING_ENTRIES)
            .map((entry) => ({
              source: entry.source,
              text: entry.text.slice(0, MAX_TEXT_LENGTH),
              at: typeof entry.at === 'number' && Number.isFinite(entry.at) ? entry.at : Date.now(),
            }))
        : [];
      const episodicMemory = Array.isArray(parsed.episodicMemory)
        ? parsed.episodicMemory
            .filter(isStoredEpisode)
            .slice(-MAX_EPISODES)
            .map((entry) => ({
              id: entry.id,
              source: entry.source,
              text: entry.text.slice(0, MAX_TEXT_LENGTH),
              salience: clamp(typeof entry.salience === 'number' ? entry.salience : 0.5, 0, 1),
              strength: clamp(typeof entry.strength === 'number' ? entry.strength : 0.5, 0, 1),
              recalls:
                typeof entry.recalls === 'number' && Number.isFinite(entry.recalls)
                  ? Math.max(0, Math.floor(entry.recalls))
                  : 0,
              createdAt:
                typeof entry.createdAt === 'number' && Number.isFinite(entry.createdAt)
                  ? entry.createdAt
                  : Date.now(),
            }))
        : [];

      const semanticMemory: AvatarMemoryState['semanticMemory'] = {};
      if (isRecord(parsed.semanticMemory)) {
        Object.entries(parsed.semanticMemory).forEach(([key, value]) => {
          if (!isRecord(value)) return;
          const count = typeof value.count === 'number' ? value.count : 0;
          const weight = typeof value.weight === 'number' ? value.weight : 0;
          if (count > 0 && Number.isFinite(count) && Number.isFinite(weight)) {
            semanticMemory[key.slice(0, 50)] = {
              count: Math.floor(count),
              weight: clamp(weight, 0, 1),
            };
          }
        });
      }

      const mood: AvatarMood =
        parsed.mood === 'warm' || parsed.mood === 'concerned' || parsed.mood === 'attentive'
          ? parsed.mood
          : 'neutral';

      return {
        workingMemory,
        episodicMemory,
        semanticMemory: this.limitSemanticMemory(semanticMemory),
        mood,
        lastTickAt:
          typeof parsed.lastTickAt === 'number' && Number.isFinite(parsed.lastTickAt)
            ? parsed.lastTickAt
            : Date.now(),
      };
    } catch (error) {
      this.storageError =
        error instanceof Error ? `Memwa lokal la pa t kapab li: ${error.message}` : 'Memwa lokal la pa t kapab li.';
      return createEmptyState();
    }
  }

  private limitSemanticMemory(
    memory: AvatarMemoryState['semanticMemory'],
  ): AvatarMemoryState['semanticMemory'] {
    return Object.fromEntries(
      Object.entries(memory)
        .sort((a, b) => b[1].weight - a[1].weight || b[1].count - a[1].count)
        .slice(0, MAX_SEMANTIC_TERMS),
    );
  }

  private saveState(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(this.storageKey, JSON.stringify(this.state));
      this.storageError = '';
    } catch (error) {
      this.storageError =
        error instanceof Error ? `Memwa a pa t kapab sove: ${error.message}` : 'Memwa a pa t kapab sove.';
    }
  }

  private applyMemoryDecay(now = Date.now()): void {
    const elapsedHours = Math.max(0, (now - this.state.lastTickAt) / 3_600_000);
    if (elapsedHours <= 0) return;

    const decayFactor = Math.exp(-0.04 * elapsedHours);
    this.state.episodicMemory = this.state.episodicMemory
      .map((item) => ({ ...item, strength: item.strength * decayFactor }))
      .filter((item) => item.strength > 0.08);
    this.state.lastTickAt = now;
  }

  private perceive(text: string, source: AvatarMemorySource, salience = 0.5): void {
    this.applyMemoryDecay();
    const clean = text.trim().slice(0, MAX_TEXT_LENGTH);
    if (!clean) return;

    const now = Date.now();
    this.state.workingMemory.push({ source, text: clean, at: now });
    this.state.workingMemory = this.state.workingMemory.slice(-MAX_WORKING_ENTRIES);

    this.state.episodicMemory.push({
      id: `ep_${now}_${Math.random().toString(36).slice(2, 8)}`,
      source,
      text: clean,
      salience: clamp(salience, 0.1, 1),
      strength: clamp(0.45 + salience * 0.55, 0, 1),
      recalls: 0,
      createdAt: now,
    });
    this.state.episodicMemory = this.state.episodicMemory.slice(-MAX_EPISODES);

    const semanticMemory = this.state.semanticMemory;
    getTokens(clean, 4)
      .slice(0, 6)
      .forEach((token) => {
        const previous = semanticMemory[token] ?? { count: 0, weight: 0.2 };
        semanticMemory[token] = {
          count: previous.count + 1,
          weight: Math.min(1, previous.weight + 0.12 * this.responseComplexity),
        };
      });
    this.state.semanticMemory = this.limitSemanticMemory(semanticMemory);

    if (source !== 'avatar') {
      if (/mèsi|kontan|bèl|renmen|super/i.test(clean)) this.state.mood = 'warm';
      else if (/pwoblèm|erè|trist|fache/i.test(clean)) this.state.mood = 'concerned';
      else this.state.mood = 'attentive';
    }
    this.saveState();
  }

  private recall(query = '', limit = 3): AvatarMemoryEntry[] {
    this.applyMemoryDecay();
    const queryTokens = new Set(getTokens(query, 3));
    const ranked = this.state.episodicMemory
      .map((episode) => {
        const episodeTokens = new Set(getTokens(episode.text, 3));
        const overlap = [...queryTokens].filter((token) => episodeTokens.has(token)).length;
        const score =
          episode.strength * 0.7 +
          overlap * 0.25 +
          Math.min(0.3, episode.recalls * 0.05);
        return { episode, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(({ episode }) => episode);

    ranked.forEach((episode) => {
      episode.recalls += 1;
      episode.strength = Math.min(1, episode.strength + 0.05);
    });
    this.saveState();
    return ranked;
  }

  respond(userMessage: string): AvatarResponse {
    const clean = userMessage.trim().slice(0, MAX_TEXT_LENGTH);
    if (!clean) {
      return {
        reply: 'Ekri yon mesaj anvan pou m ka reponn.',
        expressions: { smile: 0.1, jaw: 0, blink: 0.1, headYaw: 0 },
      };
    }

    const salience = /!|\?|mwen|toujou|janm|pwojè|cupidon/i.test(clean) ? 0.75 : 0.45;
    const memories = this.recall(clean, 2);
    this.perceive(clean, 'user', salience);
    const keyTerms = Object.entries(this.state.semanticMemory)
      .sort((a, b) => b[1].weight - a[1].weight)
      .slice(0, 3)
      .map(([term]) => term);
    const memoryHint = memories.length
      ? `Mwen sonje sa: “${memories[0].text.slice(0, 55)}”.`
      : 'M ap kòmanse bati memwa lokal mwen.';
    const lead = this.state.mood === 'concerned' ? 'N ap gade sa etap pa etap.' : 'Ann avanse.';
    const termsHint = keyTerms.length ? ` Tèm ki repete: ${keyTerms.join(', ')}.` : '';
    const reply = `${this.avatarName}: ${lead} ${memoryHint}${termsHint}`;

    this.perceive(reply, 'avatar', 0.3);
    return {
      reply,
      expressions: {
        smile: this.state.mood === 'warm' ? 0.65 : 0.15,
        jaw: Math.min(0.7, 0.25 + this.responseComplexity),
        blink: 0.1,
        headYaw: 0,
      },
    };
  }

  autonomyTick(random = Math.random()): AutonomyTick {
    this.applyMemoryDecay();
    if (random >= this.autonomy) {
      this.saveState();
      return { acted: false, reason: 'below_2_percent_threshold' };
    }

    const recalled = this.recall('', 1)[0];
    const action = recalled
      ? {
          type: 'subtle_glance_and_sigh' as const,
          note: `Ti jès dous, selon yon souvni: “${recalled.text.slice(0, 42)}”.`,
        }
      : {
          type: 'micro_head_tilt' as const,
          note: 'Avatar la fè yon ti mouvman tèt.',
        };
    this.perceive(`[Otonomi lokal] ${action.note}`, 'self_autonomy', 0.22);
    return {
      acted: true,
      action,
      expressions: {
        blink: 0.85,
        smile: 0.2,
        jaw: 0,
        headYaw: (Math.random() - 0.5) * 0.25,
      },
    };
  }

  clearMemory(): void {
    this.state.workingMemory = [];
    this.state.episodicMemory = [];
    this.state.semanticMemory = {};
    this.state.mood = 'neutral';
    this.state.lastTickAt = Date.now();
    if (!this.storage) return;
    try {
      this.storage.removeItem(this.storageKey);
      this.storageError = '';
    } catch (error) {
      this.storageError =
        error instanceof Error ? `Memwa a pa t kapab efase: ${error.message}` : 'Memwa a pa t kapab efase.';
    }
  }
}

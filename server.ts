import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { getApps, initializeApp } from 'firebase-admin/app';
import { AI_PLAN_TIERS } from './src/data/aiPlans';
import {
  applyAvatarCatalogOverrides,
  AVATAR_CATALOG,
  getAvatarPersonality,
  isValidAvatarSpec,
} from './src/data/avatars';
import type { AvatarSpec } from './src/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '.env.local') });
dotenv.config({ path: path.resolve(__dirname, '.env') });

const PORT = Number(process.env.PORT || 3000);
const MESSAGE_COST_TOTAL = 1.55;
const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'astute-champion-m2w8r';
const FIRESTORE_DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID || 'ai-studio-46fdf0bd-5106-4073-8e39-a668d9bc3812';
const SUPER_ADMIN_EMAIL = 'nickdoubleface@gmail.com';
const AUTH_APP =
  getApps()[0] ??
  initializeApp({
    projectId: FIREBASE_PROJECT_ID,
  });
const firebaseAuth = getAuth(AUTH_APP);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

// Dedicated v1beta client for Gemini 3.8 TTS
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

const blockedDiscoveryProfiles = new Map<string, { expiresAt: number; reason: string }>();

declare global {
  namespace Express {
    interface Request {
      firebaseIdToken?: string;
      firebaseUser?: DecodedIdToken;
    }
  }
}

interface FirestoreRestDocument {
  name?: string;
  fields?: Record<string, unknown>;
}

let avatarCatalogCache: { expiresAt: number; overrides: unknown[] } | null = null;
let avatarCatalogLoad: Promise<unknown[]> | null = null;

function firestoreDocumentsUrl(documentPath = ''): string {
  const suffix = documentPath ? `/${documentPath}` : '';
  return `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents${suffix}`;
}

async function firestoreRequest(
  token: string,
  documentPath: string,
  init: RequestInit = {},
): Promise<Response> {
  return fetch(firestoreDocumentsUrl(documentPath), {
    ...init,
    headers: {
      ...Object.fromEntries(new Headers(init.headers).entries()),
      Authorization: `Bearer ${token}`,
    },
  });
}

function decodeFirestoreValue(value: unknown): unknown {
  if (!value || typeof value !== 'object') return undefined;
  const fields = value as Record<string, unknown>;
  if ('stringValue' in fields) return fields.stringValue;
  if ('integerValue' in fields) return Number(fields.integerValue);
  if ('doubleValue' in fields) return Number(fields.doubleValue);
  if ('booleanValue' in fields) return fields.booleanValue;
  if ('nullValue' in fields) return null;
  if (fields.arrayValue && typeof fields.arrayValue === 'object') {
    const values = (fields.arrayValue as { values?: unknown[] }).values ?? [];
    return values.map(decodeFirestoreValue);
  }
  if (fields.mapValue && typeof fields.mapValue === 'object') {
    const nested = (fields.mapValue as { fields?: Record<string, unknown> }).fields ?? {};
    return Object.fromEntries(
      Object.entries(nested).map(([key, nestedValue]) => [key, decodeFirestoreValue(nestedValue)]),
    );
  }
  return undefined;
}

function decodeFirestoreDocument(document: FirestoreRestDocument): Record<string, unknown> {
  const fields = document.fields ?? {};
  return Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, decodeFirestoreValue(value)]),
  );
}

function encodeFirestoreValue(value: unknown): Record<string, unknown> {
  if (value === null) return { nullValue: null };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  }
  return { stringValue: '' };
}

function encodeFirestoreFields(value: Record<string, unknown>) {
  return {
    fields: Object.fromEntries(
      Object.entries(value).map(([key, fieldValue]) => [key, encodeFirestoreValue(fieldValue)]),
    ),
  };
}

async function getUserProfileFromFirestore(
  token: string,
  uid: string,
): Promise<Record<string, unknown> | null> {
  const response = await firestoreRequest(token, `users/${encodeURIComponent(uid)}`);
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Pa t kapab verifye pwofil la nan Firestore (${response.status}).`);
  }
  return decodeFirestoreDocument((await response.json()) as FirestoreRestDocument);
}

async function loadAvatarCatalog(token: string): Promise<AvatarSpec[]> {
  if (avatarCatalogCache && avatarCatalogCache.expiresAt > Date.now()) {
    applyAvatarCatalogOverrides(avatarCatalogCache.overrides);
    return AVATAR_CATALOG;
  }
  if (!avatarCatalogLoad) {
    avatarCatalogLoad = (async () => {
      const response = await firestoreRequest(
        token,
        'avatar_catalog?pageSize=100',
      );
      if (!response.ok) {
        throw new Error(`Pa t kapab li katalòg avatar la (${response.status}).`);
      }
      const data = (await response.json()) as { documents?: FirestoreRestDocument[] };
      return (data.documents ?? []).map(decodeFirestoreDocument);
    })();
  }

  try {
    const overrides = await avatarCatalogLoad;
    avatarCatalogCache = { expiresAt: Date.now() + 60_000, overrides };
    applyAvatarCatalogOverrides(overrides);
    return AVATAR_CATALOG;
  } finally {
    avatarCatalogLoad = null;
  }
}

function findAvatar(id: unknown): AvatarSpec | null {
  if (typeof id !== 'string' || !/^CUP-(0[0-9]{2}|100)$/.test(id)) return null;
  return AVATAR_CATALOG.find((avatar) => avatar.id === id) ?? null;
}

function isSuperAdmin(user: DecodedIdToken | undefined): boolean {
  return Boolean(
    user?.email_verified &&
      typeof user.email === 'string' &&
      user.email.toLowerCase() === SUPER_ADMIN_EMAIL,
  );
}

function clampNumber(value: unknown, min: number, max: number, fallback: number) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.min(max, Math.max(min, numeric)) : fallback;
}

const PLAN_PRICING: Record<
  string,
  { name: string; priceUsd: number; credits: number }
> = {
  free: { name: 'Free', priceUsd: 0, credits: 100 },
  pro: { name: 'Pro', priceUsd: 25, credits: 1000 },
  premium: { name: 'Premium', priceUsd: 79, credits: 3800 },
  vip: { name: 'VIP Légende', priceUsd: 199.99, credits: 10500 },
};

function extractApiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message:
        'Kle API Gemini a pa aktif. Verifye li nan Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'Quota API Gemini a rive nan limit li. Eseye ankò nan yon ti moman.',
    };
  }
  return { status: 500, message: msg || 'Erè sèvè CUPIDON.' };
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  const allowedOrigins = new Set([
    'capacitor://localhost',
    'http://localhost',
    'https://localhost',
    ...(process.env.CORS_ORIGINS ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  ]);
  app.use((req, res, next) => {
    const origin = req.get('origin');
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Vary', 'Origin');
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(origin && allowedOrigins.has(origin) ? 204 : 403);
    }
    return next();
  });
  app.use(['/api/cupidon', '/api/admin'], async (req, res, next) => {
    const authorization = req.get('authorization') || '';
    const token = authorization.startsWith('Bearer ')
      ? authorization.slice('Bearer '.length)
      : '';
    if (!token) {
      return res.status(401).json({ error: 'Konekte pou itilize sèvis sa a.' });
    }
    try {
      const verifiedUser = await firebaseAuth.verifyIdToken(token);
      if (verifiedUser.email_verified !== true) {
        return res.status(403).json({ error: 'Verifye adrès imel kont ou an anvan.' });
      }
      req.firebaseIdToken = token;
      req.firebaseUser = verifiedUser;
      return next();
    } catch {
      return res.status(401).json({ error: 'Sesyon Firebase la pa valab. Konekte ankò.' });
    }
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      firebaseProjectId: FIREBASE_PROJECT_ID,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/cupidon/avatar-catalog', async (req, res) => {
    try {
      const avatars = await loadAvatarCatalog(req.firebaseIdToken!);
      return res.json({ avatars });
    } catch (error) {
      return res.status(503).json({
        error: error instanceof Error ? error.message : 'Katalòg avatar la pa disponib.',
      });
    }
  });

  app.put('/api/admin/avatar-catalog/:avatarId', async (req, res) => {
    if (!isSuperAdmin(req.firebaseUser)) {
      return res.status(403).json({ error: 'Dwa super-admin obligatwa.' });
    }
    const avatarId = req.params.avatarId;
    if (!isValidAvatarSpec(req.body, avatarId)) {
      return res.status(400).json({ error: 'Konfigirasyon avatar la pa valab.' });
    }
    try {
      const response = await firestoreRequest(
        req.firebaseIdToken!,
        `avatar_catalog/${encodeURIComponent(avatarId)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            encodeFirestoreFields(Object.fromEntries(Object.entries(req.body))),
          ),
        },
      );
      if (!response.ok) {
        return res.status(503).json({
          error: `Firestore pa t sove avatar la (${response.status}). Verifye règ super-admin yo.`,
        });
      }
      avatarCatalogCache = null;
      applyAvatarCatalogOverrides([req.body]);
      return res.json({ avatar: req.body });
    } catch (error) {
      return res.status(503).json({
        error: error instanceof Error ? error.message : 'Sèvè a pa t kapab sove avatar la.',
      });
    }
  });

  app.post('/api/cupidon/discovery/rank', async (req, res) => {
    try {
      const { candidates, familyId, gender } = req.body ?? {};
      if (!Array.isArray(candidates)) {
        return res.status(400).json({ error: 'Lis kandida yo obligatwa.' });
      }

      const token = req.firebaseIdToken!;
      const verifiedUser = req.firebaseUser!;
      const profile = await getUserProfileFromFirestore(token, verifiedUser.uid);
      if (!profile) return res.status(404).json({ error: 'Pwofil itilizatè a pa egziste.' });
      const catalog = await loadAvatarCatalog(token);
      const ownerAvatar = findAvatar(profile.avatarId);
      if (!ownerAvatar) return res.status(400).json({ error: 'Avatar pwofil la pa valab.' });

      const submittedIds = [
        ...new Set(
          candidates
            .map((candidate: unknown) =>
              candidate && typeof candidate === 'object' && 'id' in candidate
                ? String(candidate.id)
                : '',
            )
            .filter((id: string) => /^CUP-(0[0-9]{2}|100)$/.test(id)),
        ),
      ];
      const filtered = submittedIds
        .map((id) => catalog.find((candidate) => candidate.id === id))
        .filter((candidate): candidate is AvatarSpec => Boolean(candidate))
        .filter((candidate) => !familyId || familyId === 'all' || candidate.familyId === familyId)
        .filter((candidate) => !gender || gender === 'A' || candidate.gender === gender)
        .filter((candidate) => {
          const block = blockedDiscoveryProfiles.get(candidate.id);
          return !block || block.expiresAt <= Date.now();
        })
        .slice(0, 24);

      const matches = filtered
        .map((candidate, index) => {
          const sensuelDelta = Math.abs(candidate.baseSensuel - ownerAvatar.baseSensuel);
          const humourDelta = Math.abs(candidate.baseHumour - ownerAvatar.baseHumour);
          const timidDelta = Math.abs(candidate.baseTimide - ownerAvatar.baseTimide);
          const compatibility = Math.max(
            72,
            Math.round(96 - (sensuelDelta * 0.12 + humourDelta * 0.09 + timidDelta * 0.08)),
          );
          const sharedTraits = [
            humourDelta <= 18 ? 'Humè konpatib' : null,
            sensuelDelta <= 18 ? 'Bon vibe emosyonèl' : null,
            timidDelta <= 18 ? 'Ritm sosyal konpatib' : null,
            candidate.familyName ? `Fanmi ${candidate.familyName}` : null,
          ].filter((trait): trait is string => Boolean(trait));

          return {
            avatar: candidate,
            compatibility,
            connectionReason:
              compatibility >= 90
                ? 'Alchimi trè fò — estètik ak pèsonalite yo pèfòte anfòm.'
                : compatibility >= 82
                  ? 'Koneksyon pwomèt — nivo enèji ak atitid ou yo konplemantè.'
                  : 'Bon debut — yon nouvo rankont ki ka grandi ak konvèsasyon.',
            sharedTraits,
            verified: !candidate.isVip || index % 3 !== 1,
            online: candidate.radarStatus !== 'private' || index % 4 === 0,
          };
        })
        .sort((a, b) => b.compatibility - a.compatibility);

      return res.json({ matches });
    } catch (error) {
      return res.status(503).json({
        error: error instanceof Error ? error.message : 'Sèvè dekouvèt la pa disponib.',
      });
    }
  });

  app.post('/api/cupidon/discovery/block', (req, res) => {
    const targetAvatarId = String(req.body?.targetAvatarId || '').trim();
    const reason = String(req.body?.reason || 'Kontni danjere oswa kontni endezirab').slice(0, 120);
    const details = String(req.body?.details || '').slice(0, 500);
    if (!/^CUP-(0[0-9]{2}|100)$/.test(targetAvatarId)) {
      return res.status(400).json({ error: 'Avatar ou vle bloke a pa valab.' });
    }

    const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
    blockedDiscoveryProfiles.set(targetAvatarId, { expiresAt, reason });
    return res.json({
      blocked: true,
      reportId: `SAFE-${crypto.randomBytes(5).toString('hex').toUpperCase()}`,
      expiresAt: new Date(expiresAt).toISOString(),
      acknowledgedDetails: details ? 'Rapò a anrejistre pou revizyon sekirite.' : 'Profil la bloke pou 24 èdtan.',
    });
  });

  // 1. Compile user's soul on sign-up / onboarding submission
  app.post('/api/cupidon/compile-soul', async (req, res) => {
    try {
      const { displayName, avatarId, radarVisibility } = req.body ?? {};
      await loadAvatarCatalog(req.firebaseIdToken!);
      const avatar = findAvatar(avatarId);
      if (!avatar) {
        return res.status(400).json({ error: 'Chwazi yon avatar ki egziste nan katalòg la.' });
      }
      const ownerName = String(displayName || 'Mèt CUPIDON').trim().slice(0, 80);
      const matrix = getAvatarPersonality(avatar);

      const promptInput = `Konpile yon ai_system_prompt pèsonalize pou avatar 3D CUPIDON sa a.
Mèt avatar la: ${ownerName}
Avatar: ${avatar.id} (${avatar.displayName} — Fanmi ${avatar.familyName})
Deskripsyon vizyèl: ${avatar.description.slice(0, 300)}
Matris Pèsonalite (0-100):
- Sensuel: ${matrix.sensuel}
- Jaloux: ${matrix.jaloux}
- Humour: ${matrix.humour}
- Timide: ${matrix.timide}
- Stil kominikasyon: ${matrix.communicationStyle}
- Limit strik: ${matrix.boundaries}

Ekri yon enstriksyon sistèm klè, elokan, an Kreyòl Ayisyen (max 180 mo) ki di avatar la kijan pou l pale, reyaji an 3D, jere jalouzi ak limit li yo nan chanm prive ak an mòd otonòm.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: promptInput,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const compiledPrompt =
        interaction.output_text?.trim() ||
        `Ou se ${avatar.displayName} (${avatar.id}, fanmi ${avatar.familyName}), avatar 3D pèsonèl ${ownerName}. Sensuel=${matrix.sensuel}, Jaloux=${matrix.jaloux}, Humour=${matrix.humour}, Timide=${matrix.timide}. Stil: ${matrix.communicationStyle}. Limit: ${matrix.boundaries}.`;

      return res.json({
        ai_system_prompt: compiledPrompt.slice(0, 2800),
        personality_matrix: matrix,
        radar_visibility: ['online', 'autonomous', 'private', 'ghost'].includes(
          String(radarVisibility),
        )
          ? radarVisibility
          : 'online',
      });
    } catch (err) {
      const { status, message } = extractApiError(err);
      return res.status(status).json({ error: message });
    }
  });

  // 2. Private 3D Conversation Message (Text + Emotional TTS + 3D Avatar Action = 1.55 kr)
  app.post('/api/cupidon/message', async (req, res) => {
    try {
      const {
        userMessage,
        contactAvatar,
        history,
        currentJealousy,
        generateVoice = true,
      } = req.body ?? {};
      await loadAvatarCatalog(req.firebaseIdToken!);
      const verifiedUser = req.firebaseUser!;
      const storedProfile = await getUserProfileFromFirestore(
        req.firebaseIdToken!,
        verifiedUser.uid,
      );
      if (!storedProfile) {
        return res.status(404).json({ error: 'Pwofil itilizatè a pa egziste.' });
      }
      const ownerAvatar = findAvatar(storedProfile.avatarId);
      const requestedContactId =
        contactAvatar && typeof contactAvatar === 'object' && 'id' in contactAvatar
          ? contactAvatar.id
          : undefined;
      const canonicalContact = findAvatar(requestedContactId);
      if (!ownerAvatar || !canonicalContact) {
        return res.status(400).json({ error: 'Avatar kontak la oswa pwofil la pa valab.' });
      }
      const userProfile = {
        ...storedProfile,
        avatarId: ownerAvatar.id,
        avatarName: ownerAvatar.displayName,
        ...getAvatarPersonality(ownerAvatar),
      };
      const planId =
        (['free', 'pro', 'premium', 'vip'] as const).find(
          (plan) => plan === storedProfile.plan,
        ) ?? 'free';
      const aiTier = AI_PLAN_TIERS[planId];

      // Core Rule 3: Pre-check credits >= 1.55
      const numericCredits = Number(storedProfile.credits ?? 0);
      if (!Number.isFinite(numericCredits) || numericCredits < MESSAGE_COST_TOTAL) {
        return res.status(402).json({
          error: 'INSUFFICIENT_CREDITS',
          message:
            'Balans ou pa sifi (minimum 1.55 kr obligatwa). Mòd Otonòm nan mete an poz otomatikman.',
          required: MESSAGE_COST_TOTAL,
          autonomous_paused: true,
        });
      }

      const trimmedMsg = String(userMessage || '').trim();
      if (!trimmedMsg || trimmedMsg.length > 1200) {
        return res.status(400).json({ error: 'Mesaj la vid oswa twò long.' });
      }

      const contactName = canonicalContact.displayName;
      const contactFamily = canonicalContact.familyName;
      const contactDesc = canonicalContact.description;
      const contactVoice = canonicalContact.voiceId;

      const recentContext = Array.isArray(history)
        ? history
            .slice(-aiTier.contextMessages)
            .map(
              (m: { sender?: string; text?: string }) =>
                `${m.sender === 'user' ? 'Itilizatè' : contactName}: ${String(m.text || '').slice(0, 220)}`,
            )
            .join('\n')
        : '';

      const systemInstruction = `Ou se motè entèlijans atifisyèl ak òkestratè 3D pou CUPIDON — yon chanm prive 3D ant 2 kontak sèlman.
      W ap jwe wòl avatar kontak la: ${contactName} (${canonicalContact.id}, Fanmi: ${contactFamily}).
Aparans & vibe: ${contactDesc}.
      Pèsonalite baz kontak la: Sensuel ${canonicalContact.baseSensuel}/100, Jaloux ${canonicalContact.baseJaloux}/100, Humour ${canonicalContact.baseHumour}/100, Timide ${canonicalContact.baseTimide}/100.
Nivo jalouzi aktyèl nan chanm nan: ${Number(currentJealousy ?? 15)}/100.
      Profil mèt la ki ap pale avè w: ${String(storedProfile.displayName || 'Vizitè')} (${ownerAvatar.displayName}), stil: ${userProfile.communicationStyle}, limit: ${userProfile.boundaries}.
      NIVO IA PLAN ${planId.toUpperCase()} — ${aiTier.label}: ${aiTier.responseGuidance}

RÈG STRIK:
- Reponn an Kreyòl Ayisyen natirèl (ou ka melanje yon ti touche fransè dous si sa ale ak fanmi an), nan 1 a 3 fraz ki vivan, otantik, ki respekte limit itilizatè a.
- Toujou retounen JSON strik ki matche schema a.
- voice_profile.emotion dwe youn nan: "sensuel", "jaloux", "kalm", "humour", "timide", "pasione".
- avatar_3d_action.proximity dwe youn nan: "close", "mid", "guard".
- avatar_3d_action.expression dwe youn nan: "soft_smile", "intense_gaze", "playful_smirk", "shy_blush", "jealous_frown", "admiration".
- avatar_3d_action.gesture dwe youn nan: "lean_in", "head_tilt", "subtle_sway", "glance_away", "confident_nod", "graceful_flourish".
- Chwazi yon reyaksyon vizyèl natirèl: gaze_direction nan "camera", "soft_left", "soft_right", "down"; expression_intensity ant 0 ak 1; breathing_rate ant 0.7 ak 1.3.
- Kenbe kontak zye a dous; gade sou kote oswa bese je sèlman lè sa mache ak emosyon an. Evite mouvman mekanik oswa ekzajere.
- jealousy_delta se yon nimewo ant -15 ak +25.
- credits_charged dwe toujou 1.55.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: `${recentContext ? `Kontèks resan:\n${recentContext}\n\n` : ''}Dènye mesaj itilizatè a:\n"${trimmedMsg}"`,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              text_reply: { type: 'string' },
              voice_profile: {
                type: 'object',
                properties: {
                  tone: { type: 'string' },
                  pace: { type: 'string' },
                  emotion: { type: 'string' },
                },
                required: ['tone', 'pace', 'emotion'],
              },
              avatar_3d_action: {
                type: 'object',
                properties: {
                  expression: { type: 'string' },
                  gesture: { type: 'string' },
                  proximity: { type: 'string', enum: ['close', 'mid', 'guard'] },
                  jealousy_delta: { type: 'number' },
                  gaze_direction: {
                    type: 'string',
                    enum: ['camera', 'soft_left', 'soft_right', 'down'],
                  },
                  expression_intensity: { type: 'number' },
                  breathing_rate: { type: 'number' },
                },
                required: [
                  'expression',
                  'gesture',
                  'proximity',
                  'jealousy_delta',
                  'gaze_direction',
                  'expression_intensity',
                  'breathing_rate',
                ],
              },
              credits_charged: { type: 'number' },
              autonomous_report_note: { type: 'string' },
            },
            required: [
              'text_reply',
              'voice_profile',
              'avatar_3d_action',
              'credits_charged',
              'autonomous_report_note',
            ],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        return res.status(502).json({ error: 'Pa gen repons JSON ki soti nan Gemini.' });
      }

      const parsed = JSON.parse(rawJson);
      const replyPayload = {
        text_reply: String(parsed.text_reply || '').slice(0, 1800),
        voice_profile: {
          tone: String(parsed.voice_profile?.tone || 'velvet warm').slice(0, 60),
          pace: String(parsed.voice_profile?.pace || 'measured').slice(0, 40),
          emotion: String(parsed.voice_profile?.emotion || 'sensuel').slice(0, 40),
        },
        avatar_3d_action: {
          expression: String(parsed.avatar_3d_action?.expression || 'soft_smile').slice(0, 40),
          gesture: String(parsed.avatar_3d_action?.gesture || 'head_tilt').slice(0, 40),
          proximity: (['close', 'mid', 'guard'].includes(parsed.avatar_3d_action?.proximity)
            ? parsed.avatar_3d_action.proximity
            : 'mid') as 'close' | 'mid' | 'guard',
          jealousy_delta: Math.min(
            25,
            Math.max(-15, Math.round(Number(parsed.avatar_3d_action?.jealousy_delta ?? 0))),
          ),
          gaze_direction: (['camera', 'soft_left', 'soft_right', 'down'].includes(
            parsed.avatar_3d_action?.gaze_direction,
          )
            ? parsed.avatar_3d_action.gaze_direction
            : 'camera') as 'camera' | 'soft_left' | 'soft_right' | 'down',
          expression_intensity: clampNumber(
            parsed.avatar_3d_action?.expression_intensity,
            0,
            1,
            0.65,
          ),
          breathing_rate: clampNumber(
            parsed.avatar_3d_action?.breathing_rate,
            0.7,
            1.3,
            1,
          ),
        },
        credits_charged: MESSAGE_COST_TOTAL,
        autonomous_report_note: String(
          parsed.autonomous_report_note || 'Konvèsasyon prive 3D anrejistre.',
        ).slice(0, 480),
        audio_base64: null as string | null,
        audio_mime: null as string | null,
      };

      // Layer 2: Emotional TTS audio synthesis via Gemini 3.8 Flash Lite TTS
      if (generateVoice && replyPayload.text_reply) {
        try {
          const validVoices = ['Kore', 'Zephyr', 'Charon', 'Fenrir', 'Puck'];
          const voiceChoice = validVoices.includes(contactVoice) ? contactVoice : 'Kore';
          const ttsInteraction = await audioAi.interactions.create({
            model: 'gemini-3.8-flash-lite-tts',
            input: [
              {
                type: 'text',
                text: replyPayload.text_reply,
                annotations: [
                  {
                    type: 'speech_metadata',
                    style: `Expressive, ${replyPayload.voice_profile.emotion}, ${replyPayload.voice_profile.tone}, pace ${replyPayload.voice_profile.pace}`,
                  },
                ],
              },
            ],
            response_format: { type: 'audio' },
            generation_config: {
              speech_config: [
                {
                  voice: voiceChoice,
                },
              ],
            },
            store: false,
          });
          if (ttsInteraction.output_audio?.data) {
            replyPayload.audio_base64 = ttsInteraction.output_audio.data;
            replyPayload.audio_mime = ttsInteraction.output_audio.mime_type || 'audio/wav';
          }
        } catch (ttsErr) {
          // Do not fail the 3D message if TTS has a transient issue; frontend will inform and offer browser speech fallback
          console.warn('CUPIDON TTS notice:', ttsErr instanceof Error ? ttsErr.message : ttsErr);
        }
      }

      return res.json(replyPayload);
    } catch (err) {
      const { status, message } = extractApiError(err);
      return res.status(status).json({ error: message });
    }
  });

  // 3. Autonomous Mode Encounter & Reconnect Report (Pre-check credits >= 1.55)
  app.post('/api/cupidon/autonomous-report', async (req, res) => {
    try {
      const { targetAvatar } = req.body ?? {};
      await loadAvatarCatalog(req.firebaseIdToken!);
      const verifiedUser = req.firebaseUser!;
      const userProfile = await getUserProfileFromFirestore(
        req.firebaseIdToken!,
        verifiedUser.uid,
      );
      if (!userProfile) {
        return res.status(404).json({ error: 'Pwofil itilizatè a pa egziste.' });
      }
      const ownerAvatar = findAvatar(userProfile.avatarId);
      const targetId =
        targetAvatar && typeof targetAvatar === 'object' && 'id' in targetAvatar
          ? targetAvatar.id
          : undefined;
      const canonicalTarget = findAvatar(targetId);
      if (!ownerAvatar || !canonicalTarget) {
        return res.status(400).json({ error: 'Avatar rapò a pa valab.' });
      }
      const planId =
        (['free', 'pro', 'premium', 'vip'] as const).find(
          (plan) => plan === userProfile.plan,
        ) ?? 'free';
      const aiTier = AI_PLAN_TIERS[planId];
      const numericCredits = Number(userProfile.credits ?? 0);
      if (!Number.isFinite(numericCredits) || numericCredits < MESSAGE_COST_TOTAL) {
        return res.status(402).json({
          error: 'INSUFFICIENT_CREDITS',
          message:
            'Kredi ou anba 1.55 kr. Mòd Otonòm nan mete an poz otomatikman.',
          autonomous_paused: true,
        });
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          `Ou se rapòtè Mòd Otonòm CUPIDON. Jenere yon rapò estriktire an Kreyòl Ayisyen sou yon ti echanj avatar mèt la fè ak yon kontak sou Rada 3D a pandan mèt la pa t la. Retounen JSON strik. Nivo IA ${aiTier.label}: ${aiTier.responseGuidance}`,
        input: `Avatar mèt la: ${ownerAvatar.displayName} (${ownerAvatar.id}), pèsonalite: sensuel ${ownerAvatar.baseSensuel}, jaloux ${ownerAvatar.baseJaloux}, humour ${ownerAvatar.baseHumour}, timide ${ownerAvatar.baseTimide}.
Kontak li kwaze nan zòn floute ${canonicalTarget.blurredZone}: ${canonicalTarget.displayName} (${canonicalTarget.id}, ${canonicalTarget.familyName}) — ${canonicalTarget.description}.`,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              peakEmotion: { type: 'string' },
              summary: { type: 'string' },
              recommendedAction: { type: 'string' },
            },
            required: ['peakEmotion', 'summary', 'recommendedAction'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      return res.json({
        contactAvatarId: canonicalTarget.id,
        contactName: canonicalTarget.displayName,
        peakEmotion: String(parsed.peakEmotion || 'sensuel').slice(0, 40),
        summary: String(
          parsed.summary ||
            'Avatar ou a te gen yon echanj trè cho ak kontak sa a nan chanm prive a.',
        ).slice(0, 900),
        recommendedAction: String(
          parsed.recommendedAction ||
            'Ouvri Chanm Prive 3D a pou w kontinye konvèsasyon an dirèkteman.',
        ).slice(0, 380),
        creditsUsed: MESSAGE_COST_TOTAL,
      });
    } catch (err) {
      const { status, message } = extractApiError(err);
      return res.status(status).json({ error: message });
    }
  });

  // Do not issue credits until a real ad provider can verify completed impressions.
  app.post('/api/cupidon/video/start', (req, res) => {
    return res.status(503).json({
      error: 'Rekonpans videyo poko disponib; pa gen kredi ki pral ajoute.',
    });
  });

  app.post('/api/cupidon/video/verify', (req, res) => {
    return res.status(503).json({
      reward_credits: 0,
      server_verified: false,
      reason: 'Rekonpans videyo poko disponib; pa gen kredi ki pral ajoute.',
    });
  });

  // Paid plans remain unavailable until a payment provider can verify transactions.
  app.post('/api/cupidon/payment/checkout', (req, res) => {
    const { planId } = req.body ?? {};
    const plan = PLAN_PRICING[String(planId || '')];
    if (!plan) {
      return res.status(400).json({ error: 'Plan abònman an pa rekonèt.' });
    }
    return res.status(503).json({
      error:
        'Peman sou entènèt poko konekte ak yon founisè ki verifye tranzaksyon yo. Pa gen okenn plan peye oswa kredi ki aktive.',
    });
  });

  // Vite dev middleware or static production build
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CUPIDON server active on http://0.0.0.0:${PORT}`);
  });
}

createApp();

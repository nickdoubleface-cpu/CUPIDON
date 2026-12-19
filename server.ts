import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const MESSAGE_COST_TOTAL = 1.55;
const VIDEO_REWARD_CREDITS = 5.0;
const HTG_PER_USD = 132;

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

interface VideoSession {
  sessionId: string;
  sponsorId: string;
  startedAt: number;
  durationSec: number;
  used: boolean;
}

const videoSessions = new Map<string, VideoSession>();

const PLAN_PRICING: Record<
  string,
  { name: string; priceUsd: number; credits: number }
> = {
  free: { name: 'Free', priceUsd: 0, credits: 100 },
  pro: { name: 'Pro', priceUsd: 25, credits: 1000 },
  premium: { name: 'Premium', priceUsd: 79, credits: 3800 },
  vip: { name: 'VIP Légende', priceUsd: 199.99, credits: 10500 },
};

const VALID_PAYMENT_METHODS = new Set(['moncash', 'natcash', 'card', 'crypto']);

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

  // 1. Compile user's soul on sign-up / onboarding submission
  app.post('/api/cupidon/compile-soul', async (req, res) => {
    try {
      const {
        displayName,
        avatarId,
        avatarName,
        familyName,
        avatarDescription,
        sensuel,
        jaloux,
        humour,
        timide,
        communicationStyle,
        boundaries,
        radarVisibility,
      } = req.body ?? {};

      if (!avatarId || !avatarName) {
        return res.status(400).json({ error: 'avatarId ak avatarName obligatwa.' });
      }

      const matrix = {
        sensuel: Math.min(100, Math.max(0, Number(sensuel ?? 65))),
        jaloux: Math.min(100, Math.max(0, Number(jaloux ?? 45))),
        humour: Math.min(100, Math.max(0, Number(humour ?? 70))),
        timide: Math.min(100, Math.max(0, Number(timide ?? 30))),
        communicationStyle: String(communicationStyle || 'Kreyòl & Fransè chofe').slice(0, 60),
        boundaries: String(boundaries || 'Respè, konsantman, ak vi prive total.').slice(0, 280),
      };

      const promptInput = `Konpile yon ai_system_prompt pèsonalize pou avatar 3D CUPIDON sa a.
Mèt avatar la: ${String(displayName || 'Mèt CUPIDON').slice(0, 80)}
Avatar: ${avatarId} (${avatarName} — Fanmi ${familyName})
Deskripsyon vizyèl: ${String(avatarDescription || '').slice(0, 300)}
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
        `Ou se ${avatarName} (${avatarId}, fanmi ${familyName}), avatar 3D pèsonèl ${displayName}. Sensuel=${matrix.sensuel}, Jaloux=${matrix.jaloux}, Humour=${matrix.humour}, Timide=${matrix.timide}. Stil: ${matrix.communicationStyle}. Limit: ${matrix.boundaries}.`;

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
        credits,
        contactAvatar,
        userProfile,
        history,
        currentJealousy,
        generateVoice = true,
      } = req.body ?? {};

      // Core Rule 3: Pre-check credits >= 1.55
      const numericCredits = Number(credits ?? 0);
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

      const contactName = String(contactAvatar?.displayName || 'CUP-001');
      const contactFamily = String(contactAvatar?.familyName || "Soleil d'Or");
      const contactDesc = String(contactAvatar?.description || '');
      const contactVoice = String(contactAvatar?.voiceId || 'Kore');

      const recentContext = Array.isArray(history)
        ? history
            .slice(-6)
            .map(
              (m: { sender?: string; text?: string }) =>
                `${m.sender === 'user' ? 'Itilizatè' : contactName}: ${String(m.text || '').slice(0, 220)}`,
            )
            .join('\n')
        : '';

      const systemInstruction = `Ou se motè entèlijans atifisyèl ak òkestratè 3D pou CUPIDON — yon chanm prive 3D ant 2 kontak sèlman.
W ap jwe wòl avatar kontak la: ${contactName} (${contactAvatar?.id || 'CUP-001'}, Fanmi: ${contactFamily}).
Aparans & vibe: ${contactDesc}.
Pèsonalite baz kontak la: Sensuel ${contactAvatar?.baseSensuel ?? 75}/100, Jaloux ${contactAvatar?.baseJaloux ?? 50}/100, Humour ${contactAvatar?.baseHumour ?? 65}/100, Timide ${contactAvatar?.baseTimide ?? 25}/100.
Nivo jalouzi aktyèl nan chanm nan: ${Number(currentJealousy ?? 15)}/100.
Profil mèt la ki ap pale avè w: ${String(userProfile?.displayName || 'Vizitè')} (${String(userProfile?.avatarName || '')}), stil: ${String(userProfile?.communicationStyle || 'Kreyòl Ayisyen')}, limit: ${String(userProfile?.boundaries || 'Respè total')}.

RÈG STRIK:
- Reponn an Kreyòl Ayisyen natirèl (ou ka melanje yon ti touche fransè dous si sa ale ak fanmi an), nan 1 a 3 fraz ki vivan, otantik, ki respekte limit itilizatè a.
- Toujou retounen JSON strik ki matche schema a.
- voice_profile.emotion dwe youn nan: "sensuel", "jaloux", "kalm", "humour", "timide", "pasione".
- avatar_3d_action.proximity dwe youn nan: "close", "mid", "guard".
- avatar_3d_action.expression dwe youn nan: "soft_smile", "intense_gaze", "playful_smirk", "shy_blush", "jealous_frown", "admiration".
- avatar_3d_action.gesture dwe youn nan: "lean_in", "head_tilt", "subtle_sway", "glance_away", "confident_nod", "graceful_flourish".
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
                },
                required: ['expression', 'gesture', 'proximity', 'jealousy_delta'],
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
      const { credits, userProfile, targetAvatar } = req.body ?? {};
      const numericCredits = Number(credits ?? 0);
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
          'Ou se rapòtè Mòd Otonòm CUPIDON. Jenere yon rapò estriktire an Kreyòl Ayisyen sou yon ti echanj avatar mèt la fè ak yon kontak sou Rada 3D a pandan mèt la pa t la. Retounen JSON strik.',
        input: `Avatar mèt la: ${userProfile?.avatarName} (${userProfile?.avatarId}), pèsonalite: sensuel ${userProfile?.sensuel}, jaloux ${userProfile?.jaloux}, humour ${userProfile?.humour}, timide ${userProfile?.timide}.
Kontak li kwaze nan zòn floute ${targetAvatar?.blurredZone}: ${targetAvatar?.displayName} (${targetAvatar?.id}, ${targetAvatar?.familyName}) — ${targetAvatar?.description}.`,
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
        contactAvatarId: targetAvatar?.id || 'CUP-001',
        contactName: targetAvatar?.displayName || "Soleil d'Or 01",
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

  // 4. Server-Verified Merchant Reward Video (ONLY +5.00 kr if watched_percent == 100 && server_verified == true)
  app.post('/api/cupidon/video/start', (req, res) => {
    const sponsorId = String(req.body?.sponsorId || 'resort-caribbean').slice(0, 60);
    const sessionId = crypto.randomBytes(16).toString('hex');
    const durationSec = 10; // 10-second full luxury merchant spot
    videoSessions.set(sessionId, {
      sessionId,
      sponsorId,
      startedAt: Date.now(),
      durationSec,
      used: false,
    });
    return res.json({
      sessionId,
      sponsorId,
      durationSec,
      rewardCredits: VIDEO_REWARD_CREDITS,
    });
  });

  app.post('/api/cupidon/video/verify', (req, res) => {
    const { sessionId, watched_percent } = req.body ?? {};
    const session = videoSessions.get(String(sessionId || ''));
    if (!session || session.used) {
      return res.status(400).json({
        reward_credits: 0,
        watched_percent: Number(watched_percent || 0),
        server_verified: false,
        reason: 'Sesyon videyo a pa valab oswa li deja itilize.',
      });
    }

    const elapsedMs = Date.now() - session.startedAt;
    const minRequiredMs = session.durationSec * 920; // Allow small timer jitter while blocking skips

    if (Number(watched_percent) !== 100 || elapsedMs < minRequiredMs) {
      session.used = true;
      return res.status(200).json({
        reward_credits: 0,
        watched_percent: Number(watched_percent || 0),
        server_verified: false,
        reason: 'Videyo a pa gade a 100%. Nenpòt skip oswa sòti = 0.00 kr.',
      });
    }

    session.used = true;
    return res.json({
      reward_credits: VIDEO_REWARD_CREDITS,
      watched_percent: 100,
      server_verified: true,
      verification_code: `VER-${session.sessionId.slice(0, 8).toUpperCase()}`,
    });
  });

  // 5. Local & Global Payment Checkout (MonCash, NatCash, Kat Bankè, Kripto + HTG/USD)
  app.post('/api/cupidon/payment/checkout', (req, res) => {
    const { planId, paymentMethod, phoneOrWallet } = req.body ?? {};
    const plan = PLAN_PRICING[String(planId || '')];
    if (!plan) {
      return res.status(400).json({ error: 'Plan abònman an pa rekonèt.' });
    }
    const method = String(paymentMethod || '');
    if (plan.priceUsd > 0 && !VALID_PAYMENT_METHODS.has(method)) {
      return res.status(400).json({
        error: 'Chwazi MonCash, NatCash, Kat Bankè, oswa Kripto.',
      });
    }

    const htgAmount = Math.round(plan.priceUsd * HTG_PER_USD);
    const refCode = `CUP-${method.toUpperCase() || 'FREE'}-${crypto
      .randomBytes(4)
      .toString('hex')
      .toUpperCase()}`;

    return res.json({
      verified: true,
      planId: String(planId),
      planName: plan.name,
      creditsGranted: plan.credits,
      priceUsd: plan.priceUsd,
      priceHtg: htgAmount,
      currencyDisplay:
        plan.priceUsd === 0
          ? '$0.00 USD / 0 HTG'
          : `$${plan.priceUsd.toFixed(2)} USD (~${htgAmount.toLocaleString('en-US')} HTG)`,
      paymentMethod: plan.priceUsd === 0 ? 'free' : method,
      maskedAccount: String(phoneOrWallet || '').slice(0, 32),
      reference: refCode,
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

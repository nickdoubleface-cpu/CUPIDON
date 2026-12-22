import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Code2,
  Loader2,
  Lock,
  PlayCircle,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getAvatarById } from '../data/avatars';
import { sendPrivateMessageApi } from '../services/api';
import {
  appendRoomMessage,
  listRoomMessages,
  recordTransaction,
  updateRoomEmotionalState,
} from '../services/firestoreService';
import {
  MESSAGE_COST_3D,
  MESSAGE_COST_TEXT,
  MESSAGE_COST_TOTAL,
  MESSAGE_COST_TTS,
  type CupidonAiReply,
  type PrivateRoomDoc,
  type ProximityLevel,
  type RoomMessageDoc,
  type UserProfileDoc,
} from '../types';
import AvatarStage3D from './AvatarStage3D';

interface PrivateRoom3DProps {
  uid: string;
  userProfile: UserProfileDoc;
  room: PrivateRoomDoc;
  onCreditsConsumed: (newCredits: number, pauseAutonomous: boolean) => Promise<void>;
  onOpenVideoReward: () => void;
  onOpenPlans: () => void;
  onBackToRadar: () => void;
}

export default function PrivateRoom3D({
  uid,
  userProfile,
  room,
  onCreditsConsumed,
  onOpenVideoReward,
  onOpenPlans,
  onBackToRadar,
}: PrivateRoom3DProps) {
  const contactAvatar = getAvatarById(room.contactAvatarId);
  const [messages, setMessages] = useState<RoomMessageDoc[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showJsonInspector, setShowJsonInspector] = useState(false);
  const [dockExpanded, setDockExpanded] = useState(true);
  const [lastAiJson, setLastAiJson] = useState<CupidonAiReply | null>(null);

  // Live 3D state driven by avatar_3d_action
  const [emotion, setEmotion] = useState(room.lastEmotion || 'sensuel');
  const [expression, setExpression] = useState('soft_smile');
  const [gesture, setGesture] = useState('subtle_sway');
  const [gazeDirection, setGazeDirection] = useState<
    'camera' | 'soft_left' | 'soft_right' | 'down'
  >('camera');
  const [expressionIntensity, setExpressionIntensity] = useState(0.65);
  const [breathingRate, setBreathingRate] = useState(1);
  const [proximity, setProximity] = useState<ProximityLevel>(room.proximity || 'mid');
  const [jealousyLevel, setJealousyLevel] = useState(room.jealousyLevel ?? 18);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingHistory(true);
    setEmotion(room.lastEmotion || 'sensuel');
    setProximity(room.proximity || 'mid');
    setJealousyLevel(room.jealousyLevel ?? 18);
    setGazeDirection('camera');
    setExpressionIntensity(0.65);
    setBreathingRate(1);
    listRoomMessages(uid, room.id)
      .then((list) => {
        if (!active) return;
        setMessages(list);
      })
      .catch((err) => {
        if (active) setErrorMsg(err instanceof Error ? err.message : 'Erè chajman mesaj yo.');
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => {
      active = false;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [uid, room.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const insufficientCredits = userProfile.credits < MESSAGE_COST_TOTAL;

  const playEmotionalAudio = (base64Wav: string | null | undefined, fallbackText: string) => {
    if (!voiceEnabled) return;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    if (base64Wav) {
      const audio = new Audio(`data:audio/wav;base64,${base64Wav}`);
      audioRef.current = audio;
      setIsSpeaking(true);
      audio.onended = () => setIsSpeaking(false);
      audio.onerror = () => setIsSpeaking(false);
      audio.play().catch(() => setIsSpeaking(false));
      return;
    }

    // Fallback Web Speech API if server TTS returned no audio bytes
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(fallbackText);
        utter.lang = 'fr-FR';
        utter.rate = 0.95;
        utter.onstart = () => setIsSpeaking(true);
        utter.onend = () => setIsSpeaking(false);
        utter.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utter);
      } catch {
        setIsSpeaking(false);
      }
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = inputText.trim();
    if (!text || sending) return;

    // Core Rule 3: Pre-check credits >= 1.55 BEFORE action
    if (userProfile.credits < MESSAGE_COST_TOTAL) {
      await onCreditsConsumed(userProfile.credits, true);
      setErrorMsg(
        'Balans ou anba 1.55 kr. Aksyon an bloke epi Mòd Otonòm nan mete an poz otomatikman.',
      );
      return;
    }

    setSending(true);
    setErrorMsg('');
    setInputText('');

    const optimisticUserMsg: RoomMessageDoc = {
      id: `local_u_${Date.now()}`,
      ownerId: uid,
      roomId: room.id,
      sender: 'user',
      text,
      voiceTone: 'user',
      voicePace: 'normal',
      voiceEmotion: 'neutral',
      expression: 'neutral',
      gesture: 'none',
      proximity,
      jealousyDelta: 0,
      creditsCharged: 0,
      autonomousReportNote: '',
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);

    try {
      // Save user message to Firestore
      await appendRoomMessage(uid, room.id, {
        sender: 'user',
        text,
        voiceTone: 'user',
        voicePace: 'normal',
        voiceEmotion: 'neutral',
        expression: 'neutral',
        gesture: 'none',
        proximity,
        jealousyDelta: 0,
        creditsCharged: 0,
        autonomousReportNote: '',
      });

      // Call CUPIDON Gemini 3-layer backend (Text + TTS + 3D Action)
      const aiReply = await sendPrivateMessageApi({
        userMessage: text,
        credits: userProfile.credits,
        contactAvatar,
        userProfile,
        history: messages.slice(-6).map((m) => ({ sender: m.sender, text: m.text })),
        currentJealousy: jealousyLevel,
        generateVoice: voiceEnabled,
      });

      const nextJealousy = Math.min(
        100,
        Math.max(0, jealousyLevel + (aiReply.avatar_3d_action.jealousy_delta || 0)),
      );
      const nextEmotion = aiReply.voice_profile.emotion || 'sensuel';
      const nextProximity = aiReply.avatar_3d_action.proximity || 'mid';

      setEmotion(nextEmotion);
      setExpression(aiReply.avatar_3d_action.expression);
      setGesture(aiReply.avatar_3d_action.gesture);
      setGazeDirection(aiReply.avatar_3d_action.gaze_direction);
      setExpressionIntensity(aiReply.avatar_3d_action.expression_intensity);
      setBreathingRate(aiReply.avatar_3d_action.breathing_rate);
      setProximity(nextProximity);
      setJealousyLevel(nextJealousy);
      setLastAiJson(aiReply);

      // Deduct exact 1.55 kr and auto-pause autonomous mode if remaining < 1.55
      const nextCredits = Math.max(0, Number((userProfile.credits - MESSAGE_COST_TOTAL).toFixed(2)));
      const shouldPauseAuto = nextCredits < MESSAGE_COST_TOTAL;
      await onCreditsConsumed(nextCredits, shouldPauseAuto);

      // Persist avatar 3-layer reply, room state & transaction ledger
      const savedId = await appendRoomMessage(uid, room.id, {
        sender: 'avatar',
        text: aiReply.text_reply,
        voiceTone: aiReply.voice_profile.tone,
        voicePace: aiReply.voice_profile.pace,
        voiceEmotion: nextEmotion,
        expression: aiReply.avatar_3d_action.expression,
        gesture: aiReply.avatar_3d_action.gesture,
        proximity: nextProximity,
        jealousyDelta: aiReply.avatar_3d_action.jealousy_delta,
        creditsCharged: MESSAGE_COST_TOTAL,
        autonomousReportNote: aiReply.autonomous_report_note,
      });

      await updateRoomEmotionalState(
        uid,
        room.id,
        nextEmotion,
        nextJealousy,
        nextProximity,
        messages.length + 2,
      );

      await recordTransaction(uid, {
        type: 'message',
        amount: -MESSAGE_COST_TOTAL,
        description: `Mesaj 3-kouch ak ${contactAvatar.displayName} (Tèks ${MESSAGE_COST_TEXT} + TTS ${MESSAGE_COST_TTS} + 3D ${MESSAGE_COST_3D})`,
        paymentMethod: 'credits',
        currencyAmount: `-1.55 kr`,
        verified: true,
      });

      const avatarMsg: RoomMessageDoc = {
        id: savedId,
        ownerId: uid,
        roomId: room.id,
        sender: 'avatar',
        text: aiReply.text_reply,
        voiceTone: aiReply.voice_profile.tone,
        voicePace: aiReply.voice_profile.pace,
        voiceEmotion: nextEmotion,
        expression: aiReply.avatar_3d_action.expression,
        gesture: aiReply.avatar_3d_action.gesture,
        proximity: nextProximity,
        jealousyDelta: aiReply.avatar_3d_action.jealousy_delta,
        creditsCharged: MESSAGE_COST_TOTAL,
        autonomousReportNote: aiReply.autonomous_report_note,
        audioBase64: aiReply.audio_base64,
      };
      setMessages((prev) => [...prev, avatarMsg]);

      // Play emotional TTS voice
      playEmotionalAudio(aiReply.audio_base64, aiReply.text_reply);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erè nan konvèsasyon prive a.';
      setErrorMsg(msg);
      if ((err as { status?: number })?.status === 402) {
        await onCreditsConsumed(userProfile.credits, true);
      }
    } finally {
      setSending(false);
    }
  };

  const emotionLabel =
    jealousyLevel >= 65
      ? 'Jalouzi Entans (Zoranj/Wouj)'
      : emotion === 'sensuel'
        ? 'Sensuel (Woz/Kouray)'
        : emotion === 'humour'
          ? 'Jwe & Humour (Lò Cho)'
          : 'Kalm & Poetik (Ble/Lila)';

  return (
    <div className="relative h-[calc(100vh-64px)] w-full bg-[#090710] overflow-hidden flex flex-col">
      {/* Full Portrait-First 3D Stage (Avatar occupies 75%+ of the viewport) */}
      <div className="absolute inset-0">
        <AvatarStage3D
          avatar={contactAvatar}
          emotion={emotion}
          expression={expression}
          gesture={gesture}
          proximity={proximity}
          jealousyLevel={jealousyLevel}
          gazeDirection={gazeDirection}
          expressionIntensity={expressionIntensity}
          breathingRate={breathingRate}
          sensuel={contactAvatar.baseSensuel}
          humour={contactAvatar.baseHumour}
          timide={contactAvatar.baseTimide}
          isSpeaking={isSpeaking}
          portraitFocus
          interactiveOrbit
          className="w-full h-full"
        />
      </div>

      {/* Minimal Top-Left Room Identity Overlay (solid translucent obsidian, NO backdrop-blur over WebGL) */}
      <div className="relative z-10 flex items-center justify-between px-4 sm:px-6 pt-4 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-3 bg-[#0E0A18]/92 border border-white/10 rounded-xl px-3.5 py-2.5">
          <button
            type="button"
            onClick={onBackToRadar}
            aria-label="Retounen sou Rada 3D"
            className="p-1.5 text-[#A197B0] hover:text-white rounded-lg transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2 text-xs text-[#A197B0]">
              <Lock className="w-3 h-3 text-[#F5C451]" />
              <span>Chanm Prive 2 Kontak</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num text-[#F5C451]">{contactAvatar.id}</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl text-white leading-tight">
              {contactAvatar.displayName}
            </h1>
            <p className="text-xs text-[#A197B0]">
              {emotionLabel} · Pwoksimite: {proximity} · Jalouzi {jealousyLevel}%
            </p>
          </div>
        </div>

        {/* Audio & JSON 3-Layer Inspector toggles */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setVoiceEnabled((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0E0A18]/92 border border-white/10 rounded-lg text-xs text-white hover:border-white/25 transition-colors whitespace-nowrap"
          >
            {voiceEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-[#FF2E7E]" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-[#A197B0]" />
            )}
            <span className="hidden sm:inline">{voiceEnabled ? 'Vwa TTS Aktif' : 'Vwa Koupe'}</span>
          </button>

          {lastAiJson && (
            <button
              type="button"
              onClick={() => setShowJsonInspector((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 bg-[#0E0A18]/92 border rounded-lg text-xs transition-colors whitespace-nowrap ${
                showJsonInspector
                  ? 'border-[#F5C451] text-[#F5C451]'
                  : 'border-white/10 text-[#A197B0] hover:text-white'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">JSON 3-Kouch</span>
            </button>
          )}
        </div>
      </div>

      {/* Optional Strict JSON Output Drawer */}
      {showJsonInspector && lastAiJson && (
        <div className="relative z-10 mx-4 sm:mx-6 mt-3 max-w-md ml-auto bg-[#0E0A18]/95 border border-[#F5C451]/35 rounded-xl p-4 text-xs">
          <p className="text-[#F5C451] font-medium mb-2">Dènye Sòti JSON Strik (1.55 kr)</p>
          <pre className="font-mono-num text-[11px] text-[#D5CCE0] overflow-x-auto max-h-44">
            {JSON.stringify(
              {
                text_reply: lastAiJson.text_reply,
                voice_profile: lastAiJson.voice_profile,
                avatar_3d_action: lastAiJson.avatar_3d_action,
                credits_charged: lastAiJson.credits_charged,
                autonomous_report_note: lastAiJson.autonomous_report_note,
              },
              null,
              2,
            )}
          </pre>
        </div>
      )}

      {/* Spacer keeps central 3D avatar 100% unobstructed */}
      <div className="flex-1 pointer-events-none" />

      {/* Collapsible Bottom Conversation Dock (Zero Viewport Occlusion) */}
      <div className="relative z-10 w-full max-w-2xl mx-auto px-3 sm:px-4 pb-4">
        <div className="flex justify-center mb-1.5">
          <button
            type="button"
            onClick={() => setDockExpanded((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#0E0A18]/92 border border-white/10 rounded-lg text-[11px] text-[#A197B0] hover:text-white transition-colors"
          >
            {dockExpanded ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                Kache Mesaj yo (Mòd Sinema 3D)
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                Ouvri Konvèsasyon an ({messages.length})
              </>
            )}
          </button>
        </div>

        <div className="bg-[#0E0A18]/95 border border-white/12 rounded-2xl overflow-hidden">
          {dockExpanded && (
            <div className="max-h-52 overflow-y-auto px-4 py-3 space-y-3 border-b border-white/10">
              {loadingHistory ? (
                <p className="text-xs text-[#A197B0] text-center py-4">
                  Chajman chanm prive 3D a...
                </p>
              ) : messages.length === 0 ? (
                <div className="text-center py-3 space-y-1">
                  <p className="text-sm text-white">
                    {contactAvatar.displayName} ap tann premye mo ou.
                  </p>
                  <p className="text-xs text-[#A197B0]">
                    Chak repons enkli Tèks (0.05 kr) + Vwa TTS (0.50 kr) + Animasyon 3D (1.00 kr) =
                    1.55 kr.
                  </p>
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                        m.sender === 'user'
                          ? 'bg-[#FF2E7E] text-white'
                          : 'bg-[#191326] border border-white/10 text-[#F4F0F7]'
                      }`}
                    >
                      <p>{m.text}</p>
                      {m.sender === 'avatar' && (
                        <div className="mt-1.5 pt-1.5 border-t border-white/10 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#A197B0]">
                          <span>{m.voiceEmotion}</span>
                          <span aria-hidden="true">·</span>
                          <span>{m.expression}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num text-[#F5C451]">
                            {m.creditsCharged.toFixed(2)} kr
                          </span>
                          {m.audioBase64 && (
                            <button
                              type="button"
                              onClick={() => playEmotionalAudio(m.audioBase64, m.text)}
                              className="ml-auto inline-flex items-center gap-1 text-[#FF2E7E] hover:underline"
                            >
                              <Volume2 className="w-3 h-3" />
                              Koute
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>
          )}

          {errorMsg && (
            <div className="px-4 py-2 bg-[#FF2E7E]/15 text-xs text-[#FF8AA8] border-b border-[#FF2E7E]/25">
              {errorMsg}
            </div>
          )}

          {/* Core Rule 3: Pre-check blocker when credits < 1.55 */}
          {insufficientCredits ? (
            <div className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-white">
                  Balans ou pa sifi ({userProfile.credits.toFixed(2)} kr · 1.55 kr obligatwa)
                </p>
                <p className="text-xs text-[#A197B0]">
                  Mòd Otonòm nan mete an poz otomatikman. Gade yon videyo machann pou w resevwa +5.00
                  kr touswit.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onOpenVideoReward}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#F5C451] text-[#090710] font-semibold text-xs rounded-lg hover:bg-[#e5b33e] transition-colors whitespace-nowrap"
                >
                  <PlayCircle className="w-4 h-4" />
                  Videyo (+5 kr)
                </button>
                <button
                  type="button"
                  onClick={onOpenPlans}
                  className="px-3.5 py-2 bg-[#FF2E7E] text-white text-xs font-medium rounded-lg hover:bg-[#e62570] transition-colors whitespace-nowrap"
                >
                  Chaje Plan
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSend} className="p-3 flex items-center gap-2.5">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                disabled={sending}
                maxLength={600}
                placeholder={`Ekri ${contactAvatar.displayName} (1.55 kr/mesaj konplè)...`}
                className="flex-1 bg-[#161124] border border-white/10 focus:border-[#FF2E7E] rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-[#7E7390] outline-none transition-colors"
              />
              <button
                type="submit"
                disabled={sending || !inputText.trim()}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#FF2E7E] hover:bg-[#e62570] disabled:opacity-50 text-white text-sm font-medium rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>Voye</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

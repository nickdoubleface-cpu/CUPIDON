import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Loader2, Shield } from 'lucide-react';
import {
  AVATAR_CATALOG,
  AVATAR_FAMILIES,
  getAvatarById,
  getAvatarPersonality,
} from '../data/avatars';
import { compileSoulApi } from '../services/api';
import type { AvatarSpec, RadarStatus, UserProfileDoc } from '../types';
import AvatarStage3D from './AvatarStage3D';

interface OnboardingRitualProps {
  uid: string;
  initialDisplayName: string;
  existingProfile: UserProfileDoc | null;
  onComplete: (profile: Omit<UserProfileDoc, 'uid' | 'createdAt' | 'updatedAt'>) => Promise<void>;
}

const BLURRED_ZONE_OPTIONS = [
  'Zòn Pétion-Ville · ~2.1 km',
  'Zòn Delmas · ~1.6 km',
  'Zòn Labadee · ~3.4 km',
  'Zòn Jacmel · ~2.8 km',
  'Zòn Okap · ~4.0 km',
  'Zòn Miami Bay · ~1.9 km',
  'Zòn Monreyal · ~3.2 km',
  'Zòn Pari 8e · ~2.5 km',
];

export default function OnboardingRitual({
  initialDisplayName,
  existingProfile,
  onComplete,
}: OnboardingRitualProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [displayName, setDisplayName] = useState(
    existingProfile?.displayName || initialDisplayName || 'Mèt CUPIDON',
  );
  const [selectedFamilyId, setSelectedFamilyId] = useState(
    existingProfile?.familyId || AVATAR_FAMILIES[0].id,
  );
  const [selectedAvatarId, setSelectedAvatarId] = useState(
    existingProfile?.avatarId || 'CUP-001',
  );

  const selectedAvatar: AvatarSpec = useMemo(
    () => getAvatarById(selectedAvatarId),
    [selectedAvatarId],
  );

  const [radarVisibility, setRadarVisibility] = useState<RadarStatus>(
    existingProfile?.radarVisibility || 'online',
  );
  const [blurredZone, setBlurredZone] = useState(
    existingProfile?.blurredZone || BLURRED_ZONE_OPTIONS[0],
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const familyAvatars = useMemo(
    () => AVATAR_CATALOG.filter((a) => a.familyId === selectedFamilyId),
    [selectedFamilyId],
  );
  const personality = useMemo(
    () => getAvatarPersonality(selectedAvatar),
    [selectedAvatar],
  );

  const liveEmotion = useMemo(() => {
    if (personality.jaloux >= 68) return 'jaloux';
    if (personality.sensuel >= 72) return 'sensuel';
    if (personality.timide >= 68) return 'timide';
    if (personality.humour >= 72) return 'humour';
    return 'kalm';
  }, [personality]);

  const liveExpression = useMemo(() => {
    if (personality.jaloux >= 68) return 'jealous_frown';
    if (personality.humour >= 72) return 'playful_smirk';
    if (personality.timide >= 68) return 'shy_blush';
    return 'soft_smile';
  }, [personality]);

  const liveProximity = useMemo(() => {
    if (personality.timide >= 72) return 'guard';
    if (personality.sensuel >= 78) return 'close';
    return 'mid';
  }, [personality]);

  const handleSelectAvatar = (av: AvatarSpec) => {
    setSelectedAvatarId(av.id);
  };

  const handleFinish = async () => {
    setSubmitting(true);
    setErrorMsg('');
    try {
      const compiled = await compileSoulApi({
        displayName: displayName.trim() || 'Mèt CUPIDON',
        avatarId: selectedAvatar.id,
        radarVisibility,
      });

      await onComplete({
        displayName: displayName.trim() || 'Mèt CUPIDON',
        avatarId: selectedAvatar.id,
        avatarName: selectedAvatar.displayName,
        familyId: selectedAvatar.familyId,
        sensuel: compiled.personality_matrix.sensuel,
        jaloux: compiled.personality_matrix.jaloux,
        humour: compiled.personality_matrix.humour,
        timide: compiled.personality_matrix.timide,
        communicationStyle: compiled.personality_matrix.communicationStyle,
        boundaries: compiled.personality_matrix.boundaries,
        aiSystemPrompt: compiled.ai_system_prompt,
        radarVisibility: compiled.radar_visibility,
        blurredZone,
        plan: existingProfile?.plan || 'free',
        credits: existingProfile?.credits ?? 100,
        autonomousPaused: existingProfile?.autonomousPaused ?? false,
        onboardingComplete: true,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erè pandan konpilasyon avatar la.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090710] text-[#F4F0F7] grid grid-cols-1 lg:grid-cols-12">
      {/* Left 3D Live Stage — Avatar reacts immediately to every slider */}
      <div className="lg:col-span-6 relative min-h-[420px] lg:min-h-screen bg-[#090710] border-b lg:border-b-0 lg:border-r border-white/10 overflow-hidden">
        <AvatarStage3D
          avatar={selectedAvatar}
          emotion={liveEmotion}
          expression={liveExpression}
          proximity={liveProximity}
          jealousyLevel={personality.jaloux}
          sensuel={personality.sensuel}
          humour={personality.humour}
          timide={personality.timide}
          portraitFocus={step === 2}
          interactiveOrbit
          className="w-full h-full min-h-[420px] lg:min-h-screen"
        />

        {/* Quiet top-left identity caption */}
        <div className="absolute top-6 left-6 pointer-events-none">
          <p className="text-xs text-[#A197B0] tracking-wide">
            {selectedAvatar.id} · {selectedAvatar.familyName}
          </p>
          <h2 className="font-display text-3xl text-white mt-0.5">
            {selectedAvatar.displayName}
          </h2>
          <p className="text-xs text-[#D5CCE0] mt-1 max-w-xs leading-relaxed">
            {selectedAvatar.description}
          </p>
        </div>

        {/* Bottom rim-light / posture caption */}
        <div className="absolute bottom-6 left-6 right-6 flex items-center justify-between text-xs text-[#A197B0] bg-[#0E0A18]/90 border border-white/10 rounded-lg px-4 py-2.5">
          <span>
            Rim Light: <strong className="text-white capitalize">{liveEmotion}</strong>
          </span>
          <span className="font-mono-num">
            S:{personality.sensuel} · J:{personality.jaloux} · H:{personality.humour} · T:{personality.timide}
          </span>
        </div>
      </div>

      {/* Right 3-Step Card Deck: "Mete Nanm nan Avatar Ou" */}
      <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-10 lg:p-12 overflow-y-auto">
        <div className="max-w-xl w-full mx-auto space-y-8">
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-[#A197B0]">
              <span>Rituel CUPIDON · Etap {step} sou 3</span>
              <span className="font-mono-num text-[#F5C451]">100.00 kr ofri nan Sign-Up</span>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl text-white leading-tight">
              Mete Nanm nan Avatar Ou
            </h1>
            {/* Clean 3-step progress bar */}
            <div className="grid grid-cols-3 gap-2 pt-2">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className={`h-1 rounded-full transition-colors ${
                    idx <= step ? 'bg-[#FF2E7E]' : 'bg-white/10'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* STEP 1: Choose Avatar from 10 Families / 100 Avatars */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <label className="block text-xs text-[#A197B0] mb-2">
                  Non ou sou CUPIDON
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={60}
                  placeholder="Antre non oswa ti non ou"
                  className="w-full bg-[#120E1D] border border-white/15 focus:border-[#FF2E7E] rounded-lg px-4 py-3 text-sm text-white outline-none transition-colors"
                />
              </div>

              <div>
                <p className="text-xs text-[#A197B0] mb-2.5">
                  Chwazi Fanmi Estetik (10 Fanmi · 100 Avatar)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  {AVATAR_FAMILIES.map((fam) => {
                    const active = fam.id === selectedFamilyId;
                    return (
                      <button
                        key={fam.id}
                        type="button"
                        onClick={() => {
                          setSelectedFamilyId(fam.id);
                          const first = AVATAR_CATALOG.find((a) => a.familyId === fam.id);
                          if (first) handleSelectAvatar(first);
                        }}
                        className={`px-2.5 py-2 rounded-lg text-left text-xs transition-colors border truncate ${
                          active
                            ? 'bg-[#FF2E7E]/15 border-[#FF2E7E] text-white'
                            : 'bg-[#120E1D] border-white/10 text-[#A197B0] hover:text-white'
                        }`}
                      >
                        <span className="block font-medium truncate">{fam.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs text-[#A197B0] mb-2.5">
                  Chwazi Silwèt 3D ou nan {selectedAvatar.familyName}
                </p>
                <div className="grid grid-cols-2 gap-2.5 max-h-[260px] overflow-y-auto pr-1">
                  {familyAvatars.map((av) => {
                    const active = av.id === selectedAvatarId;
                    return (
                      <button
                        key={av.id}
                        type="button"
                        onClick={() => handleSelectAvatar(av)}
                        className={`p-3 rounded-lg border text-left transition-colors ${
                          active
                            ? 'bg-[#1C142D] border-[#FF2E7E]'
                            : 'bg-[#120E1D] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono-num text-[#F5C451]">{av.id}</span>
                          <span className="text-xs text-[#A197B0]">
                            {av.gender === 'F' ? 'Fanm' : av.gender === 'M' ? 'Gason' : 'Androjin'}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-white mt-1 truncate">
                          {av.displayName}
                        </p>
                        <p className="text-xs text-[#A197B0] mt-0.5 line-clamp-2">{av.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Canonical avatar personality */}
          {step === 2 && (
            <div className="space-y-6">
              <p className="text-sm text-[#A197B0] leading-relaxed">
                CUPIDON mete pèsonalite avatar la otomatikman dapre fich ofisyèl li. Karakteristik
                sa yo pa ka chanje nan kont itilizatè a.
              </p>

              <div className="grid grid-cols-2 gap-3 bg-[#120E1D] border border-white/10 rounded-xl p-5">
                {[
                  ['Sensuel', personality.sensuel],
                  ['Jalouzi', personality.jaloux],
                  ['Imè', personality.humour],
                  ['Timidite', personality.timide],
                ].map(([label, value]) => (
                  <div key={String(label)} className="rounded-lg border border-white/10 bg-[#090710] p-3">
                    <span className="block text-xs text-[#A197B0]">{label}</span>
                    <span className="font-mono-num text-lg text-white">{value}%</span>
                  </div>
                ))}
                <p className="col-span-2 text-xs text-[#A197B0]">
                  {selectedAvatar.familyName} · {selectedAvatar.vibe}
                </p>
              </div>
            </div>
          )}

          {/* STEP 3: User-owned radar preferences */}
          {step === 3 && (
            <div className="space-y-5">
              <div className="space-y-2 rounded-xl border border-white/10 bg-[#120E1D] p-4 text-sm">
                <p className="text-white">Pèsonalite ak stil kominikasyon fikse otomatikman</p>
                <p className="text-xs leading-relaxed text-[#A197B0]">
                  {personality.communicationStyle}. Limit sekirite yo: {personality.boundaries}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#A197B0] mb-2">
                    Vizibilite sou Rada 3D
                  </label>
                  <select
                    value={radarVisibility}
                    onChange={(e) => setRadarVisibility(e.target.value as RadarStatus)}
                    className="w-full bg-[#120E1D] border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-white outline-none"
                  >
                    <option value="online">Online (Pin Woz)</option>
                    <option value="autonomous">Mòd Otonòm Aktif (Pin Lò)</option>
                    <option value="private">Chanm Prive Sèlman (Pin Vyolèt)</option>
                    <option value="ghost">Envizib sou Rada</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#A197B0] mb-2">
                    Zòn GPS Floute (Pa janm adrès egzak)
                  </label>
                  <select
                    value={blurredZone}
                    onChange={(e) => setBlurredZone(e.target.value)}
                    className="w-full bg-[#120E1D] border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-white outline-none"
                  >
                    {BLURRED_ZONE_OPTIONS.map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-start gap-3 text-xs text-[#A197B0] bg-[#120E1D] border border-white/10 rounded-lg p-3.5">
                <Shield className="w-4 h-4 text-[#F5C451] shrink-0 mt-0.5" />
                <p>
                  Avatar la rete fiks apre enskripsyon. Ou ka chanje sèlman preferans Rada pèsonèl ou.
                </p>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="text-xs text-[#FF6B8A] bg-[#FF2E7E]/10 border border-[#FF2E7E]/30 rounded-lg px-4 py-3">
              {errorMsg}
            </div>
          )}

          {/* Footer Navigation */}
          <div className="flex items-center justify-between pt-4 border-t border-white/10">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                disabled={submitting}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm text-[#A197B0] hover:text-white transition-colors whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4" />
                Retounen
              </button>
            ) : (
              <span className="text-xs text-[#A197B0]">Etap 1: Idantite 3D</span>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#FF2E7E] hover:bg-[#e62570] text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
              >
                Kontinye
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#FF2E7E] hover:bg-[#e62570] disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Konpilasyon an kou...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    Konpile & Antre nan CUPIDON
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

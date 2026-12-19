import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Coins, Loader2, LogOut, PlayCircle } from 'lucide-react';
import AvatarCatalogView from './components/AvatarCatalogView';
import { BillingPlansView, MerchantVideoModal } from './components/BillingAndVideoModal';
import OnboardingRitual from './components/OnboardingRitual';
import PrivateRoom3D from './components/PrivateRoom3D';
import RadarHomeView from './components/RadarHomeView';
import { AVATAR_CATALOG, getAvatarById } from './data/avatars';
import { auth, googleProvider } from './firebase';
import {
  addAutonomousReport,
  createOrSaveOnboardingProfile,
  getOrCreatePrivateRoom,
  getUserProfile,
  listAutonomousReports,
  listPrivateRooms,
  listTransactions,
  markReportRead,
  recordTransaction,
  updateUserCreditsAndMode,
  updateUserPlanAndCredits,
  updateUserRadarVisibility,
} from './services/firestoreService';
import {
  MESSAGE_COST_TOTAL,
  type AutonomousReportDoc,
  type AvatarSpec,
  type CreditTransactionDoc,
  type PrivateRoomDoc,
  type RadarStatus,
  type SubscriptionPlanId,
  type UserProfileDoc,
} from './types';

type ActiveTab = 'radar' | 'room' | 'catalog' | 'billing';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [loadingProfile, setLoadingProfile] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfileDoc | null>(null);
  const [editingRitual, setEditingRitual] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('radar');
  const [rooms, setRooms] = useState<PrivateRoomDoc[]>([]);
  const [activeRoom, setActiveRoom] = useState<PrivateRoomDoc | null>(null);
  const [reports, setReports] = useState<AutonomousReportDoc[]>([]);
  const [transactions, setTransactions] = useState<CreditTransactionDoc[]>([]);
  const [videoModalOpen, setVideoModalOpen] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user) {
      setUserProfile(null);
      setRooms([]);
      setReports([]);
      setTransactions([]);
      setActiveRoom(null);
      return;
    }

    let cancelled = false;
    setLoadingProfile(true);
    Promise.all([
      getUserProfile(user.uid),
      listPrivateRooms(user.uid).catch(() => [] as PrivateRoomDoc[]),
      listAutonomousReports(user.uid).catch(() => [] as AutonomousReportDoc[]),
      listTransactions(user.uid).catch(() => [] as CreditTransactionDoc[]),
    ])
      .then(([profile, roomList, reportList, txList]) => {
        if (cancelled) return;
        setUserProfile(profile);
        setRooms(roomList);
        setReports(reportList);
        setTransactions(txList);
        if (roomList.length > 0) {
          setActiveRoom(roomList[0]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingProfile(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Koneksyon Google la echwe. Eseye ankò.',
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleCompleteOnboarding = async (
    payload: Omit<UserProfileDoc, 'uid' | 'createdAt' | 'updatedAt'>,
  ) => {
    if (!user) return;
    await createOrSaveOnboardingProfile(user.uid, payload, Boolean(userProfile));
    setUserProfile({ uid: user.uid, ...payload });
    setEditingRitual(false);
    setActiveTab('radar');
  };

  const handleStartPrivateRoom = async (avatar: AvatarSpec) => {
    if (!user) return;
    const room = await getOrCreatePrivateRoom(
      user.uid,
      avatar.id,
      avatar.displayName,
      avatar.familyName,
    );
    setActiveRoom(room);
    setRooms((prev) => {
      const exists = prev.some((r) => r.id === room.id);
      return exists ? prev : [room, ...prev];
    });
    setActiveTab('room');
  };

  const handleCreditsConsumed = async (newCredits: number, pauseAutonomous: boolean) => {
    if (!user || !userProfile) return;
    const nextVis: RadarStatus =
      pauseAutonomous && userProfile.radarVisibility === 'autonomous'
        ? 'online'
        : userProfile.radarVisibility;

    await updateUserCreditsAndMode(user.uid, newCredits, pauseAutonomous, nextVis);
    setUserProfile((prev) =>
      prev
        ? {
            ...prev,
            credits: newCredits,
            autonomousPaused: pauseAutonomous,
            radarVisibility: nextVis,
          }
        : prev,
    );
    const txList = await listTransactions(user.uid).catch(() => transactions);
    setTransactions(txList);
  };

  const handleVideoRewardVerified = async (creditsAdded: number, verificationCode: string) => {
    if (!user || !userProfile) return;
    const nextCredits = Number((userProfile.credits + creditsAdded).toFixed(2));
    const pauseAuto = nextCredits < MESSAGE_COST_TOTAL;
    await updateUserCreditsAndMode(user.uid, nextCredits, pauseAuto);
    const tx = await recordTransaction(user.uid, {
      type: 'video_reward',
      amount: creditsAdded,
      description: `Videyo Machann 100% verifye (${verificationCode})`,
      paymentMethod: 'merchant_video',
      currencyAmount: '+5.00 kr',
      verified: true,
    });
    setUserProfile((prev) =>
      prev ? { ...prev, credits: nextCredits, autonomousPaused: pauseAuto } : prev,
    );
    setTransactions((prev) => [tx, ...prev]);
  };

  const handlePlanUpgraded = async (
    planId: SubscriptionPlanId,
    creditsGranted: number,
    paymentMethod: string,
    currencyDisplay: string,
    reference: string,
  ) => {
    if (!user || !userProfile) return;
    const nextCredits = Number((userProfile.credits + creditsGranted).toFixed(2));
    await updateUserPlanAndCredits(user.uid, planId, nextCredits, false);
    const tx = await recordTransaction(user.uid, {
      type: 'subscription',
      amount: creditsGranted,
      description: `Plan ${planId.toUpperCase()} (${reference})`,
      paymentMethod,
      currencyAmount: currencyDisplay,
      verified: true,
    });
    setUserProfile((prev) =>
      prev ? { ...prev, plan: planId, credits: nextCredits, autonomousPaused: false } : prev,
    );
    setTransactions((prev) => [tx, ...prev]);
  };

  const handleChangeRadarStatus = async (status: RadarStatus) => {
    if (!user || !userProfile) return;
    const low = userProfile.credits < MESSAGE_COST_TOTAL;
    if (status === 'autonomous' && low) return;
    await updateUserRadarVisibility(user.uid, status, low);
    setUserProfile((prev) => (prev ? { ...prev, radarVisibility: status } : prev));
  };

  const handleAutonomousReportCreated = async (rep: {
    contactAvatarId: string;
    contactName: string;
    peakEmotion: string;
    summary: string;
    recommendedAction: string;
    creditsUsed: number;
  }) => {
    if (!user || !userProfile) return;
    const nextCredits = Math.max(0, Number((userProfile.credits - rep.creditsUsed).toFixed(2)));
    const pauseAuto = nextCredits < MESSAGE_COST_TOTAL;
    await updateUserCreditsAndMode(user.uid, nextCredits, pauseAuto);
    const savedRep = await addAutonomousReport(user.uid, {
      ...rep,
      read: false,
    });
    const tx = await recordTransaction(user.uid, {
      type: 'autonomous',
      amount: -rep.creditsUsed,
      description: `Mòd Otonòm ak ${rep.contactName} (${rep.peakEmotion})`,
      paymentMethod: 'credits',
      currencyAmount: `-${rep.creditsUsed.toFixed(2)} kr`,
      verified: true,
    });
    setUserProfile((prev) =>
      prev ? { ...prev, credits: nextCredits, autonomousPaused: pauseAuto } : prev,
    );
    setReports((prev) => [savedRep, ...prev]);
    setTransactions((prev) => [tx, ...prev]);
  };

  const handleMarkReportRead = async (reportId: string) => {
    if (!user) return;
    await markReportRead(user.uid, reportId);
    setReports((prev) => prev.map((r) => (r.id === reportId ? { ...r, read: true } : r)));
  };

  const handleAdoptAvatar = async (av: AvatarSpec) => {
    if (!user || !userProfile) return;
    const updated: Omit<UserProfileDoc, 'uid' | 'createdAt' | 'updatedAt'> = {
      displayName: userProfile.displayName,
      avatarId: av.id,
      avatarName: av.displayName,
      familyId: av.familyId,
      sensuel: userProfile.sensuel,
      jaloux: userProfile.jaloux,
      humour: userProfile.humour,
      timide: userProfile.timide,
      communicationStyle: userProfile.communicationStyle,
      boundaries: userProfile.boundaries,
      aiSystemPrompt: userProfile.aiSystemPrompt,
      radarVisibility: userProfile.radarVisibility,
      blurredZone: userProfile.blurredZone,
      plan: userProfile.plan,
      credits: userProfile.credits,
      autonomousPaused: userProfile.autonomousPaused,
      onboardingComplete: true,
    };
    await createOrSaveOnboardingProfile(user.uid, updated, true);
    setUserProfile({ uid: user.uid, ...updated });
  };

  // Loading gate
  if (!authReady || (user && loadingProfile)) {
    return (
      <div className="min-h-screen bg-[#090710] flex items-center justify-center">
        <div className="text-center space-y-3">
          <Loader2 className="w-6 h-6 animate-spin text-[#FF2E7E] mx-auto" />
          <p className="font-display text-2xl text-white">CUPIDON</p>
        </div>
      </div>
    );
  }

  // Atmospheric Velvet Cyber-Romance Sign-In Screen
  if (!user) {
    return (
      <div className="min-h-screen bg-[#090710] text-[#F4F0F7] relative flex items-center justify-center overflow-hidden">
        <img
          src="/src/assets/images/cupidon_velvet_sanctuary_1797698731702.jpg"
          alt="Sanktuaire prive CUPIDON"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090710] via-[#090710]/70 to-[#090710]/45" />

        <div className="relative z-10 max-w-xl w-full mx-auto px-6 py-12 text-center space-y-8">
          <div className="space-y-4">
            <p className="text-xs tracking-[0.22em] text-[#F5C451]">
              MOND VITYÈL 3D · RANKONT PRIVE · 100 AVATAR
            </p>
            <h1 className="font-display text-6xl sm:text-7xl text-white tracking-tight">
              CUPIDON
            </h1>
            <p className="text-base text-[#D5CCE0] max-w-md mx-auto leading-relaxed">
              Chwazi silwèt 3D ou, mete nanm pèsonalite ou ladan l, epi antre nan chanm prive 3D
              kote chak mesaj pote tèks, vwa emosyonèl, ak animasyon vivan.
            </p>
          </div>

          <div className="bg-[#0E0A18]/90 border border-white/12 rounded-2xl p-6 space-y-4">
            <div className="grid grid-cols-3 gap-3 text-center pb-4 border-b border-white/10">
              <div>
                <p className="font-mono-num text-lg text-white">100</p>
                <p className="text-xs text-[#A197B0]">Avatar 3D · 10 Fanmi</p>
              </div>
              <div>
                <p className="font-mono-num text-lg text-[#F5C451]">1.55 kr</p>
                <p className="text-xs text-[#A197B0]">Tèks + TTS + 3D</p>
              </div>
              <div>
                <p className="font-mono-num text-lg text-[#FF2E7E]">100 kr</p>
                <p className="text-xs text-[#A197B0]">Ofri nan Sign-Up</p>
              </div>
            </div>

            {authError && (
              <p className="text-xs text-[#FF8AA8] bg-[#FF2E7E]/15 border border-[#FF2E7E]/30 rounded-lg px-3 py-2">
                {authError}
              </p>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 bg-[#FF2E7E] hover:bg-[#e62570] disabled:opacity-60 text-white text-sm font-medium rounded-xl transition-colors"
            >
              {signingIn ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Koneksyon an kou...
                </>
              ) : (
                <span>Konekte ak Google pou Kòmanse Rituel la</span>
              )}
            </button>

            <p className="text-[11px] text-[#8E83A3]">
              Zòn GPS toujou floute · Chanm prive 2 kontak sèlman · MonCash & NatCash sipòte
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Mandatory Onboarding Ritual: "Mete Nanm nan Avatar Ou"
  if (!userProfile || !userProfile.onboardingComplete || editingRitual) {
    return (
      <OnboardingRitual
        uid={user.uid}
        initialDisplayName={user.displayName || 'Mèt CUPIDON'}
        existingProfile={userProfile}
        onComplete={handleCompleteOnboarding}
      />
    );
  }

  const lowBalance = userProfile.credits < 10;

  // Main CUPIDON Application Shell (Strict 3-Zone Top Bar Contract)
  return (
    <div className="min-h-screen bg-[#090710] text-[#F4F0F7] flex flex-col">
      <header className="h-16 sticky top-0 z-30 bg-[#090710]/95 border-b border-white/10 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => setActiveTab('radar')}
          className="font-display text-2xl sm:text-3xl font-semibold tracking-wide text-white whitespace-nowrap shrink-0"
        >
          CUPIDON
        </button>

        {/* Zone 2: 4 Clean Single-Line Navigation Links */}
        <nav className="flex items-center gap-5 sm:gap-7 text-xs sm:text-sm">
          {(
            [
              ['radar', 'Rada 3D'],
              ['room', 'Chanm Prive'],
              ['catalog', '100 Avatar'],
              ['billing', 'Plan & Kredi'],
            ] as const
          ).map(([tabId, label]) => {
            const active = activeTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={async () => {
                  if (tabId === 'room' && !activeRoom) {
                    await handleStartPrivateRoom(getAvatarById('CUP-001'));
                  } else {
                    setActiveTab(tabId);
                  }
                }}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b ${
                  active
                    ? 'text-white border-[#FF2E7E] font-medium'
                    : 'text-[#A197B0] border-transparent hover:text-white'
                }`}
              >
                {label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action — Credits + Fast Merchant Video Trigger */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => (lowBalance ? setVideoModalOpen(true) : setActiveTab('billing'))}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              lowBalance
                ? 'bg-[#F5C451] text-[#090710] hover:bg-[#e5b33e]'
                : 'bg-[#161124] border border-white/15 text-white hover:border-[#F5C451]/60'
            }`}
          >
            {lowBalance ? (
              <PlayCircle className="w-3.5 h-3.5" />
            ) : (
              <Coins className="w-3.5 h-3.5 text-[#F5C451]" />
            )}
            <span className="font-mono-num">{userProfile.credits.toFixed(2)} kr</span>
            <span className="hidden md:inline opacity-75">
              {lowBalance ? '· Videyo +5 kr' : '· 1.55 kr/msg'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => signOut(auth)}
            aria-label="Dekonekte"
            title="Dekonekte"
            className="p-2 text-[#A197B0] hover:text-white rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="flex-1">
        {activeTab === 'radar' && (
          <RadarHomeView
            userProfile={userProfile}
            rooms={rooms}
            reports={reports}
            onStartPrivateRoom={handleStartPrivateRoom}
            onChangeRadarStatus={handleChangeRadarStatus}
            onAutonomousReportCreated={handleAutonomousReportCreated}
            onMarkReportRead={handleMarkReportRead}
            onOpenRitualEdit={() => setEditingRitual(true)}
            onOpenVideoReward={() => setVideoModalOpen(true)}
          />
        )}

        {activeTab === 'room' && activeRoom && (
          <PrivateRoom3D
            uid={user.uid}
            userProfile={userProfile}
            room={activeRoom}
            onCreditsConsumed={handleCreditsConsumed}
            onOpenVideoReward={() => setVideoModalOpen(true)}
            onOpenPlans={() => setActiveTab('billing')}
            onBackToRadar={() => setActiveTab('radar')}
          />
        )}

        {activeTab === 'room' && !activeRoom && (
          <div className="max-w-lg mx-auto py-20 px-6 text-center space-y-4">
            <h2 className="font-display text-3xl text-white">Chwazi yon Kontak 3D</h2>
            <p className="text-sm text-[#A197B0]">
              Ouvri yon chanm prive 3D depi Rada a oswa Katalòg 100 Avatar la.
            </p>
            <button
              type="button"
              onClick={() => handleStartPrivateRoom(AVATAR_CATALOG[0])}
              className="px-5 py-2.5 bg-[#FF2E7E] text-white text-sm font-medium rounded-xl"
            >
              Ouvri ak {AVATAR_CATALOG[0].displayName}
            </button>
          </div>
        )}

        {activeTab === 'catalog' && (
          <AvatarCatalogView
            currentUserAvatarId={userProfile.avatarId}
            userPlan={userProfile.plan}
            onStartPrivateRoom={handleStartPrivateRoom}
            onAdoptAvatar={handleAdoptAvatar}
            onOpenPlans={() => setActiveTab('billing')}
          />
        )}

        {activeTab === 'billing' && (
          <BillingPlansView
            userProfile={userProfile}
            transactions={transactions}
            onPlanUpgraded={handlePlanUpgraded}
            onOpenVideoReward={() => setVideoModalOpen(true)}
          />
        )}
      </main>

      <MerchantVideoModal
        open={videoModalOpen}
        onClose={() => setVideoModalOpen(false)}
        onRewardVerified={handleVideoRewardVerified}
      />
    </div>
  );
}

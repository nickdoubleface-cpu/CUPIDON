export type GenderCode = 'F' | 'M' | 'A';
export type RadarStatus = 'online' | 'autonomous' | 'private' | 'ghost';
export type ProximityLevel = 'close' | 'mid' | 'guard';
export type SubscriptionPlanId = 'free' | 'pro' | 'premium' | 'vip';
export type PaymentMethodId = 'moncash' | 'natcash' | 'card' | 'crypto';

export type HairStyleType =
  | 'locs'
  | 'coils'
  | 'waves'
  | 'bob'
  | 'updo'
  | 'fade'
  | 'ponytail'
  | 'twintails'
  | 'braids'
  | 'long_straight'
  | 'curls';

export type OutfitType =
  | 'gown'
  | 'blazer'
  | 'silk_shirt'
  | 'cyber_jacket'
  | 'corset'
  | 'coat'
  | 'drape'
  | 'couture_cape';

export interface AvatarFamily {
  id: string;
  index: number;
  name: string;
  subtitle: string;
  description: string;
  accentHex: string;
  rimHex: string;
  isVip?: boolean;
}

export interface AvatarSpec {
  id: string; // CUP-001 .. CUP-100
  number: number;
  familyId: string;
  familyName: string;
  displayName: string;
  gender: GenderCode;
  description: string;
  vibe: string;
  // 3D visual parameters
  skinHex: string;
  hairHex: string;
  outfitHex: string;
  accentHex: string;
  rimHex: string;
  hairStyle: HairStyleType;
  outfitType: OutfitType;
  hasCrownOrHalo: boolean;
  hasVisor: boolean;
  hasWings: boolean;
  isVip: boolean;
  modelUrl?: string;
  // Voice & personality defaults
  voiceId: 'Kore' | 'Zephyr' | 'Charon' | 'Fenrir' | 'Puck';
  baseSensuel: number;
  baseJaloux: number;
  baseHumour: number;
  baseTimide: number;
  // Radar simulation metadata (strictly blurred GPS zone)
  blurredZone: string;
  radarAngle: number;
  radarRadius: number;
  radarStatus: 'online' | 'autonomous' | 'private';
}

export interface PersonalityMatrix {
  sensuel: number;
  jaloux: number;
  humour: number;
  timide: number;
  communicationStyle: string;
  boundaries: string;
}

export interface UserProfileDoc {
  uid: string;
  displayName: string;
  avatarId: string;
  avatarName: string;
  familyId: string;
  sensuel: number;
  jaloux: number;
  humour: number;
  timide: number;
  communicationStyle: string;
  boundaries: string;
  aiSystemPrompt: string;
  radarVisibility: RadarStatus;
  blurredZone: string;
  plan: SubscriptionPlanId;
  credits: number;
  autonomousPaused: boolean;
  onboardingComplete: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VoiceProfile {
  tone: string;
  pace: string;
  emotion: string;
}

export interface Avatar3DAction {
  expression: string;
  gesture: string;
  proximity: ProximityLevel;
  jealousy_delta: number;
  gaze_direction: 'camera' | 'soft_left' | 'soft_right' | 'down';
  expression_intensity: number;
  breathing_rate: number;
}

export interface CupidonAiReply {
  text_reply: string;
  voice_profile: VoiceProfile;
  avatar_3d_action: Avatar3DAction;
  credits_charged: number;
  autonomous_report_note: string;
  audio_base64?: string | null;
  audio_mime?: string | null;
}

export interface PrivateRoomDoc {
  id: string;
  ownerId: string;
  contactAvatarId: string;
  contactName: string;
  contactFamily: string;
  lastEmotion: string;
  jealousyLevel: number;
  proximity: ProximityLevel;
  messageCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RoomMessageDoc {
  id: string;
  ownerId: string;
  roomId: string;
  sender: 'user' | 'avatar';
  text: string;
  voiceTone: string;
  voicePace: string;
  voiceEmotion: string;
  expression: string;
  gesture: string;
  proximity: ProximityLevel;
  jealousyDelta: number;
  creditsCharged: number;
  autonomousReportNote: string;
  audioBase64?: string | null;
  createdAt?: unknown;
}

export interface AutonomousReportDoc {
  id: string;
  ownerId: string;
  contactAvatarId: string;
  contactName: string;
  peakEmotion: string;
  summary: string;
  recommendedAction: string;
  creditsUsed: number;
  read: boolean;
  createdAt?: unknown;
}

export interface CreditTransactionDoc {
  id: string;
  ownerId: string;
  type: 'message' | 'video_reward' | 'subscription' | 'autonomous';
  amount: number;
  description: string;
  paymentMethod: string;
  currencyAmount: string;
  verified: boolean;
  createdAt?: unknown;
}

export interface DiscoveryMatch {
  avatar: AvatarSpec;
  compatibility: number;
  connectionReason: string;
  sharedTraits: string[];
  verified: boolean;
  online: boolean;
}

export interface SubscriptionPlanSpec {
  id: SubscriptionPlanId;
  name: string;
  priceUsd: number;
  creditsPerMonth: number;
  approxMessages: number;
  tagline: string;
  perks: string[];
  featured?: boolean;
}

export const MESSAGE_COST_TEXT = 0.05;
export const MESSAGE_COST_TTS = 0.5;
export const MESSAGE_COST_3D = 1.0;
export const MESSAGE_COST_TOTAL = 1.55;
export const VIDEO_REWARD_CREDITS = 5.0;
export const HTG_PER_USD = 132;

export const SUBSCRIPTION_PLANS: SubscriptionPlanSpec[] = [
  {
    id: 'free',
    name: 'Free',
    priceUsd: 0,
    creditsPerMonth: 100,
    approxMessages: 64,
    tagline: 'Pou dekouvri mond 3D a ak premye rankont prive ou yo',
    perks: [
      '100 kr / mwa (~64 mesaj 3-kouch)',
      'Aksè Rada 3D ak zòn GPS floute',
      'Videyo Machann (+5.00 kr chak fwa)',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    priceUsd: 25,
    creditsPerMonth: 1000,
    approxMessages: 645,
    tagline: 'Konvèsasyon vwa + 3D san koupe ak Mòd Otonòm aktif',
    perks: [
      '1,000 kr / mwa (~645 mesaj 3-kouch)',
      'Mòd Otonòm ak rapò estriktire lè w konekte',
      'Priyorite sou vwa TTS emosyonèl',
    ],
  },
  {
    id: 'premium',
    name: 'Premium',
    priceUsd: 79,
    creditsPerMonth: 3800,
    approxMessages: 2451,
    tagline: 'Eksperyans entans pou kontak miltip ak aksè Haute Couture',
    perks: [
      '3,800 kr / mwa (~2,451 mesaj 3-kouch)',
      'Tout 90 avatar estanda + sèn limyè sinema',
      'Rapò emosyonèl detaye & kontwòl jalouzi',
    ],
    featured: true,
  },
  {
    id: 'vip',
    name: 'VIP Légende',
    priceUsd: 199.99,
    creditsPerMonth: 10500,
    approxMessages: 6774,
    tagline: 'Aksè total nan seri Légende VIP (CUP-091 a CUP-100)',
    perks: [
      '10,500 kr / mwa (~6,774 mesaj 3-kouch)',
      'Debloke 10 Ikòn Légende VIP ak patikil lò',
      'Priyorite Rada Lò & chanm prive ultra-wo',
    ],
  },
];

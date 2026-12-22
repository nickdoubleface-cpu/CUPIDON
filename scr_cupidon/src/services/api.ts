import { auth } from '../firebase';
import { isValidAvatarSpec } from '../data/avatars';
import type {
  AvatarSpec,
  CupidonAiReply,
  PaymentMethodId,
  RadarStatus,
  SubscriptionPlanId,
  UserProfileDoc,
} from '../types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '');

async function authorizedFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const user = auth.currentUser;
  if (!user) throw new Error('Ou dwe konekte pou kontinye.');
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  const requestUrl = input instanceof Request ? input.url : input.toString();
  const target = API_BASE_URL ? new URL(requestUrl, `${API_BASE_URL}/`) : input;
  return fetch(target, { ...init, headers });
}

export async function compileSoulApi(payload: {
  displayName: string;
  avatarId: string;
  radarVisibility: RadarStatus;
}): Promise<{
  ai_system_prompt: string;
  personality_matrix: {
    sensuel: number;
    jaloux: number;
    humour: number;
    timide: number;
    communicationStyle: string;
    boundaries: string;
  };
  radar_visibility: RadarStatus;
}> {
  const res = await authorizedFetch('/api/cupidon/compile-soul', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erè nan konpilasyon pèsonalite a.');
  return data;
}

export async function sendPrivateMessageApi(payload: {
  userMessage: string;
  credits: number;
  contactAvatar: AvatarSpec;
  userProfile: UserProfileDoc;
  history: { sender: string; text: string }[];
  currentJealousy: number;
  generateVoice?: boolean;
}): Promise<CupidonAiReply> {
  const res = await authorizedFetch('/api/cupidon/message', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.message || data.error || 'Erè mesaj CUPIDON.') as Error & {
      code?: string;
      status?: number;
    };
    err.code = data.error;
    err.status = res.status;
    throw err;
  }
  return data as CupidonAiReply;
}

export async function triggerAutonomousReportApi(payload: {
  credits: number;
  userProfile: UserProfileDoc;
  targetAvatar: AvatarSpec;
}): Promise<{
  contactAvatarId: string;
  contactName: string;
  peakEmotion: string;
  summary: string;
  recommendedAction: string;
  creditsUsed: number;
}> {
  const res = await authorizedFetch('/api/cupidon/autonomous-report', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.message || data.error || 'Erè Mòd Otonòm.') as Error & {
      code?: string;
      status?: number;
    };
    err.code = data.error;
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function startMerchantVideoApi(sponsorId: string): Promise<{
  sessionId: string;
  sponsorId: string;
  durationSec: number;
  rewardCredits: number;
}> {
  const res = await authorizedFetch('/api/cupidon/video/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sponsorId }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erè demaraj videyo machann.');
  return data;
}

export async function verifyMerchantVideoApi(
  sessionId: string,
  watched_percent: number,
): Promise<{
  reward_credits: number;
  watched_percent: number;
  server_verified: boolean;
  verification_code?: string;
  reason?: string;
}> {
  const res = await authorizedFetch('/api/cupidon/video/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, watched_percent }),
  });
  return res.json();
}

export async function checkoutPlanApi(payload: {
  planId: SubscriptionPlanId;
  paymentMethod: PaymentMethodId;
  phoneOrWallet: string;
}): Promise<{
  verified: boolean;
  planId: SubscriptionPlanId;
  planName: string;
  creditsGranted: number;
  priceUsd: number;
  priceHtg: number;
  currencyDisplay: string;
  paymentMethod: string;
  reference: string;
}> {
  const res = await authorizedFetch('/api/cupidon/payment/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erè peman.');
  return data;
}

export async function rankDiscoveryApi(payload: {
  userProfile: UserProfileDoc;
  candidates: AvatarSpec[];
  familyId?: string;
  gender?: 'F' | 'M' | 'A';
}): Promise<{ matches: import('../types').DiscoveryMatch[] }> {
  const res = await authorizedFetch('/api/cupidon/discovery/rank', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erè nan dekouvèt kontak yo.');
  return data;
}

export async function blockDiscoveryProfileApi(payload: {
  targetAvatarId: string;
  reason: string;
  details?: string;
}): Promise<{ blocked: boolean; reportId: string; expiresAt: string }> {
  const res = await authorizedFetch('/api/cupidon/discovery/block', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erè pandan kontwòl sekirite a.');
  return data;
}

export async function loadAvatarCatalogApi(): Promise<AvatarSpec[]> {
  const res = await authorizedFetch('/api/cupidon/avatar-catalog');
  const data = (await res.json()) as { avatars?: unknown };
  if (!res.ok) throw new Error('Pa t kapab chaje katalòg avatar la.');
  if (!Array.isArray(data.avatars) || !data.avatars.every((avatar) => isValidAvatarSpec(avatar))) {
    throw new Error('Sèvè a voye yon katalòg avatar ki pa valab.');
  }
  return data.avatars;
}

export async function saveAvatarCatalogApi(avatar: AvatarSpec): Promise<AvatarSpec> {
  const res = await authorizedFetch(
    `/api/admin/avatar-catalog/${encodeURIComponent(avatar.id)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(avatar),
    },
  );
  const data = (await res.json()) as { avatar?: unknown; error?: string };
  if (!res.ok) throw new Error(data.error || 'Sèvè a pa t kapab sove avatar la.');
  if (!isValidAvatarSpec(data.avatar, avatar.id)) {
    throw new Error('Sèvè a voye yon konfigirasyon avatar ki pa valab.');
  }
  return data.avatar;
}

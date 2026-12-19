import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AutonomousReportDoc,
  CreditTransactionDoc,
  PrivateRoomDoc,
  ProximityLevel,
  RadarStatus,
  RoomMessageDoc,
  SubscriptionPlanId,
  UserProfileDoc,
} from '../types';

function clampNum(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Number.isFinite(v) ? v : min));
}

function safeStr(v: string, maxLen: number): string {
  return String(v || '').trim().slice(0, maxLen);
}

export async function getUserProfile(uid: string): Promise<UserProfileDoc | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfileDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createOrSaveOnboardingProfile(
  uid: string,
  payload: Omit<UserProfileDoc, 'uid' | 'createdAt' | 'updatedAt'>,
  existsAlready: boolean,
): Promise<void> {
  const path = `users/${uid}`;
  const cleanAvatarId = /^CUP-(0[0-9]{2}|100)$/.test(payload.avatarId)
    ? payload.avatarId
    : 'CUP-001';

  try {
    if (!existsAlready) {
      await setDoc(doc(db, 'users', uid), {
        uid: safeStr(uid, 128),
        displayName: safeStr(payload.displayName || 'Mèt CUPIDON', 80),
        avatarId: cleanAvatarId,
        avatarName: safeStr(payload.avatarName, 80),
        familyId: safeStr(payload.familyId, 40),
        sensuel: clampNum(payload.sensuel, 0, 100),
        jaloux: clampNum(payload.jaloux, 0, 100),
        humour: clampNum(payload.humour, 0, 100),
        timide: clampNum(payload.timide, 0, 100),
        communicationStyle: safeStr(payload.communicationStyle, 60),
        boundaries: safeStr(payload.boundaries, 280),
        aiSystemPrompt: safeStr(payload.aiSystemPrompt, 3000),
        radarVisibility: payload.radarVisibility,
        blurredZone: safeStr(payload.blurredZone || 'Zòn Pétion-Ville · ~2.1 km', 80),
        plan: payload.plan,
        credits: clampNum(Number(payload.credits.toFixed(2)), 0, 500000),
        autonomousPaused: Boolean(payload.autonomousPaused),
        onboardingComplete: Boolean(payload.onboardingComplete),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', uid), {
        displayName: safeStr(payload.displayName || 'Mèt CUPIDON', 80),
        avatarId: cleanAvatarId,
        avatarName: safeStr(payload.avatarName, 80),
        familyId: safeStr(payload.familyId, 40),
        sensuel: clampNum(payload.sensuel, 0, 100),
        jaloux: clampNum(payload.jaloux, 0, 100),
        humour: clampNum(payload.humour, 0, 100),
        timide: clampNum(payload.timide, 0, 100),
        communicationStyle: safeStr(payload.communicationStyle, 60),
        boundaries: safeStr(payload.boundaries, 280),
        aiSystemPrompt: safeStr(payload.aiSystemPrompt, 3000),
        radarVisibility: payload.radarVisibility,
        blurredZone: safeStr(payload.blurredZone || 'Zòn Pétion-Ville · ~2.1 km', 80),
        onboardingComplete: Boolean(payload.onboardingComplete),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existsAlready ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updateUserCreditsAndMode(
  uid: string,
  newCredits: number,
  autonomousPaused: boolean,
  radarVisibility?: RadarStatus,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const patch: Record<string, unknown> = {
      credits: clampNum(Number(newCredits.toFixed(2)), 0, 500000),
      autonomousPaused: Boolean(autonomousPaused),
      updatedAt: serverTimestamp(),
    };
    if (radarVisibility) {
      patch.radarVisibility = radarVisibility;
    }
    await updateDoc(doc(db, 'users', uid), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserPlanAndCredits(
  uid: string,
  plan: SubscriptionPlanId,
  newCredits: number,
  autonomousPaused: boolean,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      plan,
      credits: clampNum(Number(newCredits.toFixed(2)), 0, 500000),
      autonomousPaused: Boolean(autonomousPaused),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserRadarVisibility(
  uid: string,
  radarVisibility: RadarStatus,
  autonomousPaused: boolean,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      radarVisibility,
      autonomousPaused: Boolean(autonomousPaused),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function tsMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds) * 1000;
  }
  return 0;
}

export async function listPrivateRooms(uid: string): Promise<PrivateRoomDoc[]> {
  const path = `users/${uid}/rooms`;
  try {
    const q = query(
      collection(db, 'users', uid, 'rooms'),
      where('ownerId', '==', uid),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PrivateRoomDoc, 'id'>) }))
      .sort((a, b) => tsMillis(b.updatedAt) - tsMillis(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getOrCreatePrivateRoom(
  uid: string,
  contactAvatarId: string,
  contactName: string,
  contactFamily: string,
): Promise<PrivateRoomDoc> {
  const roomId = `room_${contactAvatarId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  const path = `users/${uid}/rooms/${roomId}`;
  try {
    const ref = doc(db, 'users', uid, 'rooms', roomId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<PrivateRoomDoc, 'id'>) };
    }
    const roomData = {
      ownerId: safeStr(uid, 128),
      contactAvatarId,
      contactName: safeStr(contactName, 80),
      contactFamily: safeStr(contactFamily, 60),
      lastEmotion: 'kalm',
      jealousyLevel: 15,
      proximity: 'mid' as ProximityLevel,
      messageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, roomData);
    return { id: roomId, ...roomData };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateRoomEmotionalState(
  uid: string,
  roomId: string,
  lastEmotion: string,
  jealousyLevel: number,
  proximity: ProximityLevel,
  messageCount: number,
): Promise<void> {
  const path = `users/${uid}/rooms/${roomId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'rooms', roomId), {
      lastEmotion: safeStr(lastEmotion, 40),
      jealousyLevel: clampNum(Math.round(jealousyLevel), 0, 100),
      proximity,
      messageCount: clampNum(messageCount, 0, 100000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listRoomMessages(uid: string, roomId: string): Promise<RoomMessageDoc[]> {
  const path = `users/${uid}/rooms/${roomId}/messages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'rooms', roomId, 'messages'),
      where('ownerId', '==', uid),
      limit(60),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<RoomMessageDoc, 'id'>) }))
      .sort((a, b) => tsMillis(a.createdAt) - tsMillis(b.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function appendRoomMessage(
  uid: string,
  roomId: string,
  msg: Omit<RoomMessageDoc, 'id' | 'ownerId' | 'roomId' | 'createdAt' | 'audioBase64'>,
): Promise<string> {
  const path = `users/${uid}/rooms/${roomId}/messages`;
  try {
    const docRef = await addDoc(collection(db, 'users', uid, 'rooms', roomId, 'messages'), {
      ownerId: safeStr(uid, 128),
      roomId: safeStr(roomId, 128),
      sender: msg.sender,
      text: safeStr(msg.text, 2000),
      voiceTone: safeStr(msg.voiceTone, 60),
      voicePace: safeStr(msg.voicePace, 40),
      voiceEmotion: safeStr(msg.voiceEmotion, 40),
      expression: safeStr(msg.expression, 40),
      gesture: safeStr(msg.gesture, 40),
      proximity: msg.proximity,
      jealousyDelta: clampNum(msg.jealousyDelta, -50, 50),
      creditsCharged: clampNum(Number(msg.creditsCharged.toFixed(2)), 0, 50),
      autonomousReportNote: safeStr(msg.autonomousReportNote, 500),
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listAutonomousReports(uid: string): Promise<AutonomousReportDoc[]> {
  const path = `users/${uid}/reports`;
  try {
    const q = query(
      collection(db, 'users', uid, 'reports'),
      where('ownerId', '==', uid),
      limit(20),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AutonomousReportDoc, 'id'>) }))
      .sort((a, b) => tsMillis(b.createdAt) - tsMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addAutonomousReport(
  uid: string,
  report: Omit<AutonomousReportDoc, 'id' | 'ownerId' | 'createdAt'>,
): Promise<AutonomousReportDoc> {
  const path = `users/${uid}/reports`;
  try {
    const payload = {
      ownerId: safeStr(uid, 128),
      contactAvatarId: report.contactAvatarId,
      contactName: safeStr(report.contactName, 80),
      peakEmotion: safeStr(report.peakEmotion, 40),
      summary: safeStr(report.summary, 1000),
      recommendedAction: safeStr(report.recommendedAction, 400),
      creditsUsed: clampNum(Number(report.creditsUsed.toFixed(2)), 0, 100),
      read: Boolean(report.read),
      createdAt: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, 'users', uid, 'reports'), payload);
    return { id: ref.id, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markReportRead(uid: string, reportId: string): Promise<void> {
  const path = `users/${uid}/reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'reports', reportId), {
      read: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listTransactions(uid: string): Promise<CreditTransactionDoc[]> {
  const path = `users/${uid}/transactions`;
  try {
    const q = query(
      collection(db, 'users', uid, 'transactions'),
      where('ownerId', '==', uid),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<CreditTransactionDoc, 'id'>) }))
      .sort((a, b) => tsMillis(b.createdAt) - tsMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function recordTransaction(
  uid: string,
  tx: Omit<CreditTransactionDoc, 'id' | 'ownerId' | 'createdAt'>,
): Promise<CreditTransactionDoc> {
  const path = `users/${uid}/transactions`;
  try {
    const payload = {
      ownerId: safeStr(uid, 128),
      type: tx.type,
      amount: clampNum(Number(tx.amount.toFixed(2)), -50000, 50000),
      description: safeStr(tx.description, 200),
      paymentMethod: safeStr(tx.paymentMethod, 40),
      currencyAmount: safeStr(tx.currencyAmount, 60),
      verified: Boolean(tx.verified),
      createdAt: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, 'users', uid, 'transactions'), payload);
    return { id: ref.id, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

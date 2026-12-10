import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';
import { DEMO_CARDS } from '../data/demoCards';
import type { ActivityLog, BirthdayCard, CardDraft, UserProfile } from '../types/wishcraft';
import { generateSlug, isValidSlug, sanitizeText } from '../utils/wishcraftLogic';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { deleteCardPhoto } from './storage';

async function logActivity(
  actorUid: string,
  actorEmail: string,
  action: ActivityLog['action'],
  targetId: string,
  targetLabel: string,
): Promise<void> {
  const id = uuidv4();
  const path = `activityLogs/${id}`;
  try {
    await setDoc(doc(db, 'activityLogs', id), {
      id,
      actorUid,
      actorEmail: sanitizeText(actorEmail || 'unknown@wishcraft.app', 160),
      action,
      targetId: sanitizeText(targetId, 128),
      targetLabel: sanitizeText(targetLabel, 160),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    // Do not block primary user workflow if audit log write fails, but surface in console
    console.warn('Activity log skipped:', path, err);
  }
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const displayName = sanitizeText(
      user.displayName || user.email?.split('@')[0] || 'Creator',
      80,
    );
    const email = sanitizeText(user.email || 'user@wishcraft.app', 160);
    const payload: Record<string, unknown> = {
      uid: user.uid,
      displayName: displayName || 'Creator',
      email,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (user.photoURL) {
      payload.profileImage = sanitizeText(user.photoURL, 500);
    }

    await setDoc(ref, payload);
    await logActivity(user.uid, email, 'user_registered', user.uid, displayName || email);
    return {
      uid: user.uid,
      displayName: displayName || 'Creator',
      email,
      profileImage: user.photoURL || undefined,
      status: 'active',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserDisplayName(uid: string, displayName: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: sanitizeText(displayName, 80) || 'Creator',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function listUserCards(ownerUid: string): Promise<BirthdayCard[]> {
  const path = 'birthdayCards';
  try {
    const q = query(
      collection(db, path),
      where('ownerUid', '==', ownerUid),
      limit(50),
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => d.data() as BirthdayCard);
    return items.sort((a, b) => {
      const ta = (a.updatedAt as { seconds?: number })?.seconds ?? 0;
      const tb = (b.updatedAt as { seconds?: number })?.seconds ?? 0;
      return tb - ta;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function getCardById(cardId: string): Promise<BirthdayCard | null> {
  const path = `birthdayCards/${cardId}`;
  try {
    const snap = await getDoc(doc(db, 'birthdayCards', cardId));
    return snap.exists() ? (snap.data() as BirthdayCard) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function getPublishedCardBySlug(slug: string): Promise<BirthdayCard | null> {
  const normalized = slug.trim().toLowerCase();
  if (DEMO_CARDS[normalized]) {
    return DEMO_CARDS[normalized];
  }

  const path = 'birthdayCards';
  try {
    const q = query(
      collection(db, path),
      where('slug', '==', normalized),
      where('published', '==', true),
      limit(1),
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs[0].data() as BirthdayCard;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

async function hashPasswordOnServer(password: string): Promise<string> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error('Authentication required to secure card password.');
  const res = await fetch('/api/cards/hash-password', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ password }),
  });
  const data = (await res.json()) as { passwordHash?: string; error?: string };
  if (!res.ok || !data.passwordHash) {
    throw new Error(data.error || 'Could not secure password.');
  }
  return data.passwordHash;
}

export async function saveCard(
  ownerUid: string,
  ownerEmail: string,
  draft: CardDraft,
  existingId?: string,
): Promise<BirthdayCard> {
  const cardId = existingId || draft.id || uuidv4();
  const path = `birthdayCards/${cardId}`;

  let passwordHash = draft.passwordHash || '';
  let hasPassword = draft.hasPassword;

  if (draft.passwordPlain.trim()) {
    passwordHash = await hashPasswordOnServer(draft.passwordPlain.trim());
    hasPassword = true;
  } else if (!hasPassword) {
    passwordHash = '';
  }

  const safeSlug = isValidSlug(draft.slug)
    ? draft.slug
    : generateSlug(draft.recipientName || 'birthday');

  const cleanPhotos = draft.photos.slice(0, 15).map((p) => ({
    id: sanitizeText(p.id || uuidv4(), 128),
    url: sanitizeText(p.url, 2000),
    storagePath: sanitizeText(p.storagePath || '', 300),
    caption: sanitizeText(p.caption || '', 200),
  }));

  const basePayload = {
    slug: safeSlug,
    recipientName: sanitizeText(draft.recipientName, 80) || 'Friend',
    senderName: sanitizeText(draft.senderName, 80) || 'Someone Special',
    relationship: sanitizeText(draft.relationship, 60) || 'Friend',
    birthdayDate: sanitizeText(draft.birthdayDate, 32),
    introText: sanitizeText(draft.introText, 500),
    themeId: draft.themeId,
    wishes: sanitizeText(draft.wishes, 2000),
    letter: sanitizeText(draft.letter, 6000),
    memoriesText: sanitizeText(draft.memoriesText, 2000),
    photos: cleanPhotos,
    musicId: sanitizeText(draft.musicId || 'midnight-chimes', 60),
    customization: {
      backgroundStyle: sanitizeText(draft.customization.backgroundStyle || 'nebula', 40),
      accentColor: sanitizeText(draft.customization.accentColor || '#8B5CF6', 24),
      animationIntensity: draft.customization.animationIntensity || 'balanced',
      showCountdown: Boolean(draft.customization.showCountdown),
    },
    published: Boolean(draft.published),
    hasPassword,
    passwordHash,
    expiresAt: sanitizeText(draft.expiresAt || '', 40),
    updatedAt: serverTimestamp(),
  };

  try {
    const docRef = doc(db, 'birthdayCards', cardId);
    const existingSnap = existingId ? await getDoc(docRef) : null;

    if (existingSnap && existingSnap.exists()) {
      await updateDoc(docRef, basePayload);
      await logActivity(
        ownerUid,
        ownerEmail,
        basePayload.published ? 'card_published' : 'card_updated',
        cardId,
        `${basePayload.recipientName} (${safeSlug})`,
      );
    } else {
      await setDoc(docRef, {
        id: cardId,
        ownerUid,
        ...basePayload,
        createdAt: serverTimestamp(),
      });
      await logActivity(
        ownerUid,
        ownerEmail,
        basePayload.published ? 'card_published' : 'card_created',
        cardId,
        `${basePayload.recipientName} (${safeSlug})`,
      );
    }

    return {
      id: cardId,
      ownerUid,
      ...basePayload,
      customization: {
        ...basePayload.customization,
        backgroundStyle: draft.customization.backgroundStyle,
      },
    };
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function toggleCardPublished(card: BirthdayCard, actorEmail: string): Promise<boolean> {
  const path = `birthdayCards/${card.id}`;
  const nextPublished = !card.published;
  try {
    await updateDoc(doc(db, 'birthdayCards', card.id), {
      published: nextPublished,
      updatedAt: serverTimestamp(),
    });
    await logActivity(
      card.ownerUid,
      actorEmail,
      nextPublished ? 'card_published' : 'card_unpublished',
      card.id,
      `${card.recipientName} (${card.slug})`,
    );
    return nextPublished;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCard(card: BirthdayCard, actorUid: string, actorEmail: string): Promise<void> {
  const path = `birthdayCards/${card.id}`;
  try {
    for (const photo of card.photos) {
      if (photo.storagePath) {
        await deleteCardPhoto(photo.storagePath);
      }
    }
    await deleteDoc(doc(db, 'birthdayCards', card.id));
    await logActivity(
      actorUid,
      actorEmail,
      'card_deleted',
      card.id,
      `${card.recipientName} (${card.slug})`,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Admin operations (protected by firestore.rules isAdmin() + server /api/admin/verify)
export async function adminListUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function adminListCards(): Promise<BirthdayCard[]> {
  const path = 'birthdayCards';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as BirthdayCard);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function adminListActivity(): Promise<ActivityLog[]> {
  const path = 'activityLogs';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ActivityLog);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function adminSetUserStatus(
  targetUser: UserProfile,
  status: 'active' | 'suspended',
  actorUid: string,
  actorEmail: string,
): Promise<void> {
  const path = `users/${targetUser.uid}`;
  try {
    await updateDoc(doc(db, 'users', targetUser.uid), {
      status,
      updatedAt: serverTimestamp(),
    });
    await logActivity(
      actorUid,
      actorEmail,
      'user_status_changed',
      targetUser.uid,
      `${targetUser.email} -> ${status}`,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

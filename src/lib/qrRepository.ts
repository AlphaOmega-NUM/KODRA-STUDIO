import { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { normalizeUrl } from './queue';
import { AuthProviderType, QrItem } from './types';

// Exact schema constraints synchronized with firebase-blueprint.json & firestore.rules
export const MAX_UID_LENGTH = 128;
export const MAX_DISPLAY_NAME_LENGTH = 100;
export const MAX_EMAIL_LENGTH = 160;
export const MAX_URL_LENGTH = 2048;
export const MAX_LABEL_LENGTH = 80;
export const MAX_LINKS_QUERY = 36;
export const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const HTTP_URL_PATTERN = /^https?:\/\/.+/;

const inFlightProfileSyncs = new Map<string, Promise<void>>();

function toSafeDocId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, MAX_UID_LENGTH);
  return cleaned || `qr_${Date.now()}`;
}

function sanitizeDisplayName(rawName: string | null | undefined, email: string): string {
  const fallback = email.split('@')[0] || 'KODRA User';
  const trimmed = (rawName || fallback).trim().slice(0, MAX_DISPLAY_NAME_LENGTH);
  return trimmed.length >= 1 ? trimmed : 'KODRA User';
}

function sanitizeEmail(rawEmail: string): string {
  return rawEmail.trim().slice(0, MAX_EMAIL_LENGTH);
}

function sanitizeUrlForFirestore(rawUrl: string): string | null {
  const normalized = normalizeUrl(rawUrl) || rawUrl.trim();
  if (
    normalized.length < 8 ||
    normalized.length > MAX_URL_LENGTH ||
    !HTTP_URL_PATTERN.test(normalized)
  ) {
    return null;
  }
  return normalized;
}

function sanitizeLabel(rawLabel: string): string {
  return rawLabel.trim().slice(0, MAX_LABEL_LENGTH);
}

function resolveProvider(user: FirebaseUser): AuthProviderType {
  return user.providerData.some((p) => p.providerId === 'google.com')
    ? 'google'
    : 'password';
}

export async function ensureUserProfile(user: FirebaseUser): Promise<void> {
  if (!user.emailVerified || !user.email) {
    return;
  }

  const uid = user.uid;
  if (!SAFE_ID_PATTERN.test(uid) || uid.length > MAX_UID_LENGTH) {
    return;
  }

  // Deduplicate overlapping calls from onAuthStateChanged and signInWithGoogle/signInWithEmail.
  const existingPromise = inFlightProfileSyncs.get(uid);
  if (existingPromise) {
    return existingPromise;
  }

  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  const task = (async () => {
    let opType: OperationType = OperationType.WRITE;
    try {
      // Ensure Firestore receives the latest verified Auth token immediately after popup sign-in.
      await user.getIdToken();
      const displayName = sanitizeDisplayName(user.displayName, user.email || '');
      const email = sanitizeEmail(user.email || '');

      await runTransaction(db, async (tx) => {
        opType = OperationType.GET;
        const snap = await tx.get(ref);

        if (!snap.exists()) {
          opType = OperationType.CREATE;
          tx.set(ref, {
            uid,
            displayName,
            email,
            provider: resolveProvider(user),
            plan: 'free',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          return;
        }

        const existing = snap.data();
        if (existing.displayName !== displayName || existing.email !== email) {
          opType = OperationType.UPDATE;
          tx.update(ref, {
            displayName,
            email,
            updatedAt: serverTimestamp(),
          });
        }
      });
    } catch (error) {
      handleFirestoreError(error, opType, path);
    } finally {
      inFlightProfileSyncs.delete(uid);
    }
  })();

  inFlightProfileSyncs.set(uid, task);
  return task;
}

export async function loadUserQrLinks(uid: string): Promise<QrItem[]> {
  if (!SAFE_ID_PATTERN.test(uid) || uid.length > MAX_UID_LENGTH) {
    return [];
  }

  const path = `users/${uid}/qrLinks`;
  try {
    const q = query(
      collection(db, 'users', uid, 'qrLinks'),
      where('ownerId', '==', uid),
      limit(MAX_LINKS_QUERY)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        url: typeof data.url === 'string' ? data.url : 'https://kodra.io',
        label: typeof data.label === 'string' ? data.label : '',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserQrLink(uid: string, item: QrItem): Promise<void> {
  const safeUrl = sanitizeUrlForFirestore(item.url);
  if (!safeUrl || !SAFE_ID_PATTERN.test(uid)) return;

  const linkId = toSafeDocId(item.id);
  const label = sanitizeLabel(item.label);
  const path = `users/${uid}/qrLinks/${linkId}`;
  const ref = doc(db, 'users', uid, 'qrLinks', linkId);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const current = snap.data();
      if (current.url === safeUrl && current.label === label) {
        return; // Skip no-op write to preserve Firestore quota
      }
      await updateDoc(ref, {
        url: safeUrl,
        label,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        url: safeUrl,
        label,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserQrLink(uid: string, linkId: string): Promise<void> {
  if (!SAFE_ID_PATTERN.test(uid)) return;
  const safeLinkId = toSafeDocId(linkId);
  const path = `users/${uid}/qrLinks/${safeLinkId}`;

  try {
    await deleteDoc(doc(db, 'users', uid, 'qrLinks', safeLinkId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function replaceUserQrLinksBatch(
  uid: string,
  nextItems: QrItem[],
  previousIds: string[]
): Promise<void> {
  if (!SAFE_ID_PATTERN.test(uid)) return;

  const path = `users/${uid}/qrLinks`;
  try {
    const bounded = nextItems.slice(0, MAX_LINKS_QUERY);
    const existingSnap = await getDocs(
      query(
        collection(db, 'users', uid, 'qrLinks'),
        where('ownerId', '==', uid),
        limit(MAX_LINKS_QUERY)
      )
    );
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const batch = writeBatch(db);
    const keptIds = new Set<string>();

    for (const item of bounded) {
      const safeUrl = sanitizeUrlForFirestore(item.url);
      if (!safeUrl) continue;
      const safeId = toSafeDocId(item.id);
      keptIds.add(safeId);
      const ref = doc(db, 'users', uid, 'qrLinks', safeId);
      if (existingIds.has(safeId)) {
        batch.update(ref, {
          url: safeUrl,
          label: sanitizeLabel(item.label),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(ref, {
          ownerId: uid,
          url: safeUrl,
          label: sanitizeLabel(item.label),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    for (const oldId of [...previousIds, ...existingIds]) {
      const safeOldId = toSafeDocId(oldId);
      if (!keptIds.has(safeOldId) && existingIds.has(safeOldId)) {
        batch.delete(doc(db, 'users', uid, 'qrLinks', safeOldId));
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

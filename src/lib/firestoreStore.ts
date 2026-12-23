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
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  BLUEPRINT_LIMITS,
  clampNumber,
  normalizeAudioFormat,
  normalizeRepeatMode,
  sanitizeId,
  sanitizeText,
} from './validation';
import type {
  AudioFormat,
  ConnectedServiceDoc,
  LinkedAccountDoc,
  ListeningHistoryEntry,
  MusicAuthDoc,
  MusicAuthSummary,
  MyLuLabAccount,
  NavidromeSong,
  PinnedItem,
  PlayerPreferences,
  RepeatMode,
} from '../types/music';

export const ADMIN_EMAIL = 'higarretthere@gmail.com';
export const CODY_EMAIL = 'reynoldsc17@gmail.com';

export const DEFAULT_PREFERENCES = {
  volume: 0.8,
  muted: false,
  shuffle: false,
  repeatMode: 'off' as RepeatMode,
  maxBitRate: 320,
  format: 'raw' as AudioFormat,
  scrobbleEnabled: true,
};

export function resolveAssignedLibrary(email: string | null | undefined, existing?: string): string {
  const normalized = (email || '').trim().toLowerCase();
  if (normalized === CODY_EMAIL) {
    return existing?.trim() || "Cody's Music Library";
  }
  if (existing?.trim() && existing.trim() !== "Cody's Music Library") {
    return existing.trim();
  }
  return 'Music Library';
}

export function toMusicAuthSummary(authDoc: MusicAuthDoc | null): MusicAuthSummary | null {
  if (!authDoc) return null;
  return {
    ownerId: authDoc.ownerId,
    serverUrl: authDoc.serverUrl,
    serverHost: authDoc.serverHost,
    username: authDoc.username,
    assignedLibrary: authDoc.assignedLibrary,
    source: authDoc.source,
    hasPassword: Boolean(authDoc.password),
  };
}

export async function loadMyLuLabAccount(uid: string): Promise<MyLuLabAccount | null> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}`;
  try {
    const snap = await getDoc(doc(db, 'users', safeUid));
    if (!snap.exists()) return null;
    return snap.data() as MyLuLabAccount;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function loadMusicAuth(uid: string): Promise<MusicAuthDoc | null> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}/private/musicAuth`;
  try {
    const snap = await getDoc(doc(db, 'users', safeUid, 'private', 'musicAuth'));
    if (!snap.exists()) return null;
    return snap.data() as MusicAuthDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveMusicAuth(
  uid: string,
  input: {
    serverUrl: string;
    serverHost: string;
    username: string;
    password: string;
    assignedLibrary: string;
    source: 'provisioned' | 'linked';
  }
): Promise<MusicAuthSummary> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}/private/musicAuth`;
  const ref = doc(db, 'users', safeUid, 'private', 'musicAuth');

  const safeFields = {
    ownerId: safeUid,
    serverUrl: sanitizeText(input.serverUrl, 256),
    serverHost: sanitizeText(input.serverHost, 160),
    username: sanitizeText(input.username, 80),
    password: input.password.slice(0, 200),
    assignedLibrary: sanitizeText(input.assignedLibrary, 80),
    source: input.source,
  };

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ...safeFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        serverUrl: safeFields.serverUrl,
        serverHost: safeFields.serverHost,
        username: safeFields.username,
        password: safeFields.password,
        assignedLibrary: safeFields.assignedLibrary,
        source: safeFields.source,
        updatedAt: serverTimestamp(),
      });
    }
    return {
      ownerId: safeFields.ownerId,
      serverUrl: safeFields.serverUrl,
      serverHost: safeFields.serverHost,
      username: safeFields.username,
      assignedLibrary: safeFields.assignedLibrary,
      source: safeFields.source,
      hasPassword: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMusicAuth(uid: string): Promise<void> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}/private/musicAuth`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'private', 'musicAuth'));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadMusicService(uid: string): Promise<ConnectedServiceDoc | null> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}/services/music`;
  try {
    const snap = await getDoc(doc(db, 'users', safeUid, 'services', 'music'));
    if (!snap.exists()) return null;
    return snap.data() as ConnectedServiceDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function upsertMusicService(
  uid: string,
  updates: Partial<Pick<ConnectedServiceDoc, 'enabled' | 'syncData' | 'notifications' | 'lastUsedLabel'>>
): Promise<ConnectedServiceDoc> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}/services/music`;
  const ref = doc(db, 'users', safeUid, 'services', 'music');

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const next = {
        ownerId: safeUid,
        serviceKey: 'music' as const,
        enabled: updates.enabled ?? true,
        syncData: updates.syncData ?? true,
        notifications: updates.notifications ?? true,
        lastUsedLabel: sanitizeText(updates.lastUsedLabel || 'Active in Luna Lab Music', 64),
      };
      await setDoc(ref, {
        ...next,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return next;
    }

    const existing = snap.data() as ConnectedServiceDoc;
    const next = {
      enabled: updates.enabled ?? existing.enabled,
      syncData: updates.syncData ?? existing.syncData,
      notifications: updates.notifications ?? existing.notifications,
      lastUsedLabel: sanitizeText(updates.lastUsedLabel ?? existing.lastUsedLabel, 64),
    };
    await updateDoc(ref, {
      ...next,
      updatedAt: serverTimestamp(),
    });
    return { ...existing, ...next };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadLinkedAccounts(uid: string): Promise<LinkedAccountDoc[]> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}/linkedAccounts`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'linkedAccounts'),
      where('ownerId', '==', safeUid),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as LinkedAccountDoc) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadPlayerPreferences(uid: string): Promise<PlayerPreferences> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}/settings/player`;
  try {
    const snap = await getDoc(doc(db, 'users', safeUid, 'settings', 'player'));
    if (!snap.exists()) {
      return { ownerId: safeUid, ...DEFAULT_PREFERENCES };
    }
    const raw = snap.data() as Partial<PlayerPreferences>;
    return {
      ownerId: safeUid,
      volume: clampNumber(Number(raw.volume), 0, 1, DEFAULT_PREFERENCES.volume),
      muted: Boolean(raw.muted),
      shuffle: Boolean(raw.shuffle),
      repeatMode: normalizeRepeatMode(raw.repeatMode),
      maxBitRate: clampNumber(Number(raw.maxBitRate), 0, 1411, DEFAULT_PREFERENCES.maxBitRate),
      format: normalizeAudioFormat(raw.format),
      scrobbleEnabled: raw.scrobbleEnabled !== false,
      updatedAt: raw.updatedAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function savePlayerPreferences(
  uid: string,
  prefs: Omit<PlayerPreferences, 'ownerId' | 'updatedAt'>
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}/settings/player`;
  const ref = doc(db, 'users', safeUid, 'settings', 'player');
  const payload = {
    ownerId: safeUid,
    volume: clampNumber(prefs.volume, 0, 1, DEFAULT_PREFERENCES.volume),
    muted: Boolean(prefs.muted),
    shuffle: Boolean(prefs.shuffle),
    repeatMode: normalizeRepeatMode(prefs.repeatMode),
    maxBitRate: clampNumber(prefs.maxBitRate, 0, 1411, DEFAULT_PREFERENCES.maxBitRate),
    format: normalizeAudioFormat(prefs.format),
    scrobbleEnabled: Boolean(prefs.scrobbleEnabled),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, {
        volume: payload.volume,
        muted: payload.muted,
        shuffle: payload.shuffle,
        repeatMode: payload.repeatMode,
        maxBitRate: payload.maxBitRate,
        format: payload.format,
        scrobbleEnabled: payload.scrobbleEnabled,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadListeningHistory(uid: string): Promise<ListeningHistoryEntry[]> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}/history`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'history'),
      where('ownerId', '==', safeUid),
      orderBy('playedAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as ListeningHistoryEntry) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function recordListeningHistory(uid: string, song: NavidromeSong): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeSongId = sanitizeId(song.id, 'track');
  const path = `users/${safeUid}/history/${safeSongId}`;
  const ref = doc(db, 'users', safeUid, 'history', safeSongId);

  const bitRate = clampNumber(song.bitRate ?? 0, 0, 10000, 0);
  const suffix = sanitizeText(song.suffix || '', BLUEPRINT_LIMITS.suffix.max);

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: safeUid,
        songId: safeSongId,
        title: sanitizeText(song.title || 'Untitled Track', BLUEPRINT_LIMITS.title.max) || 'Untitled Track',
        artist: sanitizeText(song.artist || '', BLUEPRINT_LIMITS.artist.max),
        album: sanitizeText(song.album || '', BLUEPRINT_LIMITS.album.max),
        albumId: sanitizeText(song.albumId || '', BLUEPRINT_LIMITS.id.max),
        coverArt: sanitizeText(song.coverArt || '', BLUEPRINT_LIMITS.coverArt.max),
        duration: clampNumber(song.duration ?? 0, 0, 86400, 0),
        suffix,
        bitRate,
        playedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        playedAt: serverTimestamp(),
        bitRate,
        suffix,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function clearHistoryEntry(uid: string, entryId: string): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeEntryId = sanitizeId(entryId);
  const path = `users/${safeUid}/history/${safeEntryId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'history', safeEntryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadPinnedItems(uid: string): Promise<PinnedItem[]> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}/pinned`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'pinned'),
      where('ownerId', '==', safeUid),
      limit(24)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as PinnedItem) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function pinItem(
  uid: string,
  item: { itemId: string; itemType: 'album' | 'playlist' | 'artist'; title: string; subtitle: string; coverArt?: string }
): Promise<string> {
  const safeUid = sanitizeId(uid);
  const safeItemId = sanitizeId(item.itemId);
  const pinId = sanitizeId(`${item.itemType}_${safeItemId}`);
  const path = `users/${safeUid}/pinned/${pinId}`;
  const ref = doc(db, 'users', safeUid, 'pinned', pinId);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: safeUid,
        itemId: safeItemId,
        itemType: item.itemType,
        title: sanitizeText(item.title, BLUEPRINT_LIMITS.pinTitle.max) || 'Untitled',
        subtitle: sanitizeText(item.subtitle, BLUEPRINT_LIMITS.subtitle.max),
        coverArt: sanitizeText(item.coverArt || '', BLUEPRINT_LIMITS.coverArt.max),
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: sanitizeText(item.title, BLUEPRINT_LIMITS.pinTitle.max) || 'Untitled',
        subtitle: sanitizeText(item.subtitle, BLUEPRINT_LIMITS.subtitle.max),
        coverArt: sanitizeText(item.coverArt || '', BLUEPRINT_LIMITS.coverArt.max),
      });
    }
    return pinId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function unpinItem(uid: string, pinId: string): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safePinId = sanitizeId(pinId);
  const path = `users/${safeUid}/pinned/${safePinId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'pinned', safePinId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

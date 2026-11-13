import { TrackItem } from '../types/studio';

const DB_NAME = 'trembita_library_db';
const DB_VERSION = 1;
const STORE_NAME = 'user_tracks';

export type SeparationMode = '2_stems' | '4_stems' | '8_stems';

export interface StoredUserTrackRecord {
  id: string;
  trackMeta: TrackItem;
  audioBlob: Blob | null;
  separationMode: SeparationMode;
  savedAt: number;
}

/**
 * Strip heavy non-serializable AudioBuffer instances before persisting metadata in IndexedDB or React library list
 */
export function stripTrackAudioBuffers(track: TrackItem): TrackItem {
  const { originalAudioBuffer: _origBuf, ...trackRest } = track;
  return {
    ...trackRest,
    stems: track.stems.map(({ audioBuffer: _unused, ...stemMeta }) => ({ ...stemMeta })),
    clips: track.clips?.map(({ audioBuffer: _clipBuf, ...clipMeta }) => ({ ...clipMeta })),
  };
}

function openLibraryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
    } catch (err) {
      reject(err);
    }
  });
}

export async function saveUserTrack(
  track: TrackItem,
  audioBlob: Blob | null,
  separationMode: SeparationMode = '8_stems'
): Promise<void> {
  try {
    const db = await openLibraryDb();
    const cleanMeta = stripTrackAudioBuffers(track);
    const record: StoredUserTrackRecord = {
      id: track.id,
      trackMeta: cleanMeta,
      audioBlob,
      separationMode,
      savedAt: Date.now(),
    };

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to store track'));
    });
    db.close();
  } catch (err) {
    console.warn('Track persistence skipped (storage restricted):', err);
  }
}

export async function updateUserTrackMeta(track: TrackItem): Promise<void> {
  if (track.sourceType === 'demo') return;
  try {
    const db = await openLibraryDb();
    const cleanMeta = stripTrackAudioBuffers(track);

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(track.id);
      getReq.onsuccess = () => {
        const existing = getReq.result as StoredUserTrackRecord | undefined;
        if (!existing) {
          resolve();
          return;
        }
        store.put({
          ...existing,
          trackMeta: cleanMeta,
        });
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to update track metadata'));
    });
    db.close();
  } catch {
    // Non-fatal metadata update failure
  }
}

export async function loadUserTracks(): Promise<TrackItem[]> {
  try {
    const db = await openLibraryDb();
    const records = await new Promise<StoredUserTrackRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as StoredUserTrackRecord[]) || []);
      req.onerror = () => reject(req.error || new Error('Failed to read saved tracks'));
    });
    db.close();

    return records
      .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0))
      .map((rec) => rec.trackMeta)
      .filter((t) => Boolean(t && t.id && Array.isArray(t.stems) && t.stems.length > 0));
  } catch (err) {
    console.warn('Failed to load persisted tracks:', err);
    return [];
  }
}

export async function getUserTrackRecord(trackId: string): Promise<StoredUserTrackRecord | null> {
  try {
    const db = await openLibraryDb();
    const record = await new Promise<StoredUserTrackRecord | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(trackId);
      req.onsuccess = () => resolve((req.result as StoredUserTrackRecord) || null);
      req.onerror = () => reject(req.error || new Error('Failed to fetch track record'));
    });
    db.close();
    return record;
  } catch {
    return null;
  }
}

export async function deleteUserTrack(trackId: string): Promise<void> {
  try {
    const db = await openLibraryDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(trackId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to delete track'));
    });
    db.close();
  } catch (err) {
    console.warn('Failed to delete saved track:', err);
  }
}

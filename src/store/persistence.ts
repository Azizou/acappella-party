import { openDB, type IDBPDatabase } from 'idb';
import type { PartyPlayer, SessionConfig, StoredSessionRecord, VocalTrack } from '../types';

const DB_NAME = 'voxjam-studio-db';
const DB_VERSION = 1;
const STORE_NAME = 'sessions';

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'session.id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveSessionToDb(
  session: SessionConfig,
  tracks: VocalTrack[],
  players: PartyPlayer[],
  pcmMap: Map<string, { channels: Float32Array[]; sampleRate: number }>,
): Promise<void> {
  const db = await getDb();
  const trackBuffers: Record<string, { channels: Float32Array[]; sampleRate: number }> = {};
  for (const track of tracks) {
    const pcm = pcmMap.get(track.id);
    if (pcm) {
      trackBuffers[track.id] = {
        channels: pcm.channels.map((ch) => new Float32Array(ch)),
        sampleRate: pcm.sampleRate,
      };
    }
  }

  const record: StoredSessionRecord = {
    session: { ...session, updatedAt: Date.now() },
    tracks: tracks.map(({ canUndo: _ignored, ...rest }) => rest),
    players: [...players],
    trackBuffers,
  };

  await db.put(STORE_NAME, record);
}

export async function listSavedSessions(): Promise<StoredSessionRecord[]> {
  const db = await getDb();
  const all = (await db.getAll(STORE_NAME)) as StoredSessionRecord[];
  return all.sort((a, b) => b.session.updatedAt - a.session.updatedAt);
}

export async function loadSessionFromDb(id: string): Promise<StoredSessionRecord | undefined> {
  const db = await getDb();
  return (await db.get(STORE_NAME, id)) as StoredSessionRecord | undefined;
}

export async function deleteSessionFromDb(id: string): Promise<void> {
  const db = await getDb();
  await db.delete(STORE_NAME, id);
}

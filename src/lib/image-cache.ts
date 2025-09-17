import { openDB, DBSchema, IDBPDatabase } from 'idb';

const DB_NAME = 'image-cache-db';
const STORE_NAME = 'image-store';
const DB_VERSION = 1;

interface ImageCacheDB extends DBSchema {
  [STORE_NAME]: {
    key: string;
    value: {
      key: string;
      timestamp: number;
      dataUrl: string;
    };
  };
}

let dbPromise: Promise<IDBPDatabase<ImageCacheDB>> | null = null;

const initDB = (): Promise<IDBPDatabase<ImageCacheDB>> => {
  if (dbPromise) {
    return dbPromise;
  }
  dbPromise = openDB<ImageCacheDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    },
  });
  return dbPromise;
};

export const setImage = async (key: string, dataUrl: string): Promise<void> => {
  const db = await initDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  await tx.store.put({ key, timestamp: Date.now(), dataUrl });
  await tx.done;
};

export const getImage = async (key: string): Promise<string | null> => {
  const db = await initDB();
  const tx = db.transaction(STORE_NAME, 'readonly');
  const record = await tx.store.get(key);
  await tx.done;
  return record ? record.dataUrl : null;
};

export const clearExpiredImages = async (maxAgeInDays: number): Promise<void> => {
  const db = await initDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  let cursor = await tx.store.openCursor();
  const maxAgeInMillis = maxAgeInDays * 24 * 60 * 60 * 1000;

  while (cursor) {
    if (Date.now() - cursor.value.timestamp > maxAgeInMillis) {
      await cursor.delete();
    }
    cursor = await cursor.continue();
  }

  await tx.done;
};

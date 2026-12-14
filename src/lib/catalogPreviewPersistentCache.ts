/** IndexedDB-backed persistent cache for Question Bank catalog preview rows. */

import type { CatalogQuestion } from '../hooks/useCatalogGlobal'

const DB_NAME = 'satlog-catalog'
const DB_VERSION = 1
const STORE = 'previews'
const META_KEY = 'meta'

export type CatalogPreviewMeta = {
  version: number
  lastSyncedAt: number
  questionCount: number
  contentHash: string | null
}

type StoredPayload = {
  meta: CatalogPreviewMeta
  rows: CatalogQuestion[]
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('indexedDB unavailable'))
      return
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onerror = () => reject(req.error ?? new Error('idb open failed'))
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE)
      }
    }
    req.onsuccess = () => resolve(req.result)
  })
}

function idbGet<T>(db: IDBDatabase, key: string): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const store = tx.objectStore(STORE)
    const req = store.get(key)
    req.onerror = () => reject(req.error ?? new Error('idb get failed'))
    req.onsuccess = () => resolve((req.result as T | undefined) ?? null)
  })
}

function idbPut(db: IDBDatabase, key: string, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    const req = store.put(value, key)
    req.onerror = () => reject(req.error ?? new Error('idb put failed'))
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('idb tx failed'))
  })
}

function idbDelete(db: IDBDatabase, key: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    const req = store.delete(key)
    req.onerror = () => reject(req.error ?? new Error('idb delete failed'))
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('idb tx failed'))
  })
}

export async function readCatalogPreviewCache(): Promise<StoredPayload | null> {
  try {
    const db = await openDb()
    try {
      return await idbGet<StoredPayload>(db, META_KEY)
    } finally {
      db.close()
    }
  } catch {
    return null
  }
}

export async function writeCatalogPreviewCache(
  meta: CatalogPreviewMeta,
  rows: CatalogQuestion[],
): Promise<void> {
  try {
    const db = await openDb()
    try {
      await idbPut(db, META_KEY, { meta, rows } satisfies StoredPayload)
    } finally {
      db.close()
    }
  } catch {
    /* non-fatal — in-memory cache still works */
  }
}

export async function clearCatalogPreviewCache(): Promise<void> {
  try {
    const db = await openDb()
    try {
      await idbDelete(db, META_KEY)
    } finally {
      db.close()
    }
  } catch {
    /* ignore */
  }
}

export type ServerCatalogMeta = {
  version: number
  updated_at: string | null
  question_count: number
  content_hash: string | null
}

import { getTodayKey } from "../utils/format.js";

const DB_NAME = "cosmic_clock_backups";
const DB_VERSION = 1;
const STORE_NAME = "snapshots";
const MAX_SNAPSHOTS = 14;
const BACKUP_SUBFOLDER = "CosmicClockBackups";

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB unavailable."));
  }
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Failed to open backup vault."));
  });
  return dbPromise;
}

export async function listBackupSnapshots() {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result) ? req.result : [];
        resolve(rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function saveBackupSnapshot({ id = getTodayKey(), payload, label = "" }) {
  try {
    const db = await openDb();
    const record = {
      id,
      dateKey: getTodayKey(),
      label: label || id,
      createdAt: Date.now(),
      studyStats: payload?.studyStats || { cardsTracked: 0, streak: 0 },
      payload,
    };
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("Snapshot save failed."));
    });

    // Keep only the newest MAX_SNAPSHOTS records so IndexedDB stays tiny
    const all = await listBackupSnapshots();
    if (all.length > MAX_SNAPSHOTS) {
      const stale = all.slice(MAX_SNAPSHOTS);
      await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        stale.forEach((s) => store.delete(s.id));
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    }
    return record;
  } catch {
    return null;
  }
}

/**
 * Downloads a silent daily backup file into Downloads/CosmicClockBackups/
 * via chrome.downloads (no save dialog, overwrites same-day file cleanly).
 */
export function downloadSystemBackupFile(payload, filename = `cosmic-clock-backup-${getTodayKey()}.json`) {
  if (!globalThis.chrome?.downloads?.download) {
    return Promise.resolve({ savedToDisk: false, reason: "unavailable" });
  }
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  return new Promise((resolve) => {
    chrome.downloads.download(
      {
        url,
        filename: `${BACKUP_SUBFOLDER}/${filename}`,
        saveAs: false,
        conflictAction: "overwrite",
      },
      (downloadId) => {
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        if (chrome.runtime?.lastError || !downloadId) {
          resolve({ savedToDisk: false, reason: chrome.runtime?.lastError?.message || "download_failed" });
        } else {
          resolve({ savedToDisk: true, downloadId });
        }
      }
    );
  });
}

export function getBackupFolderLabel() {
  return `Downloads/${BACKUP_SUBFOLDER}/`;
}

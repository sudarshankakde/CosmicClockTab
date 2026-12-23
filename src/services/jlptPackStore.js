const DB_NAME = "cosmic_clock_jlpt_packs";
const DB_VERSION = 1;
const STORE_NAME = "packs";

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
        db.createObjectStore(STORE_NAME, { keyPath: "level" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Failed to open JLPT pack DB."));
  });
  return dbPromise;
}

export async function saveJlptPack({ level, cards, vocabCount, kanjiCount }) {
  const db = await openDb();
  const record = {
    level,
    cards,
    vocabCount: Number(vocabCount) || 0,
    kanjiCount: Number(kanjiCount) || 0,
    updatedAt: Date.now(),
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve(record);
    tx.onerror = () => reject(tx.error || new Error(`Failed to cache ${level} pack.`));
  });
}

export async function getAllJlptPacks() {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function getJlptPackSummary() {
  const packs = await getAllJlptPacks();
  const map = {};
  packs.forEach((p) => {
    map[p.level] = {
      count: Array.isArray(p.cards) ? p.cards.length : 0,
      vocabCount: p.vocabCount || 0,
      kanjiCount: p.kanjiCount || 0,
      updatedAt: p.updatedAt || 0,
    };
  });
  return map;
}

export async function deleteJlptPack(level) {
  try {
    const db = await openDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(level);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore when IndexedDB unavailable
  }
}

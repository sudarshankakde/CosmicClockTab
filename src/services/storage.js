import { ALL_STORAGE_KEYS, CACHE_KEYS, SYNCABLE_KEYS } from "../config/defaults.js";
import { toBoolean } from "../utils/format.js";

let isCloudSyncEnabled = false;
const SYNC_ITEM_BYTE_LIMIT = 7500;

function hasChromeArea(area) {
  return Boolean(globalThis.chrome?.storage?.[area]);
}

function getArea(area, keys) {
  return new Promise((resolve) => {
    chrome.storage[area].get(keys, (result) => resolve(result || {}));
  });
}

function setArea(area, items) {
  return new Promise((resolve, reject) => {
    chrome.storage[area].set(items, () => {
      if (chrome.runtime?.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve();
      }
    });
  });
}

function clearArea(area) {
  return new Promise((resolve) => {
    chrome.storage[area].clear(() => resolve());
  });
}

function writeCache(items) {
  for (const [key, value] of Object.entries(items)) {
    if (!CACHE_KEYS.has(key)) continue;
    try {
      localStorage.setItem(key, String(value));
    } catch (err) {
      console.error("localStorage cache write failed:", err);
    }
  }
}

export async function initStorageMode() {
  if (hasChromeArea("local")) {
    const res = await getArea("local", ["useCloudSync"]);
    isCloudSyncEnabled = toBoolean(res.useCloudSync, false);
  } else {
    isCloudSyncEnabled = toBoolean(localStorage.getItem("useCloudSync"), false);
  }
  return isCloudSyncEnabled;
}

export function getCloudSyncEnabled() {
  return isCloudSyncEnabled;
}

export async function setCloudSyncEnabled(enabled) {
  const next = Boolean(enabled);
  const currentData = await storage.get(ALL_STORAGE_KEYS);
  isCloudSyncEnabled = next;

  if (hasChromeArea("local")) {
    await setArea("local", { useCloudSync: String(next) });
  } else {
    localStorage.setItem("useCloudSync", String(next));
  }

  if (next && hasChromeArea("sync")) {
    const syncPayload = {};
    for (const [k, v] of Object.entries(currentData)) {
      if (!SYNCABLE_KEYS.has(k) || v === undefined || v === null) continue;
      const serialized = typeof v === "string" ? v : JSON.stringify(v);
      if (serialized.length < SYNC_ITEM_BYTE_LIMIT) {
        syncPayload[k] = serialized;
      }
    }
    if (Object.keys(syncPayload).length > 0) {
      try {
        await setArea("sync", syncPayload);
      } catch (err) {
        console.warn("Initial cloud sync failed; falling back to local:", err);
      }
    }
  }
}

export const storage = {
  async get(keys) {
    const list = Array.isArray(keys) ? keys : [keys];

    if (!hasChromeArea("local")) {
      return list.reduce((acc, key) => {
        const val = localStorage.getItem(key);
        if (val !== null) acc[key] = val;
        return acc;
      }, {});
    }

    const localData = await getArea("local", list);
    if (!isCloudSyncEnabled || !hasChromeArea("sync")) {
      return localData;
    }

    const syncKeys = list.filter((k) => SYNCABLE_KEYS.has(k));
    if (syncKeys.length === 0) return localData;

    try {
      const syncData = await getArea("sync", syncKeys);
      return { ...localData, ...syncData };
    } catch (err) {
      console.warn("chrome.storage.sync read failed; using local:", err);
      return localData;
    }
  },

  async set(items) {
    writeCache(items);

    if (!hasChromeArea("local")) {
      for (const [key, value] of Object.entries(items)) {
        try {
          localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));
        } catch (err) {
          console.error("localStorage write failed:", err);
        }
      }
      return;
    }

    const localBatch = {};
    const syncBatch = {};

    for (const [key, value] of Object.entries(items)) {
      if (isCloudSyncEnabled && hasChromeArea("sync") && SYNCABLE_KEYS.has(key)) {
        const size = (typeof value === "string" ? value : JSON.stringify(value)).length;
        if (size < SYNC_ITEM_BYTE_LIMIT) {
          syncBatch[key] = value;
        }
      }
      localBatch[key] = value;
    }

    const writes = [];
    if (Object.keys(localBatch).length > 0) writes.push(setArea("local", localBatch));
    if (Object.keys(syncBatch).length > 0) {
      writes.push(
        setArea("sync", syncBatch).catch((err) => {
          console.warn("chrome.storage.sync write failed:", err);
        })
      );
    }
    await Promise.all(writes);
  },

  async clear() {
    try {
      localStorage.clear();
    } catch (err) {
      console.error("localStorage clear failed:", err);
    }
    if (hasChromeArea("local")) await clearArea("local");
    if (hasChromeArea("sync")) await clearArea("sync");
    isCloudSyncEnabled = false;
  },

  async exportAll() {
    return this.get(ALL_STORAGE_KEYS);
  },
};

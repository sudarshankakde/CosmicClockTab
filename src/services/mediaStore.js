const DB_NAME = "cosmic_clock_study_media";
const DB_VERSION = 1;
const STORE_NAME = "media_files";

const MAX_BYTES_IMAGE_AUDIO = 5 * 1024 * 1024; // 5 MB
const MAX_BYTES_VIDEO = 20 * 1024 * 1024; // 20 MB

const ALLOWED_MIME_PREFIXES = ["image/", "audio/", "video/"];

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB unavailable in this context."));
  }
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "key" });
        store.createIndex("by_name", "name", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Failed to open media DB."));
  });
  return dbPromise;
}

export function classifyMediaMime(mimeOrName = "") {
  const lower = String(mimeOrName).toLowerCase();
  if (lower.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/.test(lower)) return "images";
  if (lower.startsWith("audio/") || /\.(mp3|wav|ogg|opus|m4a|aac|flac)$/.test(lower)) return "audio";
  if (lower.startsWith("video/") || /\.(mp4|webm|ogv|mov)$/.test(lower)) return "videos";
  return null;
}

export function guessMimeFromFilename(filename = "") {
  const ext = String(filename).toLowerCase().split(".").pop();
  const map = {
    png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp",
    gif: "image/gif", bmp: "image/bmp", avif: "image/avif", svg: "image/svg+xml",
    mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", opus: "audio/opus",
    m4a: "audio/mp4", aac: "audio/aac", flac: "audio/flac",
    mp4: "video/mp4", webm: "video/webm", ogv: "video/ogg", mov: "video/quicktime",
  };
  return map[ext] || "application/octet-stream";
}

export function validateMediaFile(file) {
  if (!file) return { ok: false, error: "No file selected." };
  const mime = file.type || guessMimeFromFilename(file.name);
  if (!ALLOWED_MIME_PREFIXES.some((p) => mime.startsWith(p))) {
    return { ok: false, error: "Only image, audio, and video files are supported." };
  }
  const bucket = classifyMediaMime(mime) || classifyMediaMime(file.name);
  if (!bucket) return { ok: false, error: "Unsupported media format." };
  const limit = bucket === "videos" ? MAX_BYTES_VIDEO : MAX_BYTES_IMAGE_AUDIO;
  if (file.size > limit) {
    return { ok: false, error: `File too large (max ${Math.round(limit / (1024 * 1024))} MB).` };
  }
  return { ok: true, mime, bucket };
}

export async function saveMediaBlob({ key, name, blob, mime }) {
  const safeKey = String(key || name);
  const safeMime = mime || blob.type || guessMimeFromFilename(name);
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put({
      key: safeKey,
      name: String(name || safeKey),
      mime: safeMime,
      blob,
      updatedAt: Date.now(),
    });
    tx.oncomplete = () => resolve({ key: safeKey, name: String(name || safeKey), mime: safeMime });
    tx.onerror = () => reject(tx.error || new Error("Failed to save media."));
  });
}

export async function getMediaRecord(key) {
  if (!key) return null;
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(String(key));
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function deleteMediaRecord(key) {
  if (!key) return;
  try {
    const db = await openDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(String(key));
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore when IndexedDB unavailable
  }
}

export async function getMediaSummary() {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const list = req.result || [];
        const totalBytes = list.reduce((sum, r) => sum + (r.blob?.size || 0), 0);
        resolve({ count: list.length, totalBytes });
      };
      req.onerror = () => resolve({ count: 0, totalBytes: 0 });
    });
  } catch {
    return { count: 0, totalBytes: 0 };
  }
}

export async function clearAllMedia() {
  try {
    const db = await openDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore when IndexedDB unavailable
  }
}

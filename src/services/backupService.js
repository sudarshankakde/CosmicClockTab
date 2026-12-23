import { ALL_STORAGE_KEYS, BACKUP_SCHEMA_VERSION } from "../config/defaults.js";
import { downloadFile, sanitizeHtml } from "../utils/dom.js";
import { generateId, getTodayKey, normalizeUrl, safeJsonParse, toBoolean } from "../utils/format.js";
import { downloadSystemBackupFile, saveBackupSnapshot } from "./dailyBackup.js";
import { getJlptPackSummary, saveJlptPack } from "./jlptPackStore.js";
import { downloadOpenJlptLevel } from "./openJlptApi.js";
import { storage } from "./storage.js";

const ALLOWED_KEYS = new Set(ALL_STORAGE_KEYS);
const JSON_CHECK_KEYS = new Set([
  "jpStudyProgress", "jpCustomCards", "jpCustomDecks", "jpDisabledIds",
  "jpCardOverrides", "jpDeckSettings", "jpAnkiConfig", "jpAnkiCards", "jpStudyPrefs",
]);

function summarizeStudyStats(data) {
  const prog = safeJsonParse(data.jpStudyProgress, {});
  const custom = safeJsonParse(data.jpCustomCards, []);
  return {
    cardsTracked: prog?.cards && typeof prog.cards === "object" ? Object.keys(prog.cards).length : 0,
    reviewedToday: Number(prog?.reviewedToday) || 0,
    streak: Number(prog?.streak) || 0,
    customCards: Array.isArray(custom) ? custom.length : 0,
  };
}

export async function buildFullBackupPayload() {
  const [data, packSummary] = await Promise.all([storage.exportAll(), getJlptPackSummary()]);
  return {
    app: "Cosmic Clock Tab",
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    installedPackLevels: Object.keys(packSummary),
    studyStats: summarizeStudyStats(data),
    data,
  };
}

export async function exportFullBackup() {
  const payload = await buildFullBackupPayload();
  await saveBackupSnapshot({ id: getTodayKey(), payload, label: "Manual Export" });
  downloadFile(`cosmic-clock-backup-${getTodayKey()}.json`, JSON.stringify(payload, null, 2), "application/json");
  return payload;
}

export async function runDailyBackupIfDue({ force = false } = {}) {
  const today = getTodayKey();
  const meta = await storage.get(["lastDailyBackupDate", "autoDailyBackup"]);
  const isAutoEnabled = toBoolean(meta.autoDailyBackup, true);
  if (!force && meta.lastDailyBackupDate === today) {
    return { ran: false, savedToDisk: false, today };
  }

  const payload = await buildFullBackupPayload();
  await saveBackupSnapshot({ id: today, payload, label: force ? `Manual (${today})` : `Daily (${today})` });

  let savedToDisk = false;
  if (isAutoEnabled || force) {
    const res = await downloadSystemBackupFile(payload, `cosmic-clock-backup-${today}.json`);
    savedToDisk = res.savedToDisk;
  }

  await storage.set({ lastDailyBackupDate: today });
  return { ran: true, savedToDisk, today, stats: payload.studyStats };
}

export async function importBackupPayload(parsed) {
  const rawData = parsed?.data && typeof parsed.data === "object" ? parsed.data : null;
  if (!rawData || parsed?.app !== "Cosmic Clock Tab") {
    throw new Error("Not a valid Cosmic Clock Tab backup file.");
  }

  // Save a safety snapshot right before overwriting so users can undo an accidental restore
  const currentPayload = await buildFullBackupPayload();
  await saveBackupSnapshot({ id: `pre-import-${Date.now()}`, payload: currentPayload, label: "Before Import" });

  const filtered = {};
  for (const [key, value] of Object.entries(rawData)) {
    if (!ALLOWED_KEYS.has(key)) continue;
    if (key === "notesData" && typeof value === "string") {
      filtered[key] = sanitizeNotesJson(value);
    } else if (key === "todoItemsList" && typeof value === "string") {
      filtered[key] = sanitizeTodosJson(value);
    } else if (key === "shortcutsList" && typeof value === "string") {
      filtered[key] = sanitizeShortcutsJson(value);
    } else if (JSON_CHECK_KEYS.has(key) && typeof value === "string") {
      try { JSON.parse(value); filtered[key] = value; } catch { /* skip malformed JSON entry */ }
    } else if (typeof value === "string" || typeof value === "boolean" || typeof value === "number") {
      filtered[key] = String(value);
    }
  }

  if (Object.keys(filtered).length === 0) {
    throw new Error("Backup file contained no valid settings.");
  }

  await storage.set(filtered);

  // Best-effort restore of downloaded OpenJLPT packs referenced by the backup
  let restoredPacks = 0;
  const levels = Array.isArray(parsed.installedPackLevels) ? parsed.installedPackLevels : [];
  if (levels.length > 0) {
    const existing = await getJlptPackSummary();
    for (const lvl of levels) {
      if (existing[lvl] || !["N5", "N4", "N3", "N2", "N1"].includes(lvl)) continue;
      try {
        const dl = await downloadOpenJlptLevel(lvl);
        await saveJlptPack(dl);
        restoredPacks += 1;
      } catch {
        // Offline or network hiccup — user can redownload in Full Packs modal
      }
    }
  }

  return { keysRestored: Object.keys(filtered).length, restoredPacks };
}

export async function importFullBackup(file) {
  const text = await file.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Invalid JSON file.");
  }
  return importBackupPayload(parsed);
}

export function exportQuotesJson(customQuotes, favoriteIds) {
  const payload = { app: "Cosmic Clock Tab Quotes", schemaVersion: BACKUP_SCHEMA_VERSION, exportedAt: new Date().toISOString(), customQuotes, favoriteIds };
  downloadFile(`cosmic-quotes-${getTodayKey()}.json`, JSON.stringify(payload, null, 2), "application/json");
}

export async function parseImportedQuotes(file) {
  const text = await file.text();
  let parsed;
  try { parsed = JSON.parse(text); } catch { throw new Error("Invalid quotes JSON file."); }
  const rawQuotes = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.customQuotes) ? parsed.customQuotes : [];
  const validQuotes = rawQuotes
    .filter((q) => q && typeof q.text === "string" && q.text.trim().length > 0)
    .map((q) => ({
      id: typeof q.id === "string" && q.id.trim() ? q.id.trim() : generateId("custom-q"),
      text: q.text.trim().slice(0, 500),
      author: typeof q.author === "string" && q.author.trim() ? q.author.trim().slice(0, 120) : "Unknown",
      category: "custom",
    }));
  const favoriteIds = Array.isArray(parsed?.favoriteIds) ? parsed.favoriteIds.filter((id) => typeof id === "string") : [];
  return { customQuotes: validQuotes, favoriteIds };
}

function sanitizeNotesJson(raw) {
  try {
    const obj = JSON.parse(raw);
    if (!Array.isArray(obj?.notes)) return raw;
    const notes = obj.notes.map((n) => ({ id: typeof n?.id === "string" ? n.id : generateId("note"), title: typeof n?.title === "string" ? n.title.slice(0, 120) : "Untitled Note", content: sanitizeHtml(typeof n?.content === "string" ? n.content : "") }));
    return JSON.stringify({ activeNoteId: obj.activeNoteId || notes[0]?.id || null, notes });
  } catch { return raw; }
}

function sanitizeTodosJson(raw) {
  try {
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return raw;
    return JSON.stringify(list.map((item) => ({
      id: typeof item?.id === "string" ? item.id : generateId("todo"),
      text: sanitizeHtml(typeof item?.text === "string" ? item.text : ""),
      completed: Boolean(item?.completed),
      completedAt: Number.isFinite(item?.completedAt) ? item.completedAt : null,
      hiddenFromClock: Boolean(item?.hiddenFromClock),
      priority: ["low", "medium", "high"].includes(item?.priority) ? item.priority : "medium",
    })));
  } catch { return raw; }
}

function sanitizeShortcutsJson(raw) {
  try {
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return raw;
    return JSON.stringify(list.map((item) => {
      const url = normalizeUrl(item?.url);
      if (!url) return null;
      return { id: typeof item?.id === "string" ? item.id : generateId("sc"), title: typeof item?.title === "string" && item.title.trim() ? item.title.trim().slice(0, 40) : new URL(url).hostname, url };
    }).filter(Boolean));
  } catch { return raw; }
}

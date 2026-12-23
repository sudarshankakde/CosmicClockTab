import { BUILTIN_JP_LEVELS, JP_TOPICS } from "../../data/japanese/index.js";
import { generateId } from "../../utils/format.js";
import { buildCardsFromTable, createEmptyMedia, guessImportColumnMap, isSafeMediaUrl, parseDelimitedTable } from "./ankiParser.js";

const DAY_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_EASE = 2.5;
export const MIN_EASE = 1.3;
export const LEECH_THRESHOLD = 4;

export const DEFAULT_DECK_SETTINGS = {
  newPerDay: 20,
  reviewsPerDay: 100,
  sortOrder: "level", // "level" | "due" | "newFirst" | "reviewFirst" | "random" | "alpha"
};

/**
 * Returns the verified Kanji Heatmap deep link for a kanji card.
 */
export function getKanjiHeatmapUrl(char) {
  const clean = String(char || "").trim();
  if (!clean) return "https://kanjiheatmap.com/";
  if ([...clean].length === 1) {
    return `https://kanjiheatmap.com/?open=${encodeURIComponent(clean)}`;
  }
  return `https://kanjiheatmap.com/?search-text=${encodeURIComponent(clean)}&search-type=multi-kanji`;
}

/**
 * True SM-2 inspired scheduling step with ease factor, lapses, and card state.
 */
export function computeNextSrs(prev, rating, now = Date.now()) {
  const safe = prev && typeof prev === "object" ? prev : {};
  let reps = Number.isFinite(safe.reps) ? safe.reps : 0;
  let lapses = Number.isFinite(safe.lapses) ? safe.lapses : 0;
  let ease = Number.isFinite(safe.ease) ? Math.max(MIN_EASE, safe.ease) : DEFAULT_EASE;
  const prevInterval = Number.isFinite(safe.intervalDays) ? safe.intervalDays : 0;
  let intervalDays = 0;

  if (rating === "again") {
    if (reps > 0) lapses += 1;
    reps = 0;
    ease = Math.max(MIN_EASE, Number((ease - 0.2).toFixed(2)));
    intervalDays = 0;
  } else if (rating === "hard") {
    reps += 1;
    ease = Math.max(MIN_EASE, Number((ease - 0.15).toFixed(2)));
    intervalDays = prevInterval >= 1 ? Math.max(1, Math.round(prevInterval * 1.2)) : 0.5;
  } else if (rating === "good") {
    reps += 1;
    if (prevInterval < 1) intervalDays = 1;
    else if (reps === 2 && prevInterval <= 1) intervalDays = 3;
    else intervalDays = Math.max(2, Math.round(prevInterval * ease));
  } else if (rating === "easy") {
    reps += 1;
    ease = Math.min(3.5, Number((ease + 0.15).toFixed(2)));
    intervalDays = prevInterval >= 1 ? Math.max(4, Math.round(prevInterval * ease * 1.3)) : 4;
  }

  const state = reps === 0 ? "learning" : intervalDays >= 21 && reps >= 3 ? "mastered" : intervalDays >= 1 ? "review" : "learning";
  return { reps, lapses, ease, intervalDays, state, dueAt: now + intervalDays * DAY_MS };
}

export function formatIntervalLabel(days) {
  if (!days || days <= 0) return "Now";
  if (days < 1) return `${Math.round(days * 24)}h`;
  return `${days}d`;
}

export function getCardMastery(record) {
  if (!record || (!record.reps && !record.lapses)) return "new";
  if (record.state === "mastered" || (record.intervalDays >= 21 && record.reps >= 3)) return "mastered";
  if (record.reps === 0 && record.lapses > 0) return "learning";
  return record.intervalDays >= 7 && record.reps >= 3 ? "mastered" : "learning";
}

export function isCardLeech(record) {
  return Boolean(record && Number(record.lapses) >= LEECH_THRESHOLD);
}

export function pruneBuriedMap(buried, todayKey) {
  if (!buried || typeof buried !== "object") return {};
  const next = {};
  for (const [id, day] of Object.entries(buried)) {
    if (day === todayKey) next[id] = day;
  }
  return next;
}

export function createMasteredRecord(now = Date.now()) {
  return { reps: 4, lapses: 0, ease: 2.6, intervalDays: 30, state: "mastered", dueAt: now + 30 * DAY_MS };
}

export function buildDeckSummaries({ levels, allCards, disabledIds, ankiDeckName, getBucket }) {
  const byDeck = new Map();
  levels.forEach((lvl) => byDeck.set(lvl, {
    name: lvl, total: 0, active: 0, newCount: 0, learnCount: 0, dueCount: 0,
    isBuiltin: BUILTIN_JP_LEVELS.includes(lvl), isAnki: lvl === ankiDeckName,
  }));
  const now = Date.now();
  for (const card of allCards) {
    const entry = byDeck.get(card.jlpt) || {
      name: card.jlpt, total: 0, active: 0, newCount: 0, learnCount: 0, dueCount: 0,
      isBuiltin: false, isAnki: card.source === "anki",
    };
    entry.total += 1;
    if (!disabledIds.has(card.id)) {
      entry.active += 1;
      const b = getBucket(card, now);
      if (b === "new") entry.newCount += 1;
      else if (b === "learn") entry.learnCount += 1;
      else if (b === "due") entry.dueCount += 1;
    }
    byDeck.set(card.jlpt, entry);
  }
  return [...byDeck.values()];
}

export function formatDeckExport({ format, activeCards, customDecks, deckSettings, customCards }) {
  if (format === "csv") {
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    return [
      "char,reading,romaji,meaning,level,type,topic,story",
      ...activeCards.map((c) => [c.char, c.reading || c.onyomi || "", c.romaji || "", c.meaning, c.jlpt, c.type, c.topic || "basics", c.story || ""].map(esc).join(",")),
    ].join("\n");
  }
  return JSON.stringify({ version: 2, customDecks, deckSettings, cards: customCards }, null, 2);
}

export function parseStudyCsv(text, filename = "import.csv") {
  const table = parseDelimitedTable(text, filename);
  if (table.rows.length === 0) return [];
  const columnMap = guessImportColumnMap(table);
  return buildCardsFromTable({
    rows: table.rows,
    columnMap,
    skipHeader: table.hasHeader,
    defaultDeck: "Custom",
  }).cards;
}

export function sanitizeImportedCard(raw) {
  if (!raw || typeof raw !== "object") return null;
  const char = String(raw.char || "").trim().slice(0, 80);
  const meaning = String(raw.meaning || "").trim().slice(0, 180);
  if (!char || !meaning) return null;
  const type = raw.type === "kanji" ? "kanji" : raw.type === "vocab" ? "vocab" : [...char].length === 1 ? "kanji" : "vocab";
  const reading = String(raw.reading || raw.onyomi || char).trim().slice(0, 120);
  const examples = Array.isArray(raw.examples)
    ? raw.examples
        .filter((e) => e && e.jp)
        .slice(0, 4)
        .map((e) => ({
          jp: String(e.jp).slice(0, 180),
          reading: String(e.reading || "").slice(0, 120),
          en: String(e.en || "").slice(0, 140),
        }))
    : [];

  const media = createEmptyMedia();
  if (raw.media && typeof raw.media === "object") {
    ["images", "audio", "videos"].forEach((bucket) => {
      (Array.isArray(raw.media[bucket]) ? raw.media[bucket] : []).slice(0, 8).forEach((item) => {
        if (!item || !item.src) return;
        if (item.kind === "url" && !isSafeMediaUrl(item.src)) return;
        if (!["url", "idb", "anki"].includes(item.kind)) return;
        media[bucket].push({ src: String(item.src), kind: item.kind, name: String(item.name || item.src) });
      });
    });
  }

  return {
    id: generateId("jp-custom"),
    source: "custom",
    type,
    jlpt: String(raw.jlpt || "Custom").trim().slice(0, 28) || "Custom",
    topic: JP_TOPICS.includes(raw.topic) ? raw.topic : "basics",
    char,
    reading,
    romaji: String(raw.romaji || "").trim().slice(0, 120),
    onyomi: String(raw.onyomi || reading || "—").trim().slice(0, 120),
    kunyomi: String(raw.kunyomi || "—").trim().slice(0, 120),
    meaning,
    story: String(raw.story || "").trim().slice(0, 420),
    examples,
    media,
  };
}

export function shuffleList(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function sortStudyDeck(list, progressCards, sortOrder = "level", now = Date.now()) {
  if (sortOrder === "random") return shuffleList(list);
  if (sortOrder === "alpha") return [...list].sort((a, b) => a.char.localeCompare(b.char, "ja"));

  const rank = (card) => {
    const rec = progressCards[card.id];
    const isNew = !rec || (!rec.reps && !rec.lapses);
    const isDue = !isNew && (!Number.isFinite(rec.dueAt) || rec.dueAt <= now);
    if (sortOrder === "newFirst") return isNew ? 0 : isDue ? 1 : 2;
    if (sortOrder === "reviewFirst") return isDue ? 0 : isNew ? 2 : 1;
    // Default due rank inside level or global queue: learning -> due -> new -> scheduled
    if (isDue && (rec.state === "learning" || rec.reps === 0)) return 0;
    if (isDue) return 1;
    if (isNew) return 2;
    return 3;
  };

  const levelRank = (lvl) => {
    const idx = BUILTIN_JP_LEVELS.indexOf(lvl);
    return idx >= 0 ? idx : BUILTIN_JP_LEVELS.length;
  };

  return [...list].sort((a, b) => {
    if (sortOrder === "level") {
      const lDiff = levelRank(a.jlpt) - levelRank(b.jlpt);
      if (lDiff !== 0) return lDiff;
    }
    const diff = rank(a) - rank(b);
    if (diff !== 0) return diff;
    return (progressCards[a.id]?.dueAt || 0) - (progressCards[b.id]?.dueAt || 0);
  });
}

export function speakJapaneseCard(card) {
  if (!card || !("speechSynthesis" in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const text = card.type === "kanji" ? (card.examples?.[0]?.jp || card.char) : card.char;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "ja-JP";
    utter.rate = 0.85;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

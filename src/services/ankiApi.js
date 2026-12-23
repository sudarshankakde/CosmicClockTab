import { guessMimeFromFilename } from "./mediaStore.js";
import { extractAnkiMedia, mergeMedia, stripAnkiMarkup } from "../widgets/japanese/ankiParser.js";

const DEFAULT_ANKI_URL = "http://127.0.0.1:8765";
const REQUEST_TIMEOUT_MS = 4500;
const ANKI_API_VERSION = 6;
const MAX_SYNC_CARDS = 250;

export const DEFAULT_ANKI_CONFIG = {
  enabled: false,
  url: DEFAULT_ANKI_URL,
  deckName: "",
  queryFilter: "dueOrNew", // "dueOrNew" | "due" | "all"
  syncRatings: true,
  fieldMap: { char: "", reading: "", romaji: "", meaning: "", example: "" },
  lastSyncAt: 0,
};

/**
 * Only permit loopback URLs so extension host permissions can never hit arbitrary remote hosts.
 */
export function normalizeAnkiUrl(rawUrl) {
  const candidate = String(rawUrl || DEFAULT_ANKI_URL).trim();
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (parsed.hostname !== "127.0.0.1" && parsed.hostname !== "localhost") return null;
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return null;
  }
}

export function getExtensionOrigin() {
  try {
    return window.location.origin;
  } catch {
    return "chrome-extension://<your-extension-id>";
  }
}

async function invokeAnki(url, action, params = {}) {
  const safeUrl = normalizeAnkiUrl(url);
  if (!safeUrl) {
    throw new Error("AnkiConnect URL must point to localhost or 127.0.0.1.");
  }

  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(safeUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, version: ANKI_API_VERSION, params }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`AnkiConnect HTTP ${res.status}`);
    const payload = await res.json();
    if (!payload || typeof payload !== "object") {
      throw new Error("Invalid response from AnkiConnect.");
    }
    if (payload.error) throw new Error(String(payload.error));
    return payload.result;
  } catch (err) {
    if (err.name === "AbortError") {
      throw new Error("AnkiConnect timed out. Is Anki Desktop running?");
    }
    if (err instanceof TypeError) {
      throw new Error("Cannot reach AnkiConnect. Open Anki Desktop and add this extension origin to webCorsOriginList.");
    }
    throw err;
  } finally {
    clearTimeout(timerId);
  }
}

export async function checkAnkiConnection(url = DEFAULT_ANKI_URL) {
  const version = await invokeAnki(url, "version");
  return Number(version) || 0;
}

export async function fetchAnkiDecks(url = DEFAULT_ANKI_URL) {
  const decks = await invokeAnki(url, "deckNames");
  return Array.isArray(decks) ? decks.filter((d) => typeof d === "string").sort() : [];
}

export async function fetchDeckFieldNames(url, deckName) {
  const safeDeck = String(deckName || "").replace(/"/g, '\\"');
  const ids = await invokeAnki(url, "findCards", { query: `deck:"${safeDeck}"` });
  if (!Array.isArray(ids) || ids.length === 0) return [];
  const infos = await invokeAnki(url, "cardsInfo", { cards: ids.slice(0, 1) });
  const fields = infos?.[0]?.fields;
  if (!fields || typeof fields !== "object") return [];
  return Object.keys(fields);
}

export function guessAnkiFieldMap(fieldNames) {
  const pick = (patterns, fallback = "") => {
    for (const re of patterns) {
      const hit = fieldNames.find((name) => re.test(name));
      if (hit) return hit;
    }
    return fallback;
  };
  const char = pick([/^(expression|kanji|word|vocab|front|term|japanese)$/i, /kanji|word|front|expr/i], fieldNames[0] || "");
  const reading = pick([/^(reading|kana|furigana|hiragana|onyomi|pronunciation)$/i, /reading|kana|furigana/i]);
  const meaning = pick([/^(meaning|english|glossary|definition|back|translation)$/i, /meaning|eng|gloss|def|back/i], fieldNames.find((n) => n !== char && n !== reading) || "");
  const romaji = pick([/^romaji|kunyomi/i]);
  const example = pick([/^(sentence|example|context)/i, /sentence|example/i]);
  return { char, reading, romaji, meaning, example };
}

function mapAnkiInfoToCard(info, fieldMap, deckName) {
  const fields = info?.fields || {};
  const val = (key) => {
    const fieldName = fieldMap?.[key];
    return fieldName && fields[fieldName]?.value ? stripAnkiMarkup(fields[fieldName].value) : "";
  };

  const char = val("char");
  const meaning = val("meaning");
  if (!char || !meaning) return null;

  let media = { images: [], audio: [], videos: [] };
  Object.values(fields).forEach((f) => {
    if (f?.value) media = mergeMedia(media, extractAnkiMedia(f.value));
  });

  const reading = val("reading") || char;
  const romaji = val("romaji");
  const exampleJp = val("example");
  const isKanji = [...char].length === 1;
  const intervalDays = info.interval > 0 ? info.interval : 0;
  const ease = info.factor ? Number((info.factor / 1000).toFixed(2)) : 2.5;
  const reps = Number(info.reps) || 0;
  const lapses = Number(info.lapses) || 0;
  const state = info.queue === 0 ? "new" : intervalDays >= 21 ? "mastered" : info.queue === 2 ? "review" : "learning";

  return {
    card: {
      id: `jp-anki-${info.cardId}`,
      ankiCardId: info.cardId,
      ankiNoteId: info.note,
      source: "anki",
      type: isKanji ? "kanji" : "vocab",
      jlpt: deckName,
      topic: "anki",
      char: char.slice(0, 80),
      reading: reading.slice(0, 120),
      romaji: romaji.slice(0, 120),
      onyomi: reading.slice(0, 120),
      kunyomi: isKanji ? (romaji || "—").slice(0, 120) : "—",
      meaning: meaning.slice(0, 180),
      examples: exampleJp ? [{ jp: exampleJp.slice(0, 180), reading: "", en: "" }] : [],
      media,
    },
    srs: {
      reps,
      lapses,
      ease,
      intervalDays,
      state,
      dueAt: info.queue === 0 ? 0 : Date.now(),
    },
  };
}

/**
 * Fetches cards from an Anki deck via AnkiConnect v6.
 */
export async function syncAnkiDeckCards(config) {
  const safeDeck = String(config.deckName || "").replace(/"/g, '\\"');
  if (!safeDeck) throw new Error("Choose an Anki deck first.");

  let query = `deck:"${safeDeck}" -is:suspended`;
  if (config.queryFilter === "due") query += " is:due";
  else if (config.queryFilter === "dueOrNew") query += " (is:due OR is:new)";

  const cardIds = await invokeAnki(config.url, "findCards", { query });
  if (!Array.isArray(cardIds) || cardIds.length === 0) {
    return { cards: [], srsUpdates: {}, totalMatched: 0, fieldNames: [] };
  }

  const slice = cardIds.slice(0, MAX_SYNC_CARDS);
  const infos = await invokeAnki(config.url, "cardsInfo", { cards: slice });
  const fieldNames = infos?.[0]?.fields ? Object.keys(infos[0].fields) : [];
  const effectiveMap = config.fieldMap?.char && config.fieldMap?.meaning
    ? config.fieldMap
    : guessAnkiFieldMap(fieldNames);

  const cards = [];
  const srsUpdates = {};
  for (const info of infos || []) {
    const mapped = mapAnkiInfoToCard(info, effectiveMap, config.deckName);
    if (!mapped) continue;
    cards.push(mapped.card);
    srsUpdates[mapped.card.id] = mapped.srs;
  }

  return { cards, srsUpdates, totalMatched: cardIds.length, fieldNames, fieldMap: effectiveMap };
}

const RATING_TO_ANKI_EASE = { again: 1, hard: 2, good: 3, easy: 4 };

export async function submitAnkiAnswer(url, ankiCardId, rating) {
  const ease = RATING_TO_ANKI_EASE[rating];
  if (!ease || !Number.isFinite(Number(ankiCardId))) return false;
  const result = await invokeAnki(url, "answerCards", {
    answers: [{ cardId: Number(ankiCardId), ease }],
  });
  return Array.isArray(result) ? Boolean(result[0]) : Boolean(result);
}

export async function retrieveAnkiMediaFile(url, filename) {
  const cleanName = String(filename || "").split(/[\\/]/).pop()?.trim();
  if (!cleanName) throw new Error("Invalid media filename.");
  const b64 = await invokeAnki(url, "retrieveMediaFile", { filename: cleanName });
  if (!b64 || typeof b64 !== "string") throw new Error("Media file not found in Anki.");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  const mime = guessMimeFromFilename(cleanName);
  return { blob: new Blob([bytes], { type: mime }), mime, name: cleanName };
}

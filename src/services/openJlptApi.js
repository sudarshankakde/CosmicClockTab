import { BUILTIN_JP_LEVELS } from "../data/japanese/index.js";

const BASE_URL = "https://raw.githubusercontent.com/evanclan/OpenJLPT/main/data/json";
const REQUEST_TIMEOUT_MS = 12000;

export const OPEN_JLPT_COUNTS = {
  N5: { vocab: 674, kanji: 84 },
  N4: { vocab: 630, kanji: 169 },
  N3: { vocab: 1659, kanji: 387 },
  N2: { vocab: 1778, kanji: 398 },
  N1: { vocab: 3070, kanji: 1345 },
};

function inferTopicFromPos(posList = []) {
  const joined = Array.isArray(posList) ? posList.join(" ").toLowerCase() : "";
  if (/\bv1|\bv5|\bvk|\bvs-i|\bvt|\bvi/.test(joined)) return "verbs";
  if (/\badj-/.test(joined)) return "mind";
  if (/\badv|\bprt|\bexp|\bint/.test(joined)) return "basics";
  return "daily";
}

function cleanFuriganaString(raw) {
  return String(raw || "")
    .replace(/\{([^|{}]+)\|([^|{}]+)\}/g, "$1($2)")
    .trim();
}

export function mapOpenJlptVocab(item, fallbackLevel = "N5") {
  if (!item || !item.word) return null;
  const char = String(item.word).trim();
  const meanings = Array.isArray(item.meanings) ? item.meanings.filter(Boolean) : [];
  if (!char || meanings.length === 0) return null;
  const level = BUILTIN_JP_LEVELS.includes(item.level) ? item.level : fallbackLevel;
  const reading = String(item.reading || char).trim();
  const examples = Array.isArray(item.examples)
    ? item.examples.slice(0, 2).map((ex) => ({
        jp: String(ex.ja || "").trim(),
        reading: cleanFuriganaString(ex.furigana || ex.reading || ""),
        en: String(ex.en || "").trim(),
      })).filter((ex) => ex.jp)
    : [];

  return {
    id: `oj-v-${item.id || `${level}-${char}-${reading}`}`,
    source: "openjlpt",
    type: "vocab",
    jlpt: level,
    topic: inferTopicFromPos(item.pos),
    char,
    reading,
    romaji: String(item.romaji || "").trim(),
    onyomi: reading,
    kunyomi: "—",
    meaning: meanings.slice(0, 3).join("; "),
    story: "",
    examples,
  };
}

export function mapOpenJlptKanji(item, fallbackLevel = "N5") {
  if (!item || !item.character) return null;
  const char = String(item.character).trim();
  const meanings = Array.isArray(item.meanings) ? item.meanings.filter(Boolean) : [];
  if (!char || meanings.length === 0) return null;
  const level = BUILTIN_JP_LEVELS.includes(item.level) ? item.level : fallbackLevel;
  const onyomi = Array.isArray(item.onyomi) && item.onyomi.length > 0 ? item.onyomi.slice(0, 4).join(", ") : "—";
  const kunyomi = Array.isArray(item.kunyomi) && item.kunyomi.length > 0 ? item.kunyomi.slice(0, 4).join(", ") : "—";
  const words = Array.isArray(item.words) ? item.words.slice(0, 3) : [];
  const examples = words.map((w) => ({ jp: String(w), reading: "", en: "" }));

  return {
    id: `oj-k-${char}`,
    source: "openjlpt",
    type: "kanji",
    jlpt: level,
    topic: "basics",
    char,
    reading: kunyomi !== "—" ? kunyomi : onyomi,
    romaji: "",
    onyomi,
    kunyomi,
    meaning: meanings.slice(0, 3).join("; "),
    strokes: Number(item.strokes) || 0,
    radical: item.radical || "",
    story: "",
    examples,
  };
}

async function fetchJsonWithTimeout(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url.split("/").pop()}`);
    return await res.json();
  } catch (err) {
    if (err.name === "AbortError") throw new Error("Download timed out. Check your connection.");
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function downloadOpenJlptLevel(level) {
  if (!BUILTIN_JP_LEVELS.includes(level)) throw new Error(`Unsupported JLPT level: ${level}`);
  const slug = level.toLowerCase();
  const [rawVocab, rawKanji] = await Promise.all([
    fetchJsonWithTimeout(`${BASE_URL}/vocab/${slug}.json`),
    fetchJsonWithTimeout(`${BASE_URL}/kanji/${slug}.json`),
  ]);

  const vocabCards = (Array.isArray(rawVocab) ? rawVocab : []).map((v) => mapOpenJlptVocab(v, level)).filter(Boolean);
  const kanjiCards = (Array.isArray(rawKanji) ? rawKanji : []).map((k) => mapOpenJlptKanji(k, level)).filter(Boolean);

  return {
    level,
    cards: [...kanjiCards, ...vocabCards],
    vocabCount: vocabCards.length,
    kanjiCount: kanjiCards.length,
  };
}

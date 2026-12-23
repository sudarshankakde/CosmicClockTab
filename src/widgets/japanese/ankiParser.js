import { JP_TOPICS } from "../../data/japanese/index.js";
import { classifyMediaMime } from "../../services/mediaStore.js";
import { generateId } from "../../utils/format.js";

export function createEmptyMedia() {
  return { images: [], audio: [], videos: [] };
}

export function isSafeMediaUrl(raw) {
  const s = String(raw || "").trim();
  if (!s) return false;
  try {
    const u = new URL(s);
    if (u.protocol === "https:") return true;
    return u.protocol === "http:" && (u.hostname === "127.0.0.1" || u.hostname === "localhost");
  } catch {
    return false;
  }
}

function classifyMediaSrc(rawSrc) {
  const src = String(rawSrc || "").trim();
  if (!src) return null;
  if (/^(javascript|vbscript|data):/i.test(src)) return null;
  if (/^https?:\/\//i.test(src)) {
    return isSafeMediaUrl(src) ? { src, kind: "url", name: src.split("/").pop()?.split("?")[0] || src } : null;
  }
  const cleanName = src.split(/[\\/]/).pop()?.trim();
  return cleanName ? { src: cleanName, kind: "anki", name: cleanName } : null;
}

/**
 * Extracts image, audio, and video references from raw Anki field markup.
 */
export function extractAnkiMedia(raw) {
  const media = createEmptyMedia();
  const text = String(raw ?? "");
  if (!text) return media;

  const seen = new Set();
  const push = (bucket, rawSrc) => {
    const item = classifyMediaSrc(rawSrc);
    if (!item) return;
    const key = `${bucket}:${item.src}`;
    if (seen.has(key)) return;
    seen.add(key);
    media[bucket].push(item);
  };

  for (const m of text.matchAll(/\[sound:([^\]]+)\]/gi)) {
    const bucket = classifyMediaMime(m[1]) || "audio";
    push(bucket, m[1]);
  }
  for (const m of text.matchAll(/<img[^>]+src\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi)) {
    push("images", m[1] || m[2] || m[3]);
  }
  for (const m of text.matchAll(/<(?:video|source)[^>]+src\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi)) {
    const rawSrc = m[1] || m[2] || m[3];
    const bucket = classifyMediaMime(rawSrc) || "videos";
    push(bucket, rawSrc);
  }
  for (const m of text.matchAll(/<audio[^>]+src\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi)) {
    push("audio", m[1] || m[2] || m[3]);
  }

  return media;
}

export function mergeMedia(base, extra) {
  const out = createEmptyMedia();
  const addAll = (target, srcObj) => {
    if (!srcObj || typeof srcObj !== "object") return;
    ["images", "audio", "videos"].forEach((bucket) => {
      (Array.isArray(srcObj[bucket]) ? srcObj[bucket] : []).forEach((item) => {
        if (!item || !item.src) return;
        if (!target[bucket].some((x) => x.src === item.src && x.kind === item.kind)) {
          target[bucket].push({ ...item });
        }
      });
    });
  };
  addAll(out, base);
  addAll(out, extra);
  return out;
}

export function countCardMedia(card) {
  const m = card?.media;
  if (!m) return 0;
  return (m.images?.length || 0) + (m.audio?.length || 0) + (m.videos?.length || 0);
}

/**
 * Safely strips HTML markup, Anki [sound:...] markers, and cloze syntax
 * without ever injecting untrusted HTML into the live DOM.
 */
export function stripAnkiMarkup(raw) {
  let text = String(raw ?? "");
  text = text.replace(/\[sound:[^\]]*\]/gi, " ");
  text = text.replace(/\{\{c\d+::([^:}]+)(?:::[^}]*)?\}\}/gi, "$1");
  text = text.replace(/<br\s*\/?>/gi, " / ");

  if (typeof DOMParser !== "undefined" && text.includes("<")) {
    const doc = new DOMParser().parseFromString(`<body>${text}</body>`, "text/html");
    text = doc.body.textContent || "";
  } else {
    text = text.replace(/<[^>]+>/g, " ");
  }

  return text.replace(/\s+/g, " ").trim();
}

export function extractAnkiFurigana(raw) {
  const clean = stripAnkiMarkup(raw);
  const match = clean.match(/([\u4e00-\u9faf々]+)\[([^\]]+)\]/);
  if (!match) return { text: clean, reading: "" };
  const stripped = clean.replace(/([\u4e00-\u9faf々]+)\[[^\]]+\]/g, "$1");
  return { text: stripped, reading: match[2].trim() };
}

function splitDelimitedLine(line, delimiter) {
  const cells = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"' && line[i + 1] === '"') {
      cur += '"';
      i += 1;
    } else if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === delimiter && !inQuotes) {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

const SEPARATOR_NAMES = {
  tab: "\t",
  comma: ",",
  semicolon: ";",
  pipe: "|",
  space: " ",
};

/**
 * Parses an Anki plain-text export (.txt/.tsv) or generic .csv into structured rows + metadata.
 */
export function parseDelimitedTable(rawText, filename = "") {
  const rawLines = String(rawText || "").split(/\r?\n/);
  const meta = { separator: null, deckCol: -1, tagsCol: -1, html: false };
  const dataLines = [];

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith("#")) {
      const m = trimmed.match(/^#([a-z ]+):(.+)$/i);
      if (m) {
        const key = m[1].trim().toLowerCase();
        const val = m[2].trim();
        if (key === "separator") meta.separator = SEPARATOR_NAMES[val.toLowerCase()] || val;
        else if (key === "deck column") meta.deckCol = Math.max(0, Number(val) - 1);
        else if (key === "tags column") meta.tagsCol = Math.max(0, Number(val) - 1);
        else if (key === "html") meta.html = val.toLowerCase() === "true";
      }
      continue;
    }
    dataLines.push(line);
  }

  if (dataLines.length === 0) {
    return { rows: [], delimiter: ",", columnCount: 0, hasHeader: false, meta };
  }

  let delimiter = meta.separator;
  if (!delimiter) {
    const sample = dataLines[0];
    const ext = filename.toLowerCase();
    if (ext.endsWith(".tsv") || (sample.includes("\t") && sample.split("\t").length >= 2)) {
      delimiter = "\t";
    } else if (sample.includes(";") && !sample.includes(",")) {
      delimiter = ";";
    } else {
      delimiter = ",";
    }
  }

  const rows = dataLines.map((line) => splitDelimitedLine(line, delimiter));
  const columnCount = rows.reduce((max, r) => Math.max(max, r.length), 0);
  const firstLower = rows[0].map((c) => c.toLowerCase());
  const hasHeader =
    meta.separator === null &&
    firstLower.some((c) => ["char", "word", "front", "kanji", "expression", "meaning", "english", "back"].includes(c));

  return { rows, delimiter, columnCount, hasHeader, meta };
}

export function guessImportColumnMap(table) {
  const { rows, hasHeader, columnCount, meta } = table;
  const map = { char: 0, reading: -1, romaji: -1, meaning: columnCount > 1 ? 1 : -1, level: meta.deckCol, type: -1, topic: -1, example: -1, story: -1 };

  if (hasHeader && rows[0]) {
    rows[0].forEach((raw, idx) => {
      const h = raw.toLowerCase();
      if (/^(char|word|front|kanji|expression|vocab|term)$/.test(h)) map.char = idx;
      else if (/^(reading|kana|furigana|onyomi)$/.test(h)) map.reading = idx;
      else if (/^(romaji|kunyomi)$/.test(h)) map.romaji = idx;
      else if (/^(meaning|english|definition|back|glossary)$/.test(h)) map.meaning = idx;
      else if (/^(level|jlpt|deck)$/.test(h)) map.level = idx;
      else if (/^type$/.test(h)) map.type = idx;
      else if (/^(topic|category|tag|tags)$/.test(h)) map.topic = idx;
      else if (/^(example|sentence)$/.test(h)) map.example = idx;
      else if (/^(story|mnemonic|note|hint)$/.test(h)) map.story = idx;
    });
  } else if (columnCount >= 4) {
    // Common CSV order: char, reading, romaji, meaning, [level, type, topic]
    const looksLikeKana = /[\u3040-\u30ff]/.test(rows[0]?.[1] || "");
    if (looksLikeKana && /^[a-z\s'-]+$/i.test(rows[0]?.[2] || "")) {
      map.reading = 1;
      map.romaji = 2;
      map.meaning = 3;
      if (columnCount >= 5) map.level = 4;
      if (columnCount >= 6) map.type = 5;
      if (columnCount >= 7) map.topic = 6;
    }
  }
  return map;
}

export function buildCardFingerprint(char, meaning) {
  return `${String(char || "").trim().toLowerCase()}|${String(meaning || "").trim().toLowerCase()}`;
}

export function buildCardsFromTable({ rows, columnMap, skipHeader = false, defaultDeck = "Custom", existingFingerprints = null }) {
  const start = skipHeader ? 1 : 0;
  const seen = new Set(existingFingerprints || []);
  const cards = [];
  let skippedDupes = 0;

  for (let i = start; i < rows.length; i += 1) {
    const cols = rows[i];
    const pick = (key) => {
      const idx = columnMap[key];
      return idx >= 0 && idx < cols.length ? stripAnkiMarkup(cols[idx]) : "";
    };

    const rawChar = pick("char");
    const meaning = pick("meaning");
    const rawRowMedia = mergeMedia(
      extractAnkiMedia(columnMap.char >= 0 ? cols[columnMap.char] : ""),
      mergeMedia(
        extractAnkiMedia(columnMap.meaning >= 0 ? cols[columnMap.meaning] : ""),
        mergeMedia(
          extractAnkiMedia(columnMap.reading >= 0 ? cols[columnMap.reading] : ""),
          extractAnkiMedia(columnMap.example >= 0 ? cols[columnMap.example] : "")
        )
      )
    );
    if (!rawChar || !meaning) continue;

    const { text: char, reading: furiganaReading } = extractAnkiFurigana(rawChar);
    if (!char) continue;

    const fp = buildCardFingerprint(char, meaning);
    if (seen.has(fp)) {
      skippedDupes += 1;
      continue;
    }
    seen.add(fp);

    const reading = pick("reading") || furiganaReading || char;
    const romaji = pick("romaji");
    const jlpt = (pick("level") || defaultDeck || "Custom").slice(0, 28);
    const rawType = pick("type").toLowerCase();
    const isKanji = rawType === "kanji" || (!rawType && [...char].length === 1);
    const rawTopic = pick("topic").toLowerCase();
    const exampleJp = pick("example");
    const story = pick("story");

    cards.push({
      id: generateId("jp-custom"),
      source: "custom",
      type: isKanji ? "kanji" : "vocab",
      jlpt,
      topic: JP_TOPICS.includes(rawTopic) ? rawTopic : "basics",
      char: char.slice(0, 80),
      reading: reading.slice(0, 120),
      romaji: romaji.slice(0, 120),
      onyomi: reading.slice(0, 120),
      kunyomi: isKanji ? (romaji || "—").slice(0, 120) : "—",
      meaning: meaning.slice(0, 180),
      story: story.slice(0, 420),
      examples: exampleJp ? [{ jp: exampleJp.slice(0, 180), reading: "", en: "" }] : [],
      media: rawRowMedia,
    });
  }

  return { cards, skippedDupes };
}

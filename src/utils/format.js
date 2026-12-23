export function toBoolean(value, fallback = false) {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return fallback;
}

export function safeJsonParse(raw, fallback) {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function formatDuration(totalSeconds) {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function parseDurationInput(raw) {
  const trimmed = String(raw || "").trim();
  const match = trimmed.match(/^(\d+)(?::([0-5]?\d))?$/);
  if (!match) return { ok: false, error: "Use MM:SS or MM format (e.g. 7:30 or 25)." };

  const minutes = parseInt(match[1], 10);
  const seconds = match[2] ? parseInt(match[2], 10) : 0;
  const totalSeconds = minutes * 60 + seconds;
  if (totalSeconds < 5 || totalSeconds > 180 * 60) {
    return { ok: false, error: "Enter between 0:05 and 180:00." };
  }
  return { ok: true, totalSeconds };
}

export function debounce(fn, delayMs = 400) {
  let timerId = null;
  return (...args) => {
    if (timerId) clearTimeout(timerId);
    timerId = setTimeout(() => fn(...args), delayMs);
  };
}

export function getGreetingText(date, name = "") {
  const hour = date.getHours();
  let phrase = "Good evening";
  if (hour < 5) phrase = "Good night";
  else if (hour < 12) phrase = "Good morning";
  else if (hour < 17) phrase = "Good afternoon";
  const cleanName = name.trim();
  return cleanName ? `${phrase}, ${cleanName}` : phrase;
}

export function getTodayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function hashString(input) {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function sanitizeFilename(name, fallback = "note") {
  const cleaned = String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || fallback;
}

export function normalizeUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function getFaviconUrl(url) {
  try {
    const host = new URL(url).hostname;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;
  } catch {
    return null;
  }
}

export function generateId(prefix = "id") {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function formatTemp(celsius, unit = "celsius") {
  if (!Number.isFinite(celsius)) return "--°";
  const value = unit === "fahrenheit" ? celsius * (9 / 5) + 32 : celsius;
  return `${Math.round(value)}°`;
}

export function formatWindSpeed(kmh, unit = "celsius") {
  if (!Number.isFinite(kmh)) return "--";
  if (unit === "fahrenheit") {
    return `${Math.round(kmh * 0.621371)} mph`;
  }
  return `${Math.round(kmh)} km/h`;
}

export function countWordsAndChars(text) {
  const clean = String(text || "").trim();
  const words = clean ? clean.split(/\s+/).length : 0;
  return { words, chars: text.length };
}

export function mergeWidgetOrder(savedOrder, defaultOrder) {
  const validSaved = Array.isArray(savedOrder)
    ? savedOrder.filter((key, idx) => defaultOrder.includes(key) && savedOrder.indexOf(key) === idx)
    : [];
  const missing = defaultOrder.filter((key) => !validSaved.includes(key));
  return [...validSaved, ...missing];
}

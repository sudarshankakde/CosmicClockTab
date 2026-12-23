import { BUILTIN_JP_LEVELS } from "../../data/japanese/index.js";
import { DEFAULT_ANKI_CONFIG, submitAnkiAnswer, syncAnkiDeckCards } from "../../services/ankiApi.js";
import { deleteJlptPack, getAllJlptPacks, saveJlptPack } from "../../services/jlptPackStore.js";
import { deleteMediaRecord } from "../../services/mediaStore.js";
import { downloadOpenJlptLevel } from "../../services/openJlptApi.js";
import { storage } from "../../services/storage.js";
import { getTodayKey } from "../../utils/format.js";
import { buildCardFingerprint } from "./ankiParser.js";
import {
  DEFAULT_DECK_SETTINGS,
  buildDeckSummaries,
  computeNextSrs,
  createMasteredRecord,
  formatDeckExport,
  formatIntervalLabel,
  getCardMastery,
  getKanjiHeatmapUrl,
  isCardLeech,
  parseStudyCsv,
  pruneBuriedMap,
  sanitizeImportedCard,
  shuffleList,
  sortStudyDeck,
  speakJapaneseCard,
} from "./studyHelpers.js";

export { DEFAULT_DECK_SETTINGS, computeNextSrs, formatIntervalLabel, getCardMastery, getKanjiHeatmapUrl, isCardLeech, parseStudyCsv, sanitizeImportedCard, shuffleList, speakJapaneseCard };

export const DEFAULT_JP_PREFS = {
  view: "study",
  mode: "all",
  levels: [...BUILTIN_JP_LEVELS],
  topics: [],
  pool: "all",
  frontSide: "jp",
  sortOrder: "level",
  showHint: true,
  showRomaji: true,
  showStory: true,
  autoSpeak: false,
  showMediaOnFront: true,
  showMediaOnBack: true,
  dailyGoal: 20,
};

export function createStudyStore() {
  let prefs = { ...DEFAULT_JP_PREFS };
  let progress = { cards: {}, favorites: [], reviewedDate: getTodayKey(), reviewedToday: 0, newTodayByDeck: {}, buried: {}, streak: 0, lastStudyDate: "" };
  let favoriteSet = new Set();
  let customCards = [];
  let ankiCards = [];
  let packCards = [];
  let installedPacks = {};
  let customDecks = [];
  let disabledIds = new Set();
  let cardOverrides = {};
  let deckSettings = {};
  let ankiConfig = { ...DEFAULT_ANKI_CONFIG };
  let cachedAllCards = null;

  const invalidateCache = () => { cachedAllCards = null; };
  const persist = (key, value) => storage.set({ [key]: typeof value === "string" ? value : JSON.stringify(value) });
  const persistPrefs = () => persist("jpStudyPrefs", prefs);
  const persistProgress = () => persist("jpStudyProgress", progress);
  const persistCustomCards = () => persist("jpCustomCards", customCards);
  const persistAnkiCards = () => persist("jpAnkiCards", ankiCards);
  const persistCustomDecks = () => persist("jpCustomDecks", customDecks);
  const persistDisabled = () => persist("jpDisabledIds", [...disabledIds]);
  const persistOverrides = () => persist("jpCardOverrides", cardOverrides);
  const persistDeckSettings = () => persist("jpDeckSettings", deckSettings);
  const persistAnkiConfig = () => persist("jpAnkiConfig", ankiConfig);

  function getDeckConfig(deckName) {
    return { ...DEFAULT_DECK_SETTINGS, sortOrder: prefs.sortOrder, ...(deckSettings[deckName] || {}) };
  }

  function getLevels() {
    const extra = new Set(customDecks);
    customCards.forEach((c) => c.jlpt && !BUILTIN_JP_LEVELS.includes(c.jlpt) && extra.add(c.jlpt));
    ankiCards.forEach((c) => c.jlpt && !BUILTIN_JP_LEVELS.includes(c.jlpt) && extra.add(c.jlpt));
    return [...BUILTIN_JP_LEVELS, ...extra];
  }

  function getAllCards() {
    if (cachedAllCards) return cachedAllCards;
    // Zero hardcoded local cards: all cards come from downloaded packs, Anki, imports, or custom entries
    cachedAllCards = [...packCards, ...customCards, ...ankiCards].map((c) =>
      cardOverrides[c.id] ? { ...c, ...cardOverrides[c.id] } : c
    );
    return cachedAllCards;
  }

  function ensureTodayCounter() {
    const today = getTodayKey();
    if (progress.reviewedDate !== today) {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      if (progress.lastStudyDate !== getTodayKey(y) && progress.lastStudyDate !== today) progress.streak = 0;
      progress.reviewedDate = today;
      progress.reviewedToday = 0;
      progress.newTodayByDeck = {};
    }
    if (!progress.newTodayByDeck || typeof progress.newTodayByDeck !== "object") progress.newTodayByDeck = {};
    progress.buried = pruneBuriedMap(progress.buried, today);
  }

  function getCardBucket(card, now = Date.now()) {
    const rec = progress.cards[card.id];
    if (!rec || (!rec.reps && !rec.lapses)) return "new";
    if (!Number.isFinite(rec.dueAt) || rec.dueAt <= now) {
      return rec.state === "learning" || rec.reps === 0 ? "learn" : "due";
    }
    return "scheduled";
  }

  function getActiveDeck({ shuffle = false } = {}) {
    ensureTodayCounter();
    const now = Date.now();
    const levelSet = new Set(prefs.levels);
    const topicSet = new Set(prefs.topics);
    const newSeenPerDeck = { ...progress.newTodayByDeck };

    const list = getAllCards().filter((card) => {
      if (disabledIds.has(card.id) || progress.buried[card.id]) return false;
      if (prefs.mode !== "all" && card.type !== prefs.mode) return false;
      if (levelSet.size > 0 && !levelSet.has(card.jlpt)) return false;
      if (topicSet.size > 0 && !topicSet.has(card.topic || "basics")) return false;
      const bucket = getCardBucket(card, now);
      if (prefs.pool === "due" && bucket !== "due" && bucket !== "learn") return false;
      if (prefs.pool === "starred" && !favoriteSet.has(card.id)) return false;
      if (prefs.pool === "new" && bucket !== "new") return false;
      if (prefs.pool === "custom" && !card.id.startsWith("jp-custom-")) return false;
      if (prefs.pool === "anki" && card.source !== "anki") return false;
      if (prefs.pool === "all" && bucket === "new") {
        const cap = getDeckConfig(card.jlpt).newPerDay;
        if ((newSeenPerDeck[card.jlpt] || 0) >= cap) return false;
        newSeenPerDeck[card.jlpt] = (newSeenPerDeck[card.jlpt] || 0) + 1;
      }
      return true;
    });
    return sortStudyDeck(list, progress.cards, shuffle ? "random" : prefs.sortOrder, now);
  }

  function getDeckSummaries() {
    ensureTodayCounter();
    return buildDeckSummaries({ levels: getLevels(), allCards: getAllCards(), disabledIds, ankiDeckName: ankiConfig.deckName, getBucket: getCardBucket });
  }

  function getStats() {
    ensureTodayCounter();
    const now = Date.now();
    let totalActive = 0, dueCount = 0, learnedCount = 0;
    for (const c of getAllCards()) {
      if (disabledIds.has(c.id)) continue;
      totalActive += 1;
      const b = getCardBucket(c, now);
      if (b === "due" || b === "learn") dueCount += 1;
      if (b !== "new") learnedCount += 1;
    }
    return { totalActive, dueCount, learnedCount, reviewedToday: progress.reviewedToday, dailyGoal: prefs.dailyGoal, streak: progress.streak || 0 };
  }

  async function loadInstalledPacks() {
    const packs = await getAllJlptPacks();
    const nextMeta = {};
    const combined = [];
    packs.forEach((p) => {
      if (!Array.isArray(p.cards)) return;
      nextMeta[p.level] = { count: p.cards.length, vocabCount: p.vocabCount || 0, kanjiCount: p.kanjiCount || 0, updatedAt: p.updatedAt || 0 };
      combined.push(...p.cards);
    });
    installedPacks = nextMeta;
    packCards = combined;
    invalidateCache();
    return nextMeta;
  }

  async function installLevelPack(level) {
    const downloaded = await downloadOpenJlptLevel(level);
    await saveJlptPack(downloaded);
    await loadInstalledPacks();
    return downloaded;
  }

  async function removeLevelPack(level) {
    await deleteJlptPack(level);
    await loadInstalledPacks();
  }

  async function rateCard(card, rating) {
    ensureTodayCounter();
    const wasNew = getCardBucket(card) === "new";
    progress.cards[card.id] = computeNextSrs(progress.cards[card.id], rating);
    progress.reviewedToday += 1;
    if (wasNew) progress.newTodayByDeck[card.jlpt] = (progress.newTodayByDeck[card.jlpt] || 0) + 1;
    const today = getTodayKey();
    if (progress.lastStudyDate !== today) { progress.streak = (progress.streak || 0) + 1; progress.lastStudyDate = today; }
    await persistProgress();
    let ankiSynced = null;
    if (card.source === "anki" && ankiConfig.syncRatings && ankiConfig.enabled) {
      try { ankiSynced = await submitAnkiAnswer(ankiConfig.url, card.ankiCardId, rating); } catch { ankiSynced = false; }
    }
    return { record: progress.cards[card.id], ankiSynced };
  }

  async function setCardOverride(cardId, patch) {
    if (cardId.startsWith("jp-custom-")) {
      const target = customCards.find((c) => c.id === cardId);
      if (target) { Object.assign(target, patch); invalidateCache(); await persistCustomCards(); }
      return;
    }
    cardOverrides[cardId] = { ...(cardOverrides[cardId] || {}), ...patch };
    invalidateCache();
    await persistOverrides();
  }

  async function appendCards(incoming) {
    const newLevels = new Set();
    incoming.forEach((c) => {
      customCards.push(c);
      if (!BUILTIN_JP_LEVELS.includes(c.jlpt) && !customDecks.includes(c.jlpt)) newLevels.add(c.jlpt);
    });
    invalidateCache();
    if (newLevels.size > 0) {
      customDecks.push(...newLevels);
      newLevels.forEach((l) => { if (prefs.levels.length > 0 && !prefs.levels.includes(l)) prefs.levels.push(l); });
      await Promise.all([persistCustomDecks(), persistPrefs()]);
    }
    await persistCustomCards();
    return incoming.length;
  }

  async function deleteCustomCard(cardId) {
    const target = customCards.find((c) => c.id === cardId);
    if (target?.media) {
      for (const b of ["images", "audio", "videos"]) {
        for (const it of target.media[b] || []) { if (it.kind === "idb") await deleteMediaRecord(it.src); }
      }
    }
    customCards = customCards.filter((c) => c.id !== cardId);
    disabledIds.delete(cardId);
    favoriteSet.delete(cardId);
    progress.favorites = [...favoriteSet];
    delete progress.cards[cardId];
    invalidateCache();
    await Promise.all([persistCustomCards(), persistDisabled(), persistProgress()]);
  }

  function applyState({ savedPrefs, savedProgress, savedCustom, savedDecks, savedDisabled, savedOverrides, savedDeckSettings, savedAnkiConfig, savedAnkiCards }) {
    if (savedPrefs && typeof savedPrefs === "object") {
      prefs = {
        ...DEFAULT_JP_PREFS, ...savedPrefs,
        levels: Array.isArray(savedPrefs.levels) ? savedPrefs.levels : [...DEFAULT_JP_PREFS.levels],
        topics: Array.isArray(savedPrefs.topics) ? savedPrefs.topics : [],
        dailyGoal: Math.max(5, Math.min(200, Number(savedPrefs.dailyGoal) || 20)),
      };
    }
    if (savedProgress && typeof savedProgress === "object") {
      progress = {
        cards: savedProgress.cards && typeof savedProgress.cards === "object" ? savedProgress.cards : {},
        favorites: Array.isArray(savedProgress.favorites) ? savedProgress.favorites : [],
        reviewedDate: savedProgress.reviewedDate || getTodayKey(),
        reviewedToday: Number.isFinite(savedProgress.reviewedToday) ? savedProgress.reviewedToday : 0,
        newTodayByDeck: savedProgress.newTodayByDeck && typeof savedProgress.newTodayByDeck === "object" ? savedProgress.newTodayByDeck : {},
        buried: pruneBuriedMap(savedProgress.buried, getTodayKey()),
        streak: Number.isFinite(savedProgress.streak) ? savedProgress.streak : 0,
        lastStudyDate: savedProgress.lastStudyDate || "",
      };
    }
    favoriteSet = new Set(progress.favorites);
    customCards = Array.isArray(savedCustom) ? savedCustom : [];
    ankiCards = Array.isArray(savedAnkiCards) ? savedAnkiCards : [];
    customDecks = Array.isArray(savedDecks) ? savedDecks : [];
    disabledIds = new Set(Array.isArray(savedDisabled) ? savedDisabled : []);
    cardOverrides = savedOverrides && typeof savedOverrides === "object" ? savedOverrides : {};
    deckSettings = savedDeckSettings && typeof savedDeckSettings === "object" ? savedDeckSettings : {};
    ankiConfig = { ...DEFAULT_ANKI_CONFIG, ...(savedAnkiConfig && typeof savedAnkiConfig === "object" ? savedAnkiConfig : {}) };
    invalidateCache();
  }

  return {
    getPrefs: () => ({ ...prefs, levels: [...prefs.levels], topics: [...prefs.topics] }),
    getProgress: () => progress,
    getAnkiConfig: () => ({ ...ankiConfig, fieldMap: { ...ankiConfig.fieldMap } }),
    getInstalledPacks: () => ({ ...installedPacks }),
    getDeckConfig, getDeckSummaries, getLevels, getAllCards, getActiveDeck, getStats,
    getExistingFingerprints: () => new Set(getAllCards().map((c) => buildCardFingerprint(c.char, c.meaning))),
    isDisabled: (id) => disabledIds.has(id),
    isFavorite: (id) => favoriteSet.has(id),
    isBuried: (id) => { ensureTodayCounter(); return Boolean(progress.buried[id]); },
    getBuriedCount: () => { ensureTodayCounter(); return Object.keys(progress.buried).length; },
    getMastery: (id) => getCardMastery(progress.cards[id]),
    isLeech: (id) => isCardLeech(progress.cards[id]),
    loadInstalledPacks, installLevelPack, removeLevelPack, rateCard, setCardOverride, appendCards, deleteCustomCard, applyState,
    updatePrefs: async (patch) => { prefs = { ...prefs, ...patch }; await persistPrefs(); },
    updateAnkiConfig: async (patch) => { ankiConfig = { ...ankiConfig, ...patch }; await persistAnkiConfig(); },
    clearAnkiCards: async () => { ankiCards = []; ankiConfig = { ...ankiConfig, enabled: false, lastSyncAt: 0 }; invalidateCache(); await Promise.all([persistAnkiCards(), persistAnkiConfig()]); },
    updateDeckSettings: async (name, patch) => { deckSettings[name] = { ...getDeckConfig(name), ...patch }; await persistDeckSettings(); },
    toggleFavorite: async (id) => { if (favoriteSet.has(id)) favoriteSet.delete(id); else favoriteSet.add(id); progress.favorites = [...favoriteSet]; await persistProgress(); },
    toggleDisabled: async (id) => { if (disabledIds.has(id)) disabledIds.delete(id); else disabledIds.add(id); await persistDisabled(); },
    setCardsDisabled: async (ids, isDisabled) => { ids.forEach((id) => (isDisabled ? disabledIds.add(id) : disabledIds.delete(id))); await persistDisabled(); },
    buryCard: async (id) => { ensureTodayCounter(); progress.buried[id] = getTodayKey(); await persistProgress(); },
    unburyAll: async () => { progress.buried = {}; await persistProgress(); },
    resetCardProgress: async (id) => { delete progress.cards[id]; delete progress.buried?.[id]; await persistProgress(); },
    markCardMastered: async (id) => { ensureTodayCounter(); progress.cards[id] = createMasteredRecord(); delete progress.buried[id]; await persistProgress(); },
    addCustomCard: async (raw) => { const clean = sanitizeImportedCard(raw); if (!clean) return null; await appendCards([clean]); return clean; },
    updateCustomCard: async (cardId, patch) => { const i = customCards.findIndex((c) => c.id === cardId); if (i < 0) return false; customCards[i] = { ...customCards[i], ...patch }; invalidateCache(); await persistCustomCards(); return true; },
    addCustomDeck: async (rawName) => { const n = String(rawName || "").trim().slice(0, 28); if (!n || BUILTIN_JP_LEVELS.includes(n) || customDecks.includes(n)) return null; customDecks.push(n); if (prefs.levels.length > 0 && !prefs.levels.includes(n)) prefs.levels.push(n); await Promise.all([persistCustomDecks(), persistPrefs()]); return n; },
    deleteCustomDeck: async (name) => { customDecks = customDecks.filter((d) => d !== name); prefs.levels = prefs.levels.filter((l) => l !== name); customCards = customCards.map((c) => (c.jlpt === name ? { ...c, jlpt: "N5" } : c)); delete deckSettings[name]; invalidateCache(); await Promise.all([persistCustomDecks(), persistPrefs(), persistCustomCards(), persistDeckSettings()]); },
    syncFromAnki: async (nextConfig = null) => {
      if (nextConfig) ankiConfig = { ...ankiConfig, ...nextConfig };
      const result = await syncAnkiDeckCards(ankiConfig);
      ankiCards = result.cards;
      Object.entries(result.srsUpdates).forEach(([id, srs]) => { progress.cards[id] = srs; });
      ankiConfig = { ...ankiConfig, enabled: true, fieldMap: result.fieldMap || ankiConfig.fieldMap, lastSyncAt: Date.now() };
      if (prefs.levels.length > 0 && !prefs.levels.includes(ankiConfig.deckName)) prefs.levels.push(ankiConfig.deckName);
      invalidateCache();
      await Promise.all([persistAnkiCards(), persistProgress(), persistAnkiConfig(), persistPrefs()]);
      return result;
    },
    exportDeckText: (format = "json") => formatDeckExport({ format, activeCards: getAllCards().filter((c) => !disabledIds.has(c.id)), customDecks, deckSettings, customCards }),
    resetProgress: async () => { progress = { cards: {}, favorites: [], reviewedDate: getTodayKey(), reviewedToday: 0, newTodayByDeck: {}, buried: {}, streak: 0, lastStudyDate: "" }; favoriteSet = new Set(); await persistProgress(); },
  };
}

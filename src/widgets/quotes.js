import { DEFAULT_QUOTE_CATEGORIES } from "../config/defaults.js";
import { BUILTIN_QUOTES } from "../data/quotes/index.js";
import { storage } from "../services/storage.js";
import { showToast } from "../ui/toast.js";
import { setTrustedSvg } from "../utils/dom.js";
import { generateId, getTodayKey, hashString } from "../utils/format.js";
import { STAR_FILLED_SVG, STAR_OUTLINE_SVG } from "../utils/icons.js";

const LIVE_QUOTE_API = "https://dummyjson.com/quotes/random";
const MAX_RECENT = 25;

export function createQuotesWidget({ onStateChange } = {}) {
  const quoteTextEl = document.getElementById("quoteText");
  const quoteAuthorEl = document.getElementById("quoteAuthor");
  const quoteBadgeEl = document.getElementById("quoteCategoryBadge");
  const prevBtn = document.getElementById("quotePrevBtn");
  const refreshBtn = document.getElementById("quoteRefreshBtn");
  const favBtn = document.getElementById("quoteFavBtn");
  const copyBtn = document.getElementById("quoteCopyBtn");

  const state = {
    categories: [...DEFAULT_QUOTE_CATEGORIES],
    mode: "random", // "random" | "daily" | "rotate"
    rotateMinutes: 15,
    favoritesOnly: false,
    liveApi: false,
    favorites: [],
    customQuotes: [],
    recentIds: [],
    lastDailyKey: "",
    lastDailyId: "",
  };

  let currentQuote = null;
  let sessionHistory = [];
  let historyIndex = -1;
  let rotateTimerId = null;
  let fadeTimeoutId = null;

  function notify() {
    if (onStateChange) onStateChange(getState());
  }

  function getAllQuotes() {
    return [...BUILTIN_QUOTES, ...state.customQuotes];
  }

  function getFilteredPool() {
    const selected = new Set(state.categories);
    const favSet = new Set(state.favorites);
    let pool = getAllQuotes().filter((q) => selected.has(q.category));
    if (state.favoritesOnly) {
      pool = pool.filter((q) => favSet.has(q.id));
    }
    return pool;
  }

  function formatCategoryLabel(category) {
    if (!category) return "Cosmic";
    return category.charAt(0).toUpperCase() + category.slice(1);
  }

  function syncButtons() {
    if (prevBtn) prevBtn.disabled = historyIndex <= 0;
    if (favBtn) {
      const isFav = Boolean(currentQuote && state.favorites.includes(currentQuote.id));
      favBtn.classList.toggle("is-active", isFav);
      favBtn.title = isFav ? "Remove from favorites" : "Save to favorites";
      favBtn.disabled = !currentQuote;
      setTrustedSvg(favBtn, isFav ? STAR_FILLED_SVG : STAR_OUTLINE_SVG);
    }
    if (copyBtn) copyBtn.disabled = !currentQuote;
  }

  function renderQuote(quote, animate = true) {
    currentQuote = quote;
    if (!quoteTextEl || !quoteAuthorEl) return;

    const writeContent = () => {
      if (!quote) {
        quoteTextEl.textContent = state.favoritesOnly
          ? "No favorite quotes yet. Star a quote to build your collection."
          : "No quotes match your selected categories.";
        quoteAuthorEl.textContent = "";
        if (quoteBadgeEl) {
          quoteBadgeEl.textContent = state.favoritesOnly ? "Favorites" : "Empty";
        }
      } else {
        quoteTextEl.textContent = `"${quote.text}"`;
        const authorLine = quote.source ? `${quote.author} · ${quote.source}` : quote.author;
        quoteAuthorEl.textContent = `— ${authorLine}`;
        if (quoteBadgeEl) {
          quoteBadgeEl.textContent = formatCategoryLabel(quote.category);
        }
      }
      quoteTextEl.style.opacity = "1";
      quoteAuthorEl.style.opacity = "1";
      syncButtons();
    };

    if (fadeTimeoutId) clearTimeout(fadeTimeoutId);
    if (!animate) {
      writeContent();
      return;
    }

    quoteTextEl.style.opacity = "0";
    quoteAuthorEl.style.opacity = "0";
    fadeTimeoutId = setTimeout(writeContent, 200);
  }

  function pushHistory(quote) {
    if (!quote) return;
    if (historyIndex < sessionHistory.length - 1) {
      sessionHistory = sessionHistory.slice(0, historyIndex + 1);
    }
    if (sessionHistory[sessionHistory.length - 1]?.id !== quote.id) {
      sessionHistory.push(quote);
      if (sessionHistory.length > 30) sessionHistory.shift();
      historyIndex = sessionHistory.length - 1;
    }
  }

  function pickFromShuffleBag(pool) {
    if (pool.length === 0) return null;
    if (pool.length === 1) return pool[0];
    const recentSet = new Set(state.recentIds);
    let candidates = pool.filter((q) => !recentSet.has(q.id));
    if (candidates.length === 0) {
      state.recentIds = currentQuote ? [currentQuote.id] : [];
      candidates = pool.filter((q) => q.id !== currentQuote?.id);
    }
    const chosen = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
    state.recentIds = [...state.recentIds.filter((id) => id !== chosen.id), chosen.id].slice(-MAX_RECENT);
    storage.set({ quoteRecentIds: JSON.stringify(state.recentIds) });
    return chosen;
  }

  async function fetchLiveQuote() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const res = await fetch(LIVE_QUOTE_API, { signal: controller.signal });
      if (!res.ok) return null;
      const data = await res.json();
      if (typeof data?.quote !== "string" || !data.quote.trim()) return null;
      return {
        id: `live-${data.id ?? Date.now()}`,
        text: data.quote.trim(),
        author: typeof data.author === "string" && data.author.trim() ? data.author.trim() : "Unknown",
        category: "live",
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function showNextQuote({ animate = true, forceRandom = false } = {}) {
    if (state.liveApi && !state.favoritesOnly && (forceRandom || state.mode !== "daily")) {
      const live = await fetchLiveQuote();
      if (live) {
        pushHistory(live);
        renderQuote(live, animate);
        return;
      }
    }

    const pool = getFilteredPool();
    if (pool.length === 0) {
      renderQuote(null, animate);
      return;
    }

    let chosen = null;
    if (state.mode === "daily" && !forceRandom) {
      const todayKey = getTodayKey();
      const stored = pool.find((q) => q.id === state.lastDailyId);
      if (state.lastDailyKey === todayKey && stored) {
        chosen = stored;
      } else {
        chosen = pool[hashString(todayKey) % pool.length];
        state.lastDailyKey = todayKey;
        state.lastDailyId = chosen.id;
        await storage.set({ quoteLastDailyKey: todayKey, quoteLastDailyId: chosen.id });
      }
    } else {
      chosen = pickFromShuffleBag(pool);
    }

    pushHistory(chosen);
    renderQuote(chosen, animate);
  }

  function showPreviousQuote() {
    if (historyIndex <= 0) return;
    historyIndex -= 1;
    renderQuote(sessionHistory[historyIndex], true);
  }

  function restartRotationTimer() {
    if (rotateTimerId) {
      clearInterval(rotateTimerId);
      rotateTimerId = null;
    }
    if (state.mode === "rotate") {
      const ms = Math.max(1, state.rotateMinutes) * 60 * 1000;
      rotateTimerId = setInterval(() => {
        if (!document.hidden) showNextQuote({ animate: true, forceRandom: true });
      }, ms);
    }
  }

  async function toggleFavorite() {
    if (!currentQuote) return;
    const idx = state.favorites.indexOf(currentQuote.id);
    if (idx >= 0) {
      state.favorites.splice(idx, 1);
      showToast("Removed from favorites");
    } else {
      state.favorites.push(currentQuote.id);
      if (currentQuote.category === "live" && !state.customQuotes.some((q) => q.id === currentQuote.id)) {
        state.customQuotes.push({ ...currentQuote, category: "custom" });
        await storage.set({ customQuotes: JSON.stringify(state.customQuotes) });
      }
      showToast("Saved to favorites");
    }
    await storage.set({ quoteFavorites: JSON.stringify(state.favorites) });
    syncButtons();
    notify();
  }

  async function copyCurrentQuote() {
    if (!currentQuote) return;
    const authorLine = currentQuote.source ? `${currentQuote.author} (${currentQuote.source})` : currentQuote.author;
    const formatted = `"${currentQuote.text}" — ${authorLine}`;
    try {
      await navigator.clipboard.writeText(formatted);
      showToast("Quote copied to clipboard");
    } catch {
      showToast("Could not copy quote", "error");
    }
  }

  async function setCategories(nextCategories) {
    state.categories = nextCategories.length > 0 ? [...nextCategories] : ["cosmic"];
    await storage.set({ quoteCategories: JSON.stringify(state.categories) });
    await showNextQuote({ animate: true, forceRandom: state.mode !== "daily" });
    notify();
  }

  async function setMode(mode) {
    state.mode = ["random", "daily", "rotate"].includes(mode) ? mode : "random";
    await storage.set({ quoteMode: state.mode });
    restartRotationTimer();
    await showNextQuote({ animate: true });
    notify();
  }

  async function setRotateMinutes(minutes) {
    state.rotateMinutes = Math.max(1, Math.min(180, Number(minutes) || 15));
    await storage.set({ quoteRotateMinutes: String(state.rotateMinutes) });
    restartRotationTimer();
    notify();
  }

  async function setFavoritesOnly(enabled) {
    state.favoritesOnly = Boolean(enabled);
    await storage.set({ quoteFavoritesOnly: String(state.favoritesOnly) });
    await showNextQuote({ animate: true });
    notify();
  }

  async function setLiveApi(enabled) {
    state.liveApi = Boolean(enabled);
    await storage.set({ quoteLiveApi: String(state.liveApi) });
    if (state.liveApi) await showNextQuote({ animate: true, forceRandom: true });
    notify();
  }

  async function addCustomQuote({ text, author }) {
    const cleanText = String(text || "").trim().slice(0, 500);
    if (!cleanText) return null;
    const cleanAuthor = String(author || "").trim().slice(0, 120) || "Personal";
    const quote = { id: generateId("custom-q"), text: cleanText, author: cleanAuthor, category: "custom" };
    state.customQuotes.unshift(quote);
    if (!state.categories.includes("custom")) {
      state.categories.push("custom");
      await storage.set({ quoteCategories: JSON.stringify(state.categories) });
    }
    await storage.set({ customQuotes: JSON.stringify(state.customQuotes) });
    pushHistory(quote);
    renderQuote(quote, true);
    showToast("Custom quote added");
    notify();
    return quote;
  }

  async function updateCustomQuote(id, { text, author }) {
    const target = state.customQuotes.find((q) => q.id === id);
    if (!target) return;
    target.text = String(text || "").trim().slice(0, 500) || target.text;
    target.author = String(author || "").trim().slice(0, 120) || "Personal";
    await storage.set({ customQuotes: JSON.stringify(state.customQuotes) });
    if (currentQuote?.id === id) renderQuote(target, false);
    showToast("Custom quote updated");
    notify();
  }

  async function deleteCustomQuote(id) {
    state.customQuotes = state.customQuotes.filter((q) => q.id !== id);
    state.favorites = state.favorites.filter((fid) => fid !== id);
    await storage.set({
      customQuotes: JSON.stringify(state.customQuotes),
      quoteFavorites: JSON.stringify(state.favorites),
    });
    if (currentQuote?.id === id) await showNextQuote({ animate: true, forceRandom: true });
    showToast("Custom quote deleted");
    notify();
  }

  async function mergeImportedQuotes({ customQuotes, favoriteIds }) {
    const existingIds = new Set(state.customQuotes.map((q) => q.id));
    let added = 0;
    for (const q of customQuotes) {
      if (!existingIds.has(q.id)) {
        state.customQuotes.push(q);
        existingIds.add(q.id);
        added += 1;
      }
    }
    const favSet = new Set([...state.favorites, ...favoriteIds]);
    state.favorites = Array.from(favSet);
    await storage.set({
      customQuotes: JSON.stringify(state.customQuotes),
      quoteFavorites: JSON.stringify(state.favorites),
    });
    showToast(`Imported ${added} custom quote${added === 1 ? "" : "s"}`);
    notify();
  }

  function applyState(nextState) {
    Object.assign(state, nextState);
    if (!Array.isArray(state.categories) || state.categories.length === 0) {
      state.categories = [...DEFAULT_QUOTE_CATEGORIES];
    }
    restartRotationTimer();
    showNextQuote({ animate: false });
  }

  function bindEvents() {
    prevBtn?.addEventListener("click", showPreviousQuote);
    refreshBtn?.addEventListener("click", () => showNextQuote({ animate: true, forceRandom: true }));
    favBtn?.addEventListener("click", toggleFavorite);
    copyBtn?.addEventListener("click", copyCurrentQuote);
    if (quoteTextEl) {
      let copyTimer = null;
      quoteTextEl.title = "Click to copy · Double-click to favorite · Right-click for options";
      quoteTextEl.addEventListener("click", (e) => {
        if (e.detail > 1 || window.getSelection()?.toString().trim()) return;
        if (copyTimer) clearTimeout(copyTimer);
        copyTimer = setTimeout(() => {
          copyTimer = null;
          if (!window.getSelection()?.toString().trim()) copyCurrentQuote();
        }, 230);
      });
      quoteTextEl.addEventListener("dblclick", (e) => {
        e.preventDefault();
        if (copyTimer) {
          clearTimeout(copyTimer);
          copyTimer = null;
        }
        toggleFavorite();
      });
    }
  }

  function getState() {
    return {
      ...state,
      categories: [...state.categories],
      favorites: [...state.favorites],
      customQuotes: state.customQuotes.map((q) => ({ ...q })),
    };
  }

  bindEvents();

  return {
    getState,
    applyState,
    nextQuote: () => showNextQuote({ animate: true, forceRandom: true }),
    setCategories,
    setMode,
    setRotateMinutes,
    setFavoritesOnly,
    setLiveApi,
    addCustomQuote,
    updateCustomQuote,
    deleteCustomQuote,
    mergeImportedQuotes,
  };
}

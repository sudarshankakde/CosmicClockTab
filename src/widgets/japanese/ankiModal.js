import {
  checkAnkiConnection,
  fetchAnkiDecks,
  fetchDeckFieldNames,
  getExtensionOrigin,
  guessAnkiFieldMap,
  normalizeAnkiUrl,
} from "../../services/ankiApi.js";
import { openConfirmModal } from "../../ui/modal.js";
import { showToast } from "../../ui/toast.js";
import { createEl } from "../../utils/dom.js";

export function createAnkiModal({ store, onMutated }) {
  const modal = document.getElementById("jpAnkiModal");
  const closeBtn = document.getElementById("closeJpAnkiBtn");
  const statusEl = document.getElementById("jpAnkiStatus");
  const urlInput = document.getElementById("jpAnkiUrlInput");
  const testBtn = document.getElementById("jpAnkiTestBtn");
  const copyOriginBtn = document.getElementById("jpAnkiCopyOriginBtn");
  const originText = document.getElementById("jpAnkiOriginText");
  const deckSelect = document.getElementById("jpAnkiDeckSelect");
  const querySelect = document.getElementById("jpAnkiQuerySelect");
  const syncRatingsToggle = document.getElementById("jpAnkiSyncRatings");
  const fieldsBox = document.getElementById("jpAnkiFieldsBox");
  const syncBtn = document.getElementById("jpAnkiSyncBtn");
  const clearBtn = document.getElementById("jpAnkiClearBtn");

  const fieldSelects = {
    char: document.getElementById("jpAnkiMapChar"),
    reading: document.getElementById("jpAnkiMapReading"),
    romaji: document.getElementById("jpAnkiMapRomaji"),
    meaning: document.getElementById("jpAnkiMapMeaning"),
    example: document.getElementById("jpAnkiMapExample"),
  };

  function setStatus(text, tone = "muted") {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.dataset.tone = tone;
  }

  function populateFieldSelects(fieldNames, preferredMap = {}) {
    const hasFields = fieldNames.length > 0;
    if (fieldsBox) fieldsBox.hidden = !hasFields;
    if (!hasFields) return;
    const guessed = guessAnkiFieldMap(fieldNames);

    Object.entries(fieldSelects).forEach(([key, sel]) => {
      if (!sel) return;
      const isOptional = key !== "char" && key !== "meaning";
      const frag = document.createDocumentFragment();
      if (isOptional) frag.appendChild(createEl("option", { text: "— None —", attrs: { value: "" } }));
      fieldNames.forEach((name) => frag.appendChild(createEl("option", { text: name, attrs: { value: name } })));
      sel.replaceChildren(frag);
      const chosen = preferredMap[key] && fieldNames.includes(preferredMap[key])
        ? preferredMap[key]
        : guessed[key] || "";
      sel.value = chosen;
    });
  }

  function readFieldMapFromUI() {
    return Object.fromEntries(Object.entries(fieldSelects).map(([k, el]) => [k, el?.value || ""]));
  }

  async function loadFieldsForDeck(deckName) {
    const cfg = store.getAnkiConfig();
    const url = normalizeAnkiUrl(urlInput?.value || cfg.url);
    if (!url || !deckName) return;
    try {
      const names = await fetchDeckFieldNames(url, deckName);
      populateFieldSelects(names, deckName === cfg.deckName ? cfg.fieldMap : {});
    } catch {
      if (fieldsBox) fieldsBox.hidden = true;
    }
  }

  async function connectAndLoadDecks() {
    const url = normalizeAnkiUrl(urlInput?.value);
    if (!url) {
      setStatus("URL must be http://127.0.0.1:8765 or localhost.", "error");
      return;
    }
    setStatus("Connecting to AnkiConnect…", "muted");
    try {
      const version = await checkAnkiConnection(url);
      const decks = await fetchAnkiDecks(url);
      const cfg = store.getAnkiConfig();

      if (deckSelect) {
        const frag = document.createDocumentFragment();
        if (decks.length === 0) frag.appendChild(createEl("option", { text: "No decks found", attrs: { value: "" } }));
        decks.forEach((d) => frag.appendChild(createEl("option", { text: d, attrs: { value: d } })));
        deckSelect.replaceChildren(frag);
        deckSelect.value = decks.includes(cfg.deckName) ? cfg.deckName : decks[0] || "";
      }

      setStatus(`Connected (AnkiConnect v${version}) · ${decks.length} decks found`, "ok");
      if (deckSelect?.value) await loadFieldsForDeck(deckSelect.value);
    } catch (err) {
      setStatus(err.message || "Could not connect to AnkiConnect.", "error");
    }
  }

  async function syncNow() {
    const url = normalizeAnkiUrl(urlInput?.value);
    if (!url) {
      showToast("URL must point to localhost / 127.0.0.1", "error");
      return;
    }
    const deckName = deckSelect?.value || "";
    if (!deckName) {
      showToast("Connect and choose an Anki deck first", "error");
      return;
    }
    const fieldMap = readFieldMapFromUI();
    if (!fieldMap.char || !fieldMap.meaning) {
      showToast("Map at least Front and Meaning fields", "error");
      return;
    }

    if (syncBtn) syncBtn.disabled = true;
    setStatus(`Syncing "${deckName}"…`, "muted");
    try {
      const result = await store.syncFromAnki({
        url,
        deckName,
        queryFilter: querySelect?.value || "dueOrNew",
        syncRatings: Boolean(syncRatingsToggle?.checked),
        fieldMap,
      });
      const note = result.totalMatched > result.cards.length
        ? ` (capped from ${result.totalMatched})`
        : "";
      setStatus(`Synced ${result.cards.length} cards from "${deckName}"${note}`, "ok");
      showToast(`Synced ${result.cards.length} Anki cards`);
      onMutated?.();
    } catch (err) {
      setStatus(err.message || "Sync failed", "error");
      showToast(err.message || "Anki sync failed", "error");
    } finally {
      if (syncBtn) syncBtn.disabled = false;
    }
  }

  function hydrate() {
    const cfg = store.getAnkiConfig();
    if (urlInput) urlInput.value = cfg.url;
    if (querySelect) querySelect.value = cfg.queryFilter || "dueOrNew";
    if (syncRatingsToggle) syncRatingsToggle.checked = cfg.syncRatings !== false;
    if (originText) originText.textContent = getExtensionOrigin();
    if (cfg.deckName && deckSelect && deckSelect.options.length === 0) {
      deckSelect.replaceChildren(createEl("option", { text: cfg.deckName, attrs: { value: cfg.deckName } }));
    }
    if (cfg.lastSyncAt) {
      setStatus(`Last synced "${cfg.deckName}" · ${new Date(cfg.lastSyncAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`, "ok");
    } else {
      setStatus("Install AnkiConnect (2055492159) in Anki Desktop, then click Connect.", "muted");
    }
  }

  function open() {
    hydrate();
    modal?.classList.add("is-open");
  }

  function close() {
    modal?.classList.remove("is-open");
  }

  closeBtn?.addEventListener("click", close);
  modal?.addEventListener("click", (e) => {
    if (e.target === modal) close();
  });
  testBtn?.addEventListener("click", connectAndLoadDecks);
  deckSelect?.addEventListener("change", () => loadFieldsForDeck(deckSelect.value));
  syncBtn?.addEventListener("click", syncNow);

  copyOriginBtn?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(getExtensionOrigin());
      showToast("Copied origin for webCorsOriginList");
    } catch {
      showToast("Select and copy the origin manually", "error");
    }
  });

  clearBtn?.addEventListener("click", async () => {
    const ok = await openConfirmModal({
      title: "Disconnect Anki deck?",
      message: "Removes cached Anki cards from Cosmic Clock Tab. Your Anki Desktop deck is untouched.",
      confirmLabel: "Disconnect",
      danger: true,
    });
    if (!ok) return;
    await store.clearAnkiCards();
    setStatus("Disconnected. Built-in & custom cards remain available.", "muted");
    showToast("Cleared synced Anki cards");
    onMutated?.();
  });

  return { open, close, isOpen: () => Boolean(modal?.classList.contains("is-open")) };
}

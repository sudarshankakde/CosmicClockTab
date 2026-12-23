import { BUILTIN_JP_LEVELS, JP_TOPIC_META } from "../../data/japanese/index.js";
import { exportFullBackup } from "../../services/backupService.js";
import { openConfirmModal } from "../../ui/modal.js";
import { showToast } from "../../ui/toast.js";
import { createEl, downloadFile } from "../../utils/dom.js";
import { sanitizeImportedCard } from "./studyHelpers.js";

export function createStudyCustomizeModal({ store, onAddDeck, onOpenAnki, onOpenMedia, onOpenPacks, onOpenImportFile, onMutated }) {
  const modal = document.getElementById("jpCustomizeModal");
  const closeBtn = document.getElementById("closeJpCustomizeBtn");
  const levelGrid = document.getElementById("jpCustLevels");
  const addDeckBtn = document.getElementById("jpCustAddDeckBtn");
  const topicGrid = document.getElementById("jpCustTopics");
  const poolBtns = document.querySelectorAll("[data-jp-pool]");
  const modeBtns = document.querySelectorAll("[data-jp-mode]");
  const frontBtns = document.querySelectorAll("[data-jp-front]");
  const sortSelect = document.getElementById("jpSortOrderSelect");
  const dailyGoalInput = document.getElementById("jpDailyGoalInput");
  const hintToggle = document.getElementById("jpToggleHint");
  const romajiToggle = document.getElementById("jpToggleRomaji");
  const storyToggle = document.getElementById("jpToggleStory");
  const autoSpeakToggle = document.getElementById("jpToggleAutoSpeak");
  const mediaFrontToggle = document.getElementById("jpToggleMediaFront");
  const mediaBackToggle = document.getElementById("jpToggleMediaBack");
  const openAnkiBtn = document.getElementById("jpOpenAnkiBtn");
  const openMediaBtn = document.getElementById("jpOpenMediaBtn");
  const openPacksBtn = document.getElementById("jpOpenPacksBtn");
  const exportAllDataBtn = document.getElementById("jpExportAllDataBtn");
  const exportJsonBtn = document.getElementById("jpExportJsonBtn");
  const exportCsvBtn = document.getElementById("jpExportCsvBtn");
  const importFileInput = document.getElementById("jpImportFile");
  const resetProgressBtn = document.getElementById("jpResetProgressBtn");

  function renderLevels(prefs) {
    if (!levelGrid) return;
    const frag = document.createDocumentFragment();
    store.getLevels().forEach((lvl) => {
      const isActive = prefs.levels.length === 0 || prefs.levels.includes(lvl);
      const isCustom = !BUILTIN_JP_LEVELS.includes(lvl) && lvl !== store.getAnkiConfig().deckName;
      const chip = createEl("button", { className: `quote-cat-chip ${isActive ? "is-active" : ""}`, attrs: { type: "button" }, text: lvl });

      if (isCustom) {
        const delSpan = createEl("span", { text: " ×", attrs: { title: `Delete deck "${lvl}"` } });
        delSpan.addEventListener("click", async (e) => {
          e.stopPropagation();
          const ok = await openConfirmModal({ title: `Remove deck "${lvl}"?`, message: "Cards in this deck will move to N5.", confirmLabel: "Remove", danger: true });
          if (!ok) return;
          await store.deleteCustomDeck(lvl);
          render();
          onMutated?.();
        });
        chip.appendChild(delSpan);
      }

      chip.addEventListener("click", async () => {
        const cur = store.getPrefs().levels;
        let next = cur.length === 0 ? [...store.getLevels()] : [...cur];
        next = next.includes(lvl) ? next.filter((x) => x !== lvl) : [...next, lvl];
        if (next.length === 0) { showToast("Select at least one deck", "error"); return; }
        await store.updatePrefs({ levels: next });
        render();
        onMutated?.();
      });
      frag.appendChild(chip);
    });
    levelGrid.replaceChildren(frag);
  }

  function renderTopics(prefs) {
    if (!topicGrid) return;
    const frag = document.createDocumentFragment();
    const allChip = createEl("button", { className: `quote-cat-chip ${prefs.topics.length === 0 ? "is-active" : ""}`, text: "All", attrs: { type: "button" } });
    allChip.addEventListener("click", async () => { await store.updatePrefs({ topics: [] }); render(); onMutated?.(); });
    frag.appendChild(allChip);

    JP_TOPIC_META.forEach((t) => {
      const chip = createEl("button", { className: `quote-cat-chip ${prefs.topics.includes(t.id) ? "is-active" : ""}`, text: t.label, attrs: { type: "button" } });
      chip.addEventListener("click", async () => {
        const cur = store.getPrefs().topics;
        const next = cur.includes(t.id) ? cur.filter((x) => x !== t.id) : [...cur, t.id];
        await store.updatePrefs({ topics: next });
        render();
        onMutated?.();
      });
      frag.appendChild(chip);
    });
    topicGrid.replaceChildren(frag);
  }

  function render() {
    const prefs = store.getPrefs();
    renderLevels(prefs);
    renderTopics(prefs);
    modeBtns.forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-jp-mode") === prefs.mode));
    poolBtns.forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-jp-pool") === prefs.pool));
    frontBtns.forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-jp-front") === prefs.frontSide));
    if (sortSelect) sortSelect.value = prefs.sortOrder || "level";
    if (dailyGoalInput) dailyGoalInput.value = String(prefs.dailyGoal);
    if (hintToggle) hintToggle.checked = prefs.showHint;
    if (romajiToggle) romajiToggle.checked = prefs.showRomaji;
    if (storyToggle) storyToggle.checked = prefs.showStory !== false;
    if (autoSpeakToggle) autoSpeakToggle.checked = prefs.autoSpeak;
    if (mediaFrontToggle) mediaFrontToggle.checked = prefs.showMediaOnFront !== false;
    if (mediaBackToggle) mediaBackToggle.checked = prefs.showMediaOnBack !== false;
  }

  function open() { render(); modal?.classList.add("is-open"); }
  function close() { modal?.classList.remove("is-open"); }

  closeBtn?.addEventListener("click", close);
  modal?.addEventListener("click", (e) => { if (e.target === modal) close(); });
  addDeckBtn?.addEventListener("click", async () => { if (await onAddDeck?.()) render(); });
  openAnkiBtn?.addEventListener("click", () => { close(); onOpenAnki?.(); });
  openMediaBtn?.addEventListener("click", () => { close(); onOpenMedia?.(null); });
  openPacksBtn?.addEventListener("click", () => { close(); onOpenPacks?.(); });
  exportAllDataBtn?.addEventListener("click", async () => {
    await exportFullBackup();
    showToast("Exported complete extension backup (JSON)");
  });

  modeBtns.forEach((b) => b.addEventListener("click", async () => { await store.updatePrefs({ mode: b.getAttribute("data-jp-mode") || "all" }); render(); onMutated?.(); }));
  poolBtns.forEach((b) => b.addEventListener("click", async () => { await store.updatePrefs({ pool: b.getAttribute("data-jp-pool") }); render(); onMutated?.(); }));
  frontBtns.forEach((b) => b.addEventListener("click", async () => { await store.updatePrefs({ frontSide: b.getAttribute("data-jp-front") }); render(); onMutated?.(); }));
  sortSelect?.addEventListener("change", async () => { await store.updatePrefs({ sortOrder: sortSelect.value }); onMutated?.(); });

  dailyGoalInput?.addEventListener("change", async () => {
    const val = Math.max(5, Math.min(200, Number(dailyGoalInput.value) || 20));
    dailyGoalInput.value = String(val);
    await store.updatePrefs({ dailyGoal: val });
    onMutated?.();
  });

  hintToggle?.addEventListener("change", async () => { await store.updatePrefs({ showHint: hintToggle.checked }); onMutated?.(); });
  romajiToggle?.addEventListener("change", async () => { await store.updatePrefs({ showRomaji: romajiToggle.checked }); onMutated?.(); });
  storyToggle?.addEventListener("change", async () => { await store.updatePrefs({ showStory: storyToggle.checked }); onMutated?.(); });
  autoSpeakToggle?.addEventListener("change", async () => { await store.updatePrefs({ autoSpeak: autoSpeakToggle.checked }); });
  mediaFrontToggle?.addEventListener("change", async () => { await store.updatePrefs({ showMediaOnFront: mediaFrontToggle.checked }); onMutated?.(); });
  mediaBackToggle?.addEventListener("change", async () => { await store.updatePrefs({ showMediaOnBack: mediaBackToggle.checked }); onMutated?.(); });

  exportJsonBtn?.addEventListener("click", () => { downloadFile("japanese-deck.json", store.exportDeckText("json"), "application/json"); showToast("Exported custom decks (JSON)"); });
  exportCsvBtn?.addEventListener("click", () => { downloadFile("japanese-active-deck.csv", store.exportDeckText("csv"), "text/csv;charset=utf-8"); showToast("Exported active deck (CSV)"); });

  importFileInput?.addEventListener("change", async () => {
    const file = importFileInput.files?.[0];
    importFileInput.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      if (file.name.toLowerCase().endsWith(".json") || text.trim().startsWith("{") || text.trim().startsWith("[")) {
        const parsed = JSON.parse(text);
        const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.cards) ? parsed.cards : [];
        const clean = list.map(sanitizeImportedCard).filter(Boolean);
        if (clean.length === 0) throw new Error("No valid cards found in JSON");
        await store.appendCards(clean);
        showToast(`Imported ${clean.length} cards`);
        render();
        onMutated?.();
        return;
      }
      close();
      onOpenImportFile?.(text, file.name);
    } catch (err) {
      showToast(err.message || "Import failed", "error");
    }
  });

  resetProgressBtn?.addEventListener("click", async () => {
    const ok = await openConfirmModal({ title: "Reset study progress?", message: "Clears SM-2 intervals, lapses, favorites, and streak. Custom & Anki cards stay safe.", confirmLabel: "Reset Progress", danger: true });
    if (!ok) return;
    await store.resetProgress();
    showToast("Study progress reset");
    onMutated?.();
  });

  return { open, close, isOpen: () => Boolean(modal?.classList.contains("is-open")), render };
}

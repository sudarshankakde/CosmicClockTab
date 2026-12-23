import { JP_TOPIC_META } from "../data/japanese/index.js";
import { openConfirmModal, openFormModal } from "../ui/modal.js";
import { showToast } from "../ui/toast.js";
import { setTrustedSvg } from "../utils/dom.js";
import { SLIDERS_SVG } from "../utils/icons.js";
import { createAnkiModal } from "./japanese/ankiModal.js";
import { createImportModal } from "./japanese/importModal.js";
import { createJlptPacksModal } from "./japanese/jlptPacksModal.js";
import { createMediaModal } from "./japanese/mediaModal.js";
import { createMediaRenderer } from "./japanese/mediaRenderer.js";
import { createStudyCustomizeModal } from "./japanese/studyCustomizeModal.js";
import { createStudyFlashcard } from "./japanese/studyFlashcard.js";
import { createStudyManager } from "./japanese/studyManager.js";
import { createStudyQuiz } from "./japanese/studyQuiz.js";
import { createStudyStore, getKanjiHeatmapUrl, shuffleList } from "./japanese/studyStore.js";

export function createJapaneseStudyWidget({ onOpenStudy } = {}) {
  const store = createStudyStore();
  const clockGlimpseBtn = document.getElementById("clockStudyGlimpse");
  const clockGlimpseText = document.getElementById("clockStudyGlimpseText");
  const clockGlimpseDot = document.getElementById("clockStudyGlimpseDot");

  const viewTabs = document.querySelectorAll("[data-jp-view]");
  const customizeBtn = document.getElementById("jpCustomizeBtn");
  const dueStatEl = document.getElementById("jpStatDue");
  const streakStatEl = document.getElementById("jpStatStreak");
  const goalLabelEl = document.getElementById("jpGoalLabel");
  const goalBarEl = document.getElementById("jpGoalProgress");
  const emptyTitleEl = document.getElementById("jpEmptyTitle");
  const emptySubEl = document.getElementById("jpEmptySub");
  const emptyPacksBtn = document.getElementById("jpEmptyPacksBtn");
  const emptyAnkiBtn = document.getElementById("jpEmptyAnkiBtn");
  const emptyAddBtn = document.getElementById("jpEmptyAddBtn");

  const studyPane = document.getElementById("jpViewStudy");
  const quizPane = document.getElementById("jpViewQuiz");
  const deckPane = document.getElementById("jpViewDeck");

  if (customizeBtn) setTrustedSvg(customizeBtn, SLIDERS_SVG);

  let currentDeck = [];
  let flashcard = null;
  let quiz = null;
  let manager = null;
  let customizeModal = null;
  let ankiModal = null;
  let importModal = null;
  let mediaModal = null;
  let packsModal = null;
  const mediaRenderer = createMediaRenderer({ store });

  function renderHeaderAndToolbar() {
    const prefs = store.getPrefs();
    const stats = store.getStats();
    const totalStored = store.getAllCards().length;

    if (dueStatEl) dueStatEl.textContent = `${stats.dueCount} due`;
    if (streakStatEl) streakStatEl.textContent = `${stats.streak}d streak`;
    if (goalLabelEl) goalLabelEl.textContent = `${stats.reviewedToday}/${stats.dailyGoal} today`;
    if (goalBarEl) goalBarEl.style.transform = `scaleX(${Math.min(1, stats.reviewedToday / Math.max(1, stats.dailyGoal))})`;

    if (clockGlimpseBtn && clockGlimpseText) {
      const shouldShow = totalStored > 0 && !document.body.classList.contains("study-hidden");
      clockGlimpseBtn.hidden = !shouldShow;
      if (shouldShow) {
        if (stats.dueCount > 0) {
          clockGlimpseText.textContent = stats.dueCount === 1 ? "1 card due" : `${stats.dueCount} cards due`;
        } else {
          clockGlimpseText.textContent = stats.learnedCount > 0 ? "All caught up" : "Ready to study";
        }
        clockGlimpseDot?.classList.toggle("is-due", stats.dueCount > 0);
      }
    }

    viewTabs.forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-jp-view") === prefs.view));
    if (studyPane) studyPane.hidden = prefs.view !== "study";
    if (quizPane) quizPane.hidden = prefs.view !== "quiz";
    if (deckPane) deckPane.hidden = prefs.view !== "deck";

    if (emptyTitleEl && emptySubEl) {
      if (totalStored === 0) {
        emptyTitleEl.textContent = "No study packs installed yet";
        emptySubEl.textContent = "Download JLPT N5–N1 packs from OpenJLPT, sync Anki Desktop, or add a card to begin.";
      } else {
        emptyTitleEl.textContent = "All caught up for this filter";
        emptySubEl.textContent = "Change levels, pool, or filters inside Customize — or manage cards in Deck.";
      }
    }
  }

  function refreshAll({ shuffle = false, keepDeck = false, focusId = null } = {}) {
    if (!keepDeck) currentDeck = store.getActiveDeck({ shuffle });
    renderHeaderAndToolbar();
    flashcard?.setDeck(currentDeck, { focusId });
    if (store.getPrefs().view === "quiz") quiz?.setDeck(currentDeck);
    if (store.getPrefs().view === "deck") manager?.render();
  }

  async function openAddDeckModal() {
    const res = await openFormModal({
      title: "New Custom Deck / Level",
      submitLabel: "Create Deck",
      fields: [{ name: "name", label: "Deck Name", placeholder: "e.g. Travel, Anime, Genki Ch.3", maxLength: 28 }],
      validate: (v) => (v.name.trim() ? null : "Enter a deck name."),
    });
    if (!res) return null;
    const added = await store.addCustomDeck(res.name);
    if (!added) { showToast("Deck name already exists or is built-in", "error"); return null; }
    showToast(`Created deck "${added}"`);
    refreshAll();
    return added;
  }

  async function openCardModal(existing = null) {
    const levelOptions = store.getLevels().map((lvl) => ({ value: lvl, label: lvl }));
    const topicOptions = JP_TOPIC_META.map((t) => ({ value: t.id, label: t.label }));
    const isEdit = Boolean(existing);

    const res = await openFormModal({
      title: isEdit ? "Edit Japanese Card" : "Add Japanese Card",
      submitLabel: isEdit ? "Save Changes" : "Add Card",
      fields: [
        { name: "char", label: "Kanji or Word", value: existing?.char || "", placeholder: "例: 桜 or がんばる", maxLength: 80 },
        { name: "type", label: "Type", type: "select", value: existing?.type || "vocab", options: [{ value: "vocab", label: "Vocab" }, { value: "kanji", label: "Kanji" }] },
        { name: "jlpt", label: "Deck / Level", type: "select", value: existing?.jlpt || store.getPrefs().levels[0] || "N5", options: levelOptions },
        { name: "topic", label: "Topic", type: "select", value: existing?.topic || "basics", options: topicOptions },
        { name: "reading", label: "Reading (kana / onyomi)", value: existing ? (existing.type === "kanji" ? existing.onyomi : existing.reading) : "", placeholder: "さくら", maxLength: 120 },
        { name: "romaji", label: "Romaji / Kunyomi", value: existing ? (existing.type === "kanji" ? existing.kunyomi : existing.romaji) : "", placeholder: "sakura", maxLength: 120 },
        { name: "meaning", label: "Meaning", value: existing?.meaning || "", placeholder: "Cherry blossom", maxLength: 180 },
        { name: "story", label: "Memory Story (optional)", type: "textarea", rows: 2, value: existing?.story || "", placeholder: "Connect kanji meanings or sounds into a vivid story...", maxLength: 420 },
      ],
      validate: (v) => (!v.char.trim() ? "Enter a kanji or word." : !v.meaning.trim() ? "Enter the English meaning." : null),
    });
    if (!res) return;

    const isKanji = res.type === "kanji";
    const payload = {
      char: res.char.trim(),
      type: res.type,
      jlpt: res.jlpt,
      topic: res.topic,
      reading: res.reading.trim() || res.char.trim(),
      romaji: isKanji ? "" : res.romaji.trim(),
      onyomi: res.reading.trim() || "—",
      kunyomi: isKanji ? (res.romaji.trim() || "—") : "—",
      meaning: res.meaning.trim(),
      story: (res.story || "").trim(),
    };

    if (isEdit) {
      await store.updateCustomCard(existing.id, payload);
      showToast("Card updated");
      refreshAll({ focusId: existing.id });
    } else {
      const created = await store.addCustomCard({ ...payload, examples: [] });
      if (created) { showToast("Card added"); refreshAll({ focusId: created.id }); }
    }
  }

  flashcard = createStudyFlashcard({
    store,
    mediaRenderer,
    onEditCard: (card) => openCardModal(card),
    onOpenMedia: (card) => mediaModal.open(card),
    onDeckMutated: (opts) => (opts?.keepDeck ? renderHeaderAndToolbar() : refreshAll()),
  });
  quiz = createStudyQuiz({ store, onAnswered: () => renderHeaderAndToolbar() });
  ankiModal = createAnkiModal({ store, onMutated: () => refreshAll() });
  importModal = createImportModal({ store, onImported: () => refreshAll() });
  mediaModal = createMediaModal({ store, onMutated: () => refreshAll() });
  packsModal = createJlptPacksModal({ store, onMutated: () => refreshAll() });
  manager = createStudyManager({
    store,
    onEditCard: (card) => openCardModal(card),
    onAddCard: () => openCardModal(null),
    onAddDeck: () => openAddDeckModal(),
    onOpenAnki: () => ankiModal.open(),
    onOpenMedia: (card) => mediaModal.open(card),
    onOpenPacks: () => packsModal.open(),
    onMutated: () => refreshAll(),
  });
  customizeModal = createStudyCustomizeModal({
    store,
    onAddDeck: () => openAddDeckModal(),
    onOpenAnki: () => ankiModal.open(),
    onOpenMedia: (card) => mediaModal.open(card),
    onOpenPacks: () => packsModal.open(),
    onOpenImportFile: (text, name) => importModal.openTable(text, name),
    onMutated: () => refreshAll(),
  });

  function bindEvents() {
    viewTabs.forEach((btn) => btn.addEventListener("click", async () => {
      const view = btn.getAttribute("data-jp-view");
      await store.updatePrefs({ view });
      renderHeaderAndToolbar();
      if (view === "quiz") quiz.setDeck(currentDeck);
      if (view === "deck") manager.render();
      if (view === "study") flashcard.render();
    }));
    customizeBtn?.addEventListener("click", () => customizeModal.open());
    emptyPacksBtn?.addEventListener("click", () => packsModal.open());
    emptyAnkiBtn?.addEventListener("click", () => ankiModal.open());
    emptyAddBtn?.addEventListener("click", () => openCardModal(null));
    clockGlimpseBtn?.addEventListener("click", () => onOpenStudy?.());
  }

  function handleShortcut(e) {
    const view = store.getPrefs().view;
    if (view === "deck") return false;
    if (e.code === "Space") {
      e.preventDefault();
      if (view === "study") flashcard.flip();
      else if (view === "quiz" && quiz.isAnswered()) quiz.next();
      return true;
    }
    if (["1", "2", "3", "4"].includes(e.key)) {
      const idx = Number(e.key) - 1;
      if (view === "study" && flashcard.isFlipped()) { e.preventDefault(); flashcard.rate(["again", "hard", "good", "easy"][idx]); return true; }
      if (view === "quiz" && !quiz.isAnswered()) { e.preventDefault(); quiz.selectChoice(idx); return true; }
    }
    if (view === "study" && (e.key === "[" || e.key === "]")) { e.preventDefault(); flashcard.move(e.key === "]" ? 1 : -1); return true; }
    return false;
  }

  const lightbox = document.getElementById("jpMediaLightbox");
  const closeLightbox = () => {
    if (!lightbox) return;
    lightbox.classList.remove("is-open");
    lightbox.replaceChildren();
  };
  lightbox?.addEventListener("click", closeLightbox);

  bindEvents();

  function getContextActions() {
    const view = store.getPrefs().view;
    const card = view === "study" ? flashcard.getCurrentCard() : view === "quiz" ? quiz.getCurrentCard() : null;
    const buriedCount = store.getBuriedCount();
    const actions = [];

    if (card) {
      if (view === "study") {
        actions.push({ label: flashcard.isFlipped() ? "Show Front" : "Reveal Answer", shortcut: "Space", onClick: () => flashcard.flip() });
      }
      actions.push(
        { label: "Play Audio / Pronounce", onClick: () => mediaRenderer.playCardAudio(card) },
        {
          label: store.isFavorite(card.id) ? "Remove Bookmark" : "Bookmark Card",
          onClick: async () => { await store.toggleFavorite(card.id); refreshAll({ keepDeck: true, focusId: card.id }); },
        },
        { label: "Attach / Manage Media…", onClick: () => mediaModal.open(card) }
      );
      if (card.type === "kanji") {
        actions.push({
          label: "View Kanji on Heatmap ↗",
          onClick: () => window.open(getKanjiHeatmapUrl(card.char), "_blank", "noopener,noreferrer"),
        });
      }
      if (card.id.startsWith("jp-custom-")) {
        actions.push({ label: "Edit Card…", onClick: () => openCardModal(card) });
      }
      actions.push(
        { type: "divider" },
        {
          label: "Bury Card (until tomorrow)",
          onClick: async () => {
            await store.buryCard(card.id);
            showToast(`Buried "${card.char}" until tomorrow (${store.getBuriedCount()} buried)`);
            refreshAll();
          },
        },
        {
          label: "Mark as Mastered",
          onClick: async () => {
            await store.markCardMastered(card.id);
            showToast(`Marked "${card.char}" as mastered (30d)`);
            refreshAll();
          },
        },
        {
          label: "Reset Card Progress",
          onClick: async () => {
            const ok = await openConfirmModal({
              title: `Reset "${card.char}"?`,
              message: "Resets this card's SM-2 interval, ease, and lapses back to new.",
              confirmLabel: "Reset Card",
              danger: true,
            });
            if (!ok) return;
            await store.resetCardProgress(card.id);
            showToast(`Reset "${card.char}" to new`);
            refreshAll();
          },
        },
        {
          label: "Suspend (Exclude from Deck)",
          danger: true,
          onClick: async () => {
            await store.toggleDisabled(card.id);
            showToast(`Suspended "${card.char}" — restore in Deck tab`);
            refreshAll();
          },
        },
        { type: "divider" }
      );
    }

    if (buriedCount > 0) {
      actions.push({
        label: `Unbury All (${buriedCount})`,
        onClick: async () => {
          await store.unburyAll();
          showToast("Unburied all cards for today");
          refreshAll();
        },
      });
    }
    actions.push(
      { label: "Shuffle Queue", onClick: () => { currentDeck = shuffleList(currentDeck); flashcard.setDeck(currentDeck); if (view === "quiz") quiz.setDeck(currentDeck); } },
      { label: "Full JLPT Packs…", onClick: () => packsModal.open() },
      { label: "Add Custom Card…", onClick: () => openCardModal(null) },
      { label: "AnkiConnect Sync…", onClick: () => ankiModal.open() },
      { label: "Customize Study Deck…", onClick: () => customizeModal.open() }
    );

    const header = card ? `${card.char} · ${card.jlpt} ${card.type === "kanji" ? "Kanji" : "Vocab"}` : "Japanese Study";
    return { header, actions };
  }

  return {
    applyState: (payload) => {
      store.applyState(payload);
      refreshAll();
      // Hydrate full OpenJLPT packs from IndexedDB asynchronously without blocking clock boot
      store.loadInstalledPacks().then((packs) => {
        if (Object.keys(packs).length > 0) refreshAll();
      });
    },
    flipCard: () => flashcard.flip(),
    handleShortcut,
    getContextActions,
    hasOpenModal: () =>
      customizeModal.isOpen() ||
      ankiModal.isOpen() ||
      importModal.isOpen() ||
      mediaModal.isOpen() ||
      packsModal.isOpen() ||
      Boolean(lightbox?.classList.contains("is-open")),
    closeModals: () => {
      closeLightbox();
      packsModal.close();
      mediaModal.close();
      customizeModal.close();
      ankiModal.close();
      importModal.close();
    },
  };
}

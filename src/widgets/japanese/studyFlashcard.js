import { openConfirmModal } from "../../ui/modal.js";
import { showToast } from "../../ui/toast.js";
import { createEl, setTrustedSvg } from "../../utils/dom.js";
import {
  EDIT_SVG,
  EYE_OFF_SVG,
  MEDIA_SVG,
  SPEAKER_SVG,
  STAR_FILLED_SVG,
  STAR_OUTLINE_SVG,
  TRASH_SVG,
} from "../../utils/icons.js";
import { computeNextSrs, formatIntervalLabel, getKanjiHeatmapUrl } from "./studyStore.js";

export function createStudyFlashcard({ store, mediaRenderer, onEditCard, onOpenMedia, onDeckMutated }) {
  const stageEl = document.getElementById("jpCardStage");
  const emptyStateEl = document.getElementById("jpEmptyState");
  const cardBtn = document.getElementById("jpFlashcard");
  const badgeTypeEl = document.getElementById("jpCardType");
  const badgeLevelEl = document.getElementById("jpCardLevel");
  const badgeMasteryEl = document.getElementById("jpCardMastery");
  const badgeSourceEl = document.getElementById("jpCardSource");
  const counterEl = document.getElementById("jpCardCounter");
  const speakBtn = document.getElementById("jpSpeakBtn");
  const mediaBtn = document.getElementById("jpMediaBtn");
  const starBtn = document.getElementById("jpStarBtn");
  const excludeBtn = document.getElementById("jpExcludeBtn");
  const editCustomBtn = document.getElementById("jpEditCustomBtn");
  const deleteCustomBtn = document.getElementById("jpDeleteCustomBtn");

  const frontMediaEl = document.getElementById("jpFrontMedia");
  const frontCharEl = document.getElementById("jpFrontChar");
  const frontHintEl = document.getElementById("jpFrontHint");
  const backCharEl = document.getElementById("jpBackChar");
  const backMeaningEl = document.getElementById("jpBackMeaning");
  const backReadingsEl = document.getElementById("jpBackReadings");
  const backStoryEl = document.getElementById("jpBackStory");
  const backStoryTextEl = document.getElementById("jpBackStoryText");
  const backExamplesEl = document.getElementById("jpBackExamples");
  const backMediaEl = document.getElementById("jpBackMedia");
  const viewKanjiLink = document.getElementById("jpViewKanjiLink");

  const prevBtn = document.getElementById("jpPrevBtn");
  const flipBtn = document.getElementById("jpFlipBtn");
  const nextBtn = document.getElementById("jpNextBtn");
  const ratingBar = document.getElementById("jpRatingBar");
  const ratingBtns = document.querySelectorAll("[data-jp-rate]");

  let deck = [];
  let currentIndex = 0;
  let isFlipped = false;

  function renderRatingsPreview(card) {
    const rec = store.getProgress().cards[card.id];
    ratingBtns.forEach((btn) => {
      const rate = btn.getAttribute("data-jp-rate");
      const label = rate.charAt(0).toUpperCase() + rate.slice(1);
      const next = computeNextSrs(rec, rate);
      const span = btn.querySelector(".jp-rate-sub");
      if (span) span.textContent = formatIntervalLabel(next.intervalDays);
      else btn.textContent = `${label} (${formatIntervalLabel(next.intervalDays)})`;
    });
  }

  function renderFront(card, prefs) {
    if (!frontCharEl || !frontHintEl) return;
    if (prefs.frontSide === "meaning") {
      frontCharEl.textContent = card.meaning;
      frontCharEl.classList.add("is-meaning");
      frontHintEl.hidden = !prefs.showHint;
      frontHintEl.textContent = `${card.jlpt} · ${card.type === "kanji" ? "Kanji" : "Vocab"}`;
      return;
    }

    frontCharEl.classList.remove("is-meaning");
    if (prefs.frontSide === "reading") {
      const reading = card.type === "kanji" ? (card.kunyomi !== "—" ? card.kunyomi : card.onyomi) : card.reading;
      frontCharEl.textContent = reading || card.char;
      frontHintEl.hidden = !(prefs.showHint && prefs.showRomaji && card.romaji);
      frontHintEl.textContent = card.romaji || "";
      return;
    }

    frontCharEl.textContent = card.char;
    if (!prefs.showHint) {
      frontHintEl.hidden = true;
      return;
    }
    if (card.type === "vocab") {
      const parts = [card.reading, prefs.showRomaji ? card.romaji : ""].filter(Boolean);
      frontHintEl.textContent = parts.join(" · ");
      frontHintEl.hidden = parts.length === 0;
    } else {
      frontHintEl.textContent = card.kunyomi !== "—" ? card.kunyomi : card.onyomi;
      frontHintEl.hidden = !frontHintEl.textContent;
    }
  }

  function renderBack(card, prefs) {
    if (backCharEl) backCharEl.textContent = card.char;
    if (backMeaningEl) backMeaningEl.textContent = card.meaning;

    if (backReadingsEl) {
      const rows = card.type === "kanji"
        ? [
            createEl("div", { className: "jp-reading-line" }, createEl("span", { className: "jp-reading-tag", text: "On" }), card.onyomi || "—"),
            createEl("div", { className: "jp-reading-line" }, createEl("span", { className: "jp-reading-tag", text: "Kun" }), card.kunyomi || "—"),
          ]
        : [
            createEl("div", { className: "jp-reading-line" }, createEl("span", { className: "jp-reading-tag", text: "Kana" }), card.reading || "—"),
            prefs.showRomaji && card.romaji
              ? createEl("div", { className: "jp-reading-line" }, createEl("span", { className: "jp-reading-tag", text: "Romaji" }), card.romaji)
              : null,
          ].filter(Boolean);
      backReadingsEl.replaceChildren(...rows);
    }

    if (backStoryEl && backStoryTextEl) {
      const hasStory = Boolean(card.story && prefs.showStory !== false);
      backStoryEl.hidden = !hasStory;
      if (hasStory) backStoryTextEl.textContent = card.story;
    }

    if (viewKanjiLink) {
      const isKanji = card.type === "kanji";
      viewKanjiLink.hidden = !isKanji;
      if (isKanji) {
        viewKanjiLink.href = getKanjiHeatmapUrl(card.char);
        viewKanjiLink.title = `Open "${card.char}" on Kanji Heatmap`;
      }
    }

    if (backExamplesEl) {
      const examples = Array.isArray(card.examples) ? card.examples : [];
      const frag = document.createDocumentFragment();
      examples.forEach((ex) => {
        frag.appendChild(
          createEl(
            "div",
            { className: "jp-example-item" },
            createEl("div", { className: "jp-example-jp", text: ex.jp || "" }),
            createEl("div", { className: "jp-example-sub", text: [ex.reading, ex.en].filter(Boolean).join(" — ") })
          )
        );
      });
      backExamplesEl.replaceChildren(frag);
      backExamplesEl.hidden = examples.length === 0;
    }
  }

  function render() {
    const prefs = store.getPrefs();
    const card = deck[currentIndex] || null;
    const hasCard = Boolean(card);
    if (stageEl) stageEl.hidden = !hasCard;
    if (emptyStateEl) emptyStateEl.hidden = hasCard;
    if (!card) return;

    cardBtn?.classList.toggle("is-flipped", isFlipped);
    if (badgeTypeEl) badgeTypeEl.textContent = card.type === "kanji" ? "Kanji" : "Vocab";
    if (badgeLevelEl) badgeLevelEl.textContent = card.jlpt || "Custom";
    if (badgeMasteryEl) {
      const mastery = store.getMastery(card.id);
      const isLeech = store.isLeech(card.id);
      badgeMasteryEl.textContent = isLeech ? "leech" : mastery;
      badgeMasteryEl.dataset.mastery = isLeech ? "leech" : mastery;
    }
    if (badgeSourceEl) {
      const isAnki = card.source === "anki";
      badgeSourceEl.hidden = !isAnki;
      if (isAnki) badgeSourceEl.textContent = "Anki";
    }
    if (counterEl) counterEl.textContent = `${currentIndex + 1} / ${deck.length}`;

    if (speakBtn) setTrustedSvg(speakBtn, SPEAKER_SVG);
    if (mediaBtn) setTrustedSvg(mediaBtn, MEDIA_SVG);
    if (excludeBtn) setTrustedSvg(excludeBtn, EYE_OFF_SVG);
    const isFav = store.isFavorite(card.id);
    if (starBtn) {
      starBtn.classList.toggle("is-active", isFav);
      setTrustedSvg(starBtn, isFav ? STAR_FILLED_SVG : STAR_OUTLINE_SVG);
    }

    const isCustom = card.id.startsWith("jp-custom-");
    if (editCustomBtn) {
      editCustomBtn.hidden = !isCustom;
      if (isCustom) setTrustedSvg(editCustomBtn, EDIT_SVG);
    }
    if (deleteCustomBtn) {
      deleteCustomBtn.hidden = !isCustom;
      if (isCustom) setTrustedSvg(deleteCustomBtn, TRASH_SVG);
    }

    renderFront(card, prefs);
    renderBack(card, prefs);
    renderRatingsPreview(card);
    mediaRenderer?.renderCardMedia({
      frontEl: frontMediaEl,
      backEl: backMediaEl,
      card,
      showFront: prefs.showMediaOnFront !== false,
      showBack: prefs.showMediaOnBack !== false,
    });

    if (prevBtn) prevBtn.disabled = deck.length <= 1;
    if (nextBtn) nextBtn.disabled = deck.length <= 1;
    if (ratingBar) ratingBar.classList.toggle("is-visible", isFlipped);
  }

  function setDeck(nextDeck, { focusId = null } = {}) {
    deck = nextDeck;
    if (focusId) {
      const idx = deck.findIndex((c) => c.id === focusId);
      currentIndex = idx >= 0 ? idx : 0;
    } else {
      currentIndex = deck.length > 0 ? Math.min(currentIndex, deck.length - 1) : 0;
    }
    isFlipped = false;
    render();
  }

  function flip() {
    const card = deck[currentIndex];
    if (!card) return;
    isFlipped = !isFlipped;
    render();
    if (isFlipped && store.getPrefs().autoSpeak) {
      mediaRenderer?.playCardAudio(card);
    }
  }

  function move(delta) {
    if (deck.length <= 1) return;
    currentIndex = (currentIndex + delta + deck.length) % deck.length;
    isFlipped = false;
    render();
  }

  async function rate(rating) {
    const card = deck[currentIndex];
    if (!card || !isFlipped) return;
    const { ankiSynced } = await store.rateCard(card, rating);
    if (ankiSynced === false) {
      showToast("Saved locally — AnkiConnect offline", "error");
    }
    if (store.getPrefs().pool === "due" && rating !== "again") {
      deck = store.getActiveDeck();
      currentIndex = deck.length > 0 ? Math.min(currentIndex, deck.length - 1) : 0;
    } else if (rating === "again" && deck.length > 1) {
      deck.splice(currentIndex, 1);
      deck.push(card);
    } else {
      currentIndex = (currentIndex + 1) % Math.max(1, deck.length);
    }
    isFlipped = false;
    onDeckMutated?.({ keepDeck: true });
    render();
  }

  function bindEvents() {
    cardBtn?.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      flip();
    });
    flipBtn?.addEventListener("click", flip);
    viewKanjiLink?.addEventListener("click", (e) => e.stopPropagation());
    prevBtn?.addEventListener("click", () => move(-1));
    nextBtn?.addEventListener("click", () => move(1));
    speakBtn?.addEventListener("click", async (e) => {
      e.stopPropagation();
      if (!(await mediaRenderer?.playCardAudio(deck[currentIndex]))) showToast("Audio unavailable", "error");
    });
    mediaBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      const card = deck[currentIndex];
      if (card) onOpenMedia?.(card);
    });
    starBtn?.addEventListener("click", async (e) => {
      e.stopPropagation();
      const card = deck[currentIndex];
      if (!card) return;
      await store.toggleFavorite(card.id);
      render();
    });
    excludeBtn?.addEventListener("click", async (e) => {
      e.stopPropagation();
      const card = deck[currentIndex];
      if (!card) return;
      await store.toggleDisabled(card.id);
      showToast(`Removed "${card.char}" from active deck — restore in Deck tab`);
      onDeckMutated?.();
    });
    editCustomBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      const card = deck[currentIndex];
      if (card) onEditCard?.(card);
    });
    deleteCustomBtn?.addEventListener("click", async (e) => {
      e.stopPropagation();
      const card = deck[currentIndex];
      if (!card || !card.id.startsWith("jp-custom-")) return;
      const ok = await openConfirmModal({
        title: "Delete custom card?",
        message: `Remove "${card.char} (${card.meaning})" permanently?`,
        confirmLabel: "Delete",
        danger: true,
      });
      if (!ok) return;
      await store.deleteCustomCard(card.id);
      showToast("Custom card deleted");
      onDeckMutated?.();
    });
    ratingBtns.forEach((btn) => btn.addEventListener("click", () => rate(btn.getAttribute("data-jp-rate"))));
  }

  bindEvents();

  return {
    setDeck,
    render,
    flip,
    move,
    rate,
    isFlipped: () => isFlipped,
    getCurrentCard: () => deck[currentIndex] || null,
    playAudio: () => mediaRenderer?.playCardAudio(deck[currentIndex]),
  };
}

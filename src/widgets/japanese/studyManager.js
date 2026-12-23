import { JP_TOPIC_META } from "../../data/japanese/index.js";
import { openConfirmModal, openFormModal } from "../../ui/modal.js";
import { showToast } from "../../ui/toast.js";
import { createEl, setTrustedSvg } from "../../utils/dom.js";
import { debounce } from "../../utils/format.js";
import { EDIT_SVG, MEDIA_SVG, SLIDERS_SVG, STAR_FILLED_SVG, STAR_OUTLINE_SVG, TRASH_SVG } from "../../utils/icons.js";
import { countCardMedia } from "./ankiParser.js";
import { getKanjiHeatmapUrl } from "./studyHelpers.js";

const PAGE_SIZE = 60;

export function createStudyManager({ store, onEditCard, onAddCard, onAddDeck, onOpenAnki, onOpenMedia, onOpenPacks, onMutated }) {
  const deckStripEl = document.getElementById("jpDeckStrip");
  const searchInput = document.getElementById("jpMgrSearch");
  const levelSelect = document.getElementById("jpMgrLevelFilter");
  const typeSelect = document.getElementById("jpMgrTypeFilter");
  const statusSelect = document.getElementById("jpMgrStatusFilter");
  const countEl = document.getElementById("jpMgrCount");
  const includeAllBtn = document.getElementById("jpMgrIncludeAllBtn");
  const excludeAllBtn = document.getElementById("jpMgrExcludeAllBtn");
  const addCardBtn = document.getElementById("jpMgrAddCardBtn");
  const addDeckBtn = document.getElementById("jpMgrAddDeckBtn");
  const ankiBtn = document.getElementById("jpMgrAnkiBtn");
  const packsBtn = document.getElementById("jpMgrPacksBtn");
  const listEl = document.getElementById("jpMgrList");

  let lastShownIds = [];
  let visibleLimit = PAGE_SIZE;

  async function openDeckOptions(deckName) {
    const cfg = store.getDeckConfig(deckName);
    const res = await openFormModal({
      title: `${deckName} Deck Options`,
      submitLabel: "Save Options",
      fields: [
        { name: "newPerDay", label: "New Cards / Day", type: "number", value: String(cfg.newPerDay) },
        {
          name: "sortOrder",
          label: "Queue Order",
          type: "select",
          value: cfg.sortOrder,
          options: [
            { value: "level", label: "Level-wise (N5 → N1)" },
            { value: "due", label: "Overdue & Learning First" },
            { value: "newFirst", label: "New Cards First" },
            { value: "reviewFirst", label: "Reviews First" },
            { value: "random", label: "Random Shuffle" },
            { value: "alpha", label: "Kanji / Kana Order" },
          ],
        },
      ],
      validate: (v) => {
        const n = Number(v.newPerDay);
        if (!Number.isFinite(n) || n < 0 || n > 500) return "Enter new cards/day between 0 and 500.";
        return null;
      },
    });
    if (!res) return;
    await store.updateDeckSettings(deckName, { newPerDay: Math.round(Number(res.newPerDay)), sortOrder: res.sortOrder });
    showToast(`Updated ${deckName} deck options`);
    onMutated?.();
  }

  function renderDeckStrip() {
    if (!deckStripEl) return;
    const activeFilter = levelSelect?.value || "all";
    const frag = document.createDocumentFragment();
    store.getDeckSummaries().forEach((deck) => {
      const card = createEl("div", {
        className: `jp-deck-card ${activeFilter === deck.name ? "is-selected" : ""} ${deck.isAnki ? "is-anki" : ""}`,
        attrs: { role: "button", tabindex: "0" },
      });
      const gearBtn = createEl("button", {
        className: "jp-icon-btn jp-deck-gear",
        attrs: { type: "button", title: `${deck.name} options`, "aria-label": `${deck.name} options` },
      });
      setTrustedSvg(gearBtn, SLIDERS_SVG);
      gearBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openDeckOptions(deck.name);
      });

      card.append(
        createEl("div", { className: "jp-deck-card-top" }, createEl("span", { className: "jp-deck-name", text: deck.isAnki ? `${deck.name} · Anki` : deck.name }), gearBtn),
        createEl(
          "div",
          { className: "jp-deck-counts" },
          createEl("span", { className: "jp-cnt-new", text: `${deck.newCount} new` }),
          createEl("span", { className: "jp-cnt-learn", text: `${deck.learnCount} learn` }),
          createEl("span", { className: "jp-cnt-due", text: `${deck.dueCount} due` })
        )
      );
      card.addEventListener("click", () => {
        if (!levelSelect) return;
        levelSelect.value = levelSelect.value === deck.name ? "all" : deck.name;
        visibleLimit = PAGE_SIZE;
        render();
      });
      frag.appendChild(card);
    });
    deckStripEl.replaceChildren(frag);
  }

  function populateLevelSelect() {
    if (!levelSelect) return;
    const prev = levelSelect.value || "all";
    const levels = store.getLevels();
    const frag = document.createDocumentFragment();
    frag.appendChild(createEl("option", { text: "All decks", attrs: { value: "all" } }));
    levels.forEach((lvl) => frag.appendChild(createEl("option", { text: lvl, attrs: { value: lvl } })));
    levelSelect.replaceChildren(frag);
    levelSelect.value = levels.includes(prev) ? prev : "all";
  }

  function getFilteredCards() {
    const q = (searchInput?.value || "").trim().toLowerCase();
    const lvl = levelSelect?.value || "all";
    const type = typeSelect?.value || "all";
    const status = statusSelect?.value || "all";

    return store.getAllCards().filter((card) => {
      if (lvl !== "all" && card.jlpt !== lvl) return false;
      if (type !== "all" && card.type !== type) return false;
      const disabled = store.isDisabled(card.id);
      if (status === "active" && disabled) return false;
      if (status === "excluded" && !disabled) return false;
      if (status === "starred" && !store.isFavorite(card.id)) return false;
      if (status === "custom" && !card.id.startsWith("jp-custom-")) return false;
      if (status === "anki" && card.source !== "anki") return false;
      if (status === "media" && countCardMedia(card) === 0) return false;
      if (!q) return true;
      const hay = `${card.char} ${card.reading || ""} ${card.romaji || ""} ${card.onyomi || ""} ${card.kunyomi || ""} ${card.meaning} ${card.story || ""} ${card.jlpt} ${card.topic || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }

  function buildRow(card, levels) {
    const disabled = store.isDisabled(card.id);
    const isCustom = card.id.startsWith("jp-custom-");
    const isFav = store.isFavorite(card.id);
    const topicLabel = card.source === "anki" ? "Anki" : JP_TOPIC_META.find((t) => t.id === card.topic)?.label || card.topic || "Basics";
    const leechMark = store.isLeech(card.id) ? " · leech" : "";
    const mediaMark = countCardMedia(card) > 0 ? ` · ${countCardMedia(card)} media` : "";

    const check = createEl("input", { className: "jp-mgr-check", attrs: { type: "checkbox", name: `include-${card.id}`, title: "Include in study deck", "aria-label": `Include ${card.char}` } });
    check.checked = !disabled;
    check.addEventListener("change", async () => {
      await store.toggleDisabled(card.id);
      row.classList.toggle("is-excluded", store.isDisabled(card.id));
      renderDeckStrip();
      onMutated?.();
    });

    const lvlPicker = createEl("select", { className: "jp-mgr-level-select", attrs: { name: `deck-${card.id}`, "aria-label": `Card deck for ${card.char}` } });
    levels.forEach((lvl) => {
      const opt = createEl("option", { text: lvl, attrs: { value: lvl } });
      if (lvl === card.jlpt) opt.selected = true;
      lvlPicker.appendChild(opt);
    });
    lvlPicker.addEventListener("change", async () => {
      await store.setCardOverride(card.id, { jlpt: lvlPicker.value });
      showToast(`Moved "${card.char}" to ${lvlPicker.value}`);
      onMutated?.();
    });

    const starBtn = createEl("button", { className: `jp-icon-btn ${isFav ? "is-active" : ""}`, attrs: { type: "button", title: "Bookmark" } });
    setTrustedSvg(starBtn, isFav ? STAR_FILLED_SVG : STAR_OUTLINE_SVG);
    starBtn.addEventListener("click", async () => {
      await store.toggleFavorite(card.id);
      render();
    });

    const mediaCount = countCardMedia(card);
    const mediaBtn = createEl("button", {
      className: `jp-icon-btn ${mediaCount > 0 ? "is-active" : ""}`,
      attrs: { type: "button", title: mediaCount > 0 ? `${mediaCount} media attached` : "Attach image, audio, or video" },
    });
    setTrustedSvg(mediaBtn, MEDIA_SVG);
    mediaBtn.addEventListener("click", () => onOpenMedia?.(card));

    const actions = createEl("div", { className: "jp-mgr-actions" }, lvlPicker);
    if (card.type === "kanji") {
      actions.appendChild(
        createEl("a", {
          className: "jp-icon-btn jp-kanji-ext-link",
          text: "↗",
          attrs: {
            href: getKanjiHeatmapUrl(card.char),
            target: "_blank",
            rel: "noopener noreferrer",
            title: `View "${card.char}" on Kanji Heatmap`,
            "aria-label": `View ${card.char} on Kanji Heatmap`,
          },
        })
      );
    }
    actions.append(mediaBtn, starBtn);
    if (isCustom) {
      const editBtn = createEl("button", { className: "jp-icon-btn", attrs: { type: "button", title: "Edit card" } });
      setTrustedSvg(editBtn, EDIT_SVG);
      editBtn.addEventListener("click", () => onEditCard?.(card));
      const delBtn = createEl("button", { className: "jp-icon-btn is-danger", attrs: { type: "button", title: "Delete card" } });
      setTrustedSvg(delBtn, TRASH_SVG);
      delBtn.addEventListener("click", async () => {
        const ok = await openConfirmModal({ title: "Delete custom card?", message: `Remove "${card.char} (${card.meaning})" permanently?`, confirmLabel: "Delete", danger: true });
        if (!ok) return;
        await store.deleteCustomCard(card.id);
        showToast("Card deleted");
        onMutated?.();
      });
      actions.append(editBtn, delBtn);
    }

    const row = createEl(
      "div",
      { className: `jp-mgr-row ${disabled ? "is-excluded" : ""}` },
      check,
      createEl("span", { className: "jp-mgr-char", text: card.char, attrs: { lang: "ja" } }),
      createEl(
        "div",
        { className: "jp-mgr-info" },
        createEl("div", { className: "jp-mgr-meaning", text: card.meaning }),
        createEl("div", {
          className: "jp-mgr-sub",
          text: `${card.type === "kanji" ? card.onyomi : [card.reading, card.romaji].filter(Boolean).join(" · ")} · ${topicLabel} · ${store.getMastery(card.id)}${leechMark}${mediaMark}`,
        })
      ),
      actions
    );
    return row;
  }

  function render() {
    if (!listEl) return;
    populateLevelSelect();
    renderDeckStrip();
    const levels = store.getLevels();
    const cards = getFilteredCards();
    lastShownIds = cards.map((c) => c.id);
    if (countEl) countEl.textContent = `${cards.filter((c) => !store.isDisabled(c.id)).length}/${cards.length} active`;

    if (cards.length === 0) {
      listEl.replaceChildren(createEl("div", { className: "jp-mgr-empty", text: "No cards match your filters." }));
      return;
    }

    const slice = cards.slice(0, visibleLimit);
    const frag = document.createDocumentFragment();
    slice.forEach((card) => frag.appendChild(buildRow(card, levels)));
    if (cards.length > visibleLimit) {
      const moreBtn = createEl("button", {
        className: "ws-tool-btn jp-mgr-more",
        text: `Load more (${cards.length - visibleLimit} remaining)`,
        attrs: { type: "button" },
      });
      moreBtn.addEventListener("click", () => {
        visibleLimit += PAGE_SIZE;
        render();
      });
      frag.appendChild(moreBtn);
    }
    listEl.replaceChildren(frag);
  }

  const debouncedRender = debounce(() => {
    visibleLimit = PAGE_SIZE;
    render();
  }, 180);

  searchInput?.addEventListener("input", debouncedRender);
  [levelSelect, typeSelect, statusSelect].forEach((sel) => sel?.addEventListener("change", () => { visibleLimit = PAGE_SIZE; render(); }));
  includeAllBtn?.addEventListener("click", async () => {
    if (!lastShownIds.length) return;
    await store.setCardsDisabled(lastShownIds, false);
    showToast(`Included ${lastShownIds.length} cards`);
    onMutated?.();
  });
  excludeAllBtn?.addEventListener("click", async () => {
    if (!lastShownIds.length) return;
    await store.setCardsDisabled(lastShownIds, true);
    showToast(`Excluded ${lastShownIds.length} cards`);
    onMutated?.();
  });
  addCardBtn?.addEventListener("click", () => onAddCard?.());
  addDeckBtn?.addEventListener("click", () => onAddDeck?.());
  ankiBtn?.addEventListener("click", () => onOpenAnki?.());
  packsBtn?.addEventListener("click", () => onOpenPacks?.());

  return { render };
}

import { QUOTE_CATEGORIES } from "../config/defaults.js";
import { exportQuotesJson, parseImportedQuotes } from "../services/backupService.js";
import { createEl, setTrustedSvg } from "../utils/dom.js";
import { EDIT_SVG, TRASH_SVG } from "../utils/icons.js";
import { openConfirmModal, openFormModal } from "./modal.js";
import { showToast } from "./toast.js";

export function createQuotesSettingsUI(quotesWidget) {
  const modal = document.getElementById("quoteSettingsModal");
  const closeBtn = document.getElementById("closeQuoteSettingsBtn");
  const categoryGrid = document.getElementById("quoteCategoryGrid");
  const modeButtons = document.querySelectorAll("[data-quote-mode]");
  const rotateRow = document.getElementById("quoteRotateRow");
  const rotateInput = document.getElementById("quoteRotateMinutesInput");
  const favOnlyToggle = document.getElementById("toggleQuoteFavoritesOnly");
  const liveApiToggle = document.getElementById("toggleQuoteLiveApi");
  const addCustomBtn = document.getElementById("addCustomQuoteBtn");
  const customListEl = document.getElementById("customQuotesList");
  const exportBtn = document.getElementById("exportQuotesBtn");
  const importInput = document.getElementById("importQuotesFile");
  const favCountEl = document.getElementById("quoteFavCount");

  function renderCategories(state) {
    if (!categoryGrid) return;
    const active = new Set(state.categories);
    const frag = document.createDocumentFragment();

    QUOTE_CATEGORIES.forEach((cat) => {
      const btn = createEl("button", {
        className: `quote-cat-chip ${active.has(cat.id) ? "is-active" : ""}`,
        text: cat.label,
        attrs: { type: "button" },
        dataset: { category: cat.id },
      });
      btn.addEventListener("click", () => {
        const next = new Set(quotesWidget.getState().categories);
        if (next.has(cat.id)) {
          if (next.size <= 1) {
            showToast("Keep at least one category selected", "error");
            return;
          }
          next.delete(cat.id);
        } else {
          next.add(cat.id);
        }
        quotesWidget.setCategories(Array.from(next));
      });
      frag.appendChild(btn);
    });
    categoryGrid.replaceChildren(frag);
  }

  function renderCustomQuotes(state) {
    if (!customListEl) return;
    if (state.customQuotes.length === 0) {
      customListEl.replaceChildren(
        createEl("div", { className: "custom-quote-empty", text: "No custom quotes added yet." })
      );
      return;
    }

    const frag = document.createDocumentFragment();
    state.customQuotes.forEach((q) => {
      const editBtn = createEl("button", {
        className: "mini-icon-btn",
        attrs: { type: "button", title: "Edit quote" },
      });
      setTrustedSvg(editBtn, EDIT_SVG);
      editBtn.addEventListener("click", () => openCustomQuoteModal(q));

      const delBtn = createEl("button", {
        className: "mini-icon-btn is-danger",
        attrs: { type: "button", title: "Delete quote" },
      });
      setTrustedSvg(delBtn, TRASH_SVG);
      delBtn.addEventListener("click", async () => {
        const ok = await openConfirmModal({
          title: "Delete custom quote?",
          message: `"${q.text.slice(0, 60)}${q.text.length > 60 ? "..." : ""}"`,
          confirmLabel: "Delete",
          danger: true,
        });
        if (ok) quotesWidget.deleteCustomQuote(q.id);
      });

      const item = createEl(
        "div",
        { className: "custom-quote-item" },
        createEl(
          "div",
          { className: "custom-quote-body" },
          createEl("div", { className: "custom-quote-text", text: q.text }),
          createEl("div", { className: "custom-quote-author", text: `— ${q.author}` })
        ),
        createEl("div", { className: "custom-quote-actions" }, editBtn, delBtn)
      );
      frag.appendChild(item);
    });
    customListEl.replaceChildren(frag);
  }

  async function openCustomQuoteModal(existing = null) {
    const result = await openFormModal({
      title: existing ? "Edit Custom Quote" : "Add Custom Quote",
      submitLabel: existing ? "Save" : "Add",
      fields: [
        { name: "text", label: "Quote", type: "textarea", value: existing?.text || "", placeholder: "Write something inspiring...", maxLength: 500, rows: 3 },
        { name: "author", label: "Author", value: existing?.author || "", placeholder: "Your name or source", maxLength: 120 },
      ],
      validate: (vals) => (vals.text.trim() ? null : "Please enter quote text."),
    });
    if (!result) return;
    if (existing) await quotesWidget.updateCustomQuote(existing.id, result);
    else await quotesWidget.addCustomQuote(result);
  }

  function render(state = quotesWidget.getState()) {
    renderCategories(state);
    renderCustomQuotes(state);

    modeButtons.forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-quote-mode") === state.mode);
    });
    if (rotateRow) rotateRow.hidden = state.mode !== "rotate";
    if (rotateInput) rotateInput.value = String(state.rotateMinutes);
    if (favOnlyToggle) favOnlyToggle.checked = state.favoritesOnly;
    if (liveApiToggle) liveApiToggle.checked = state.liveApi;
    if (favCountEl) favCountEl.textContent = `${state.favorites.length} saved`;
  }

  function open() {
    render();
    modal?.classList.add("is-open");
  }

  function close() {
    modal?.classList.remove("is-open");
  }

  function isOpen() {
    return Boolean(modal?.classList.contains("is-open"));
  }

  function bindEvents() {
    closeBtn?.addEventListener("click", close);
    modal?.addEventListener("click", (e) => {
      if (e.target === modal) close();
    });

    modeButtons.forEach((btn) => {
      btn.addEventListener("click", () => quotesWidget.setMode(btn.getAttribute("data-quote-mode")));
    });

    rotateInput?.addEventListener("change", () => {
      quotesWidget.setRotateMinutes(rotateInput.value);
    });

    favOnlyToggle?.addEventListener("change", () => {
      quotesWidget.setFavoritesOnly(favOnlyToggle.checked);
    });

    liveApiToggle?.addEventListener("change", () => {
      quotesWidget.setLiveApi(liveApiToggle.checked);
    });

    addCustomBtn?.addEventListener("click", () => openCustomQuoteModal(null));

    exportBtn?.addEventListener("click", () => {
      const st = quotesWidget.getState();
      exportQuotesJson(st.customQuotes, st.favorites);
      showToast("Quotes exported");
    });

    importInput?.addEventListener("change", async () => {
      const file = importInput.files?.[0];
      importInput.value = "";
      if (!file) return;
      try {
        const parsed = await parseImportedQuotes(file);
        await quotesWidget.mergeImportedQuotes(parsed);
      } catch (err) {
        showToast(err.message || "Quote import failed", "error");
      }
    });
  }

  bindEvents();

  return { render, open, close, isOpen };
}

import { DEFAULT_SHORTCUTS } from "../config/defaults.js";
import { storage } from "../services/storage.js";
import { openConfirmModal, openFormModal } from "../ui/modal.js";
import { showToast } from "../ui/toast.js";
import { createEl, setTrustedSvg } from "../utils/dom.js";
import { generateId, normalizeUrl } from "../utils/format.js";
import { getBuiltInSiteLogo, getFaviconCandidates } from "../utils/siteLogos.js";

export function createShortcutsWidget() {
  const gridEl = document.getElementById("shortcutGrid");
  const addBtn = document.getElementById("addShortcutBtn");
  const editModeBtn = document.getElementById("toggleShortcutEditBtn");

  let shortcuts = [...DEFAULT_SHORTCUTS];
  let isEditMode = false;

  async function save() {
    await storage.set({ shortcutsList: JSON.stringify(shortcuts) });
  }

  function createIconNode(item) {
    const wrap = createEl("span", { className: "shortcut-icon-wrap" });
    const builtInSvg = getBuiltInSiteLogo(item.url);
    if (builtInSvg) {
      setTrustedSvg(wrap, builtInSvg);
      return wrap;
    }

    const initial = createEl("span", {
      className: "shortcut-initial",
      text: (item.title || "?").charAt(0).toUpperCase(),
    });
    wrap.appendChild(initial);

    const candidates = getFaviconCandidates(item.url);
    let idx = 0;

    const tryNext = () => {
      if (idx >= candidates.length) return;
      const src = candidates[idx];
      idx += 1;

      const img = createEl("img", {
        className: "shortcut-favicon",
        attrs: { src, alt: "", loading: "lazy", referrerpolicy: "no-referrer" },
      });

      img.addEventListener("load", () => {
        if (img.naturalWidth === 0 || img.naturalHeight === 0) {
          img.remove();
          tryNext();
          return;
        }
        initial.remove();
      });

      img.addEventListener("error", () => {
        img.remove();
        tryNext();
      });

      wrap.appendChild(img);
    };

    tryNext();
    return wrap;
  }

  function render() {
    if (!gridEl) return;
    gridEl.classList.toggle("is-editing", isEditMode);
    if (editModeBtn) {
      editModeBtn.classList.toggle("is-active", isEditMode);
      editModeBtn.title = isEditMode ? "Done editing" : "Edit shortcuts";
    }

    if (shortcuts.length === 0) {
      gridEl.replaceChildren(
        createEl("div", { className: "shortcut-empty", text: "No shortcuts yet. Click + to add one." })
      );
      return;
    }

    const frag = document.createDocumentFragment();
    shortcuts.forEach((item, index) => {
      const tile = createEl("div", { className: "shortcut-tile" });
      const link = createEl(
        "a",
        {
          className: "shortcut-chip",
          attrs: {
            href: item.url,
            target: "_blank",
            rel: "noreferrer",
            title: isEditMode ? `Edit ${item.title}` : item.url,
          },
        },
        createIconNode(item),
        createEl("span", { className: "shortcut-label", text: item.title })
      );

      if (isEditMode) {
        link.addEventListener("click", (e) => {
          e.preventDefault();
          openEditor(item, index);
        });

        const removeBadge = createEl("button", {
          className: "shortcut-remove-badge",
          text: "×",
          attrs: { type: "button", title: `Remove ${item.title}`, "aria-label": `Remove ${item.title}` },
        });
        removeBadge.addEventListener("click", (e) => {
          e.stopPropagation();
          removeShortcut(item);
        });
        tile.append(link, removeBadge);
      } else {
        tile.appendChild(link);
      }

      frag.appendChild(tile);
    });

    if (isEditMode) {
      const addTile = createEl("div", { className: "shortcut-tile" });
      const addChip = createEl(
        "button",
        {
          className: "shortcut-chip shortcut-add-tile",
          attrs: { type: "button", title: "Add new shortcut", "aria-label": "Add new shortcut" },
        },
        createEl("span", { className: "shortcut-add-plus", text: "+" }),
        createEl("span", { className: "shortcut-label", text: "Add" })
      );
      addChip.addEventListener("click", () => openEditor(null));
      addTile.appendChild(addChip);
      frag.appendChild(addTile);

      const doneTile = createEl("div", { className: "shortcut-tile" });
      const doneChip = createEl(
        "button",
        {
          className: "shortcut-chip shortcut-done-tile",
          attrs: { type: "button", title: "Finish editing", "aria-label": "Finish editing" },
        },
        createEl("span", { className: "shortcut-add-plus", text: "✓" }),
        createEl("span", { className: "shortcut-label", text: "Done" })
      );
      doneChip.addEventListener("click", () => {
        isEditMode = false;
        render();
      });
      doneTile.appendChild(doneChip);
      frag.appendChild(doneTile);
    }

    gridEl.replaceChildren(frag);
  }

  async function openEditor(existing = null, existingIndex = -1) {
    const fields = [
      { name: "title", label: "Name", value: existing?.title || "", placeholder: "GitHub", maxLength: 28 },
      { name: "url", label: "URL", value: existing?.url || "", placeholder: "https://github.com", maxLength: 300 },
    ];
    if (existing && shortcuts.length > 1) {
      fields.push({
        name: "position",
        label: `Position (1–${shortcuts.length})`,
        type: "number",
        value: String(existingIndex + 1),
        maxLength: 3,
      });
    }

    const result = await openFormModal({
      title: existing ? "Edit Shortcut" : "Add Shortcut",
      submitLabel: existing ? "Save" : "Add",
      fields,
      validate: (vals) => {
        if (!vals.title.trim()) return "Please enter a shortcut name.";
        if (!normalizeUrl(vals.url)) return "Please enter a valid http/https URL.";
        if (vals.position !== undefined) {
          const num = parseInt(vals.position, 10);
          if (!Number.isFinite(num) || num < 1 || num > shortcuts.length) {
            return `Position must be between 1 and ${shortcuts.length}.`;
          }
        }
        return null;
      },
    });
    if (!result) return;

    const normalizedUrl = normalizeUrl(result.url);
    const title = result.title.trim().slice(0, 28);
    if (existing) {
      existing.title = title;
      existing.url = normalizedUrl;
      if (result.position !== undefined) {
        const targetIdx = parseInt(result.position, 10) - 1;
        if (targetIdx !== existingIndex && targetIdx >= 0 && targetIdx < shortcuts.length) {
          const [moved] = shortcuts.splice(existingIndex, 1);
          shortcuts.splice(targetIdx, 0, moved);
        }
      }
      showToast("Shortcut updated");
    } else {
      shortcuts.push({ id: generateId("sc"), title, url: normalizedUrl });
      showToast("Shortcut added");
    }
    await save();
    render();
  }

  async function removeShortcut(item) {
    const confirmed = await openConfirmModal({
      title: "Delete shortcut?",
      message: `Remove "${item.title}" from your quick shortcuts?`,
      confirmLabel: "Delete",
      danger: true,
    });
    if (!confirmed) return;
    shortcuts = shortcuts.filter((s) => s.id !== item.id);
    await save();
    render();
    showToast("Shortcut removed");
  }

  function applyState(savedList) {
    if (Array.isArray(savedList)) {
      shortcuts = savedList
        .map((item) => {
          const url = normalizeUrl(item?.url);
          if (!url) return null;
          return {
            id: typeof item?.id === "string" ? item.id : generateId("sc"),
            title: String(item?.title || new URL(url).hostname).trim().slice(0, 28),
            url,
          };
        })
        .filter(Boolean);
    } else {
      shortcuts = [...DEFAULT_SHORTCUTS];
    }
    render();
  }

  addBtn?.addEventListener("click", () => openEditor(null));
  editModeBtn?.addEventListener("click", () => {
    isEditMode = !isEditMode;
    render();
  });

  return { applyState };
}

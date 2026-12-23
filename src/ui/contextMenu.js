import { WIDGET_META } from "../config/defaults.js";
import { createEl } from "../utils/dom.js";

function isEditableTarget(target) {
  return Boolean(target?.closest?.("input, textarea, select, [contenteditable='true']"));
}

function getWidgetActions(widgetKey, { onOpenQuoteSettings }) {
  const actions = [];
  const clickId = (id) => () => document.getElementById(id)?.click();

  if (widgetKey === "quote") {
    const prevBtn = document.getElementById("quotePrevBtn");
    const favBtn = document.getElementById("quoteFavBtn");
    actions.push(
      { label: "Next Quote", shortcut: "Q", onClick: clickId("quoteRefreshBtn") },
      { label: "Previous Quote", disabled: Boolean(prevBtn?.disabled), onClick: clickId("quotePrevBtn") },
      {
        label: favBtn?.classList.contains("is-active") ? "Remove Favorite" : "Save to Favorites",
        onClick: clickId("quoteFavBtn"),
      },
      { label: "Copy Quote", onClick: clickId("quoteCopyBtn") },
      { type: "divider" },
      { label: "Quote Settings…", onClick: onOpenQuoteSettings }
    );
  } else if (widgetKey === "weather") {
    const unitBtn = document.getElementById("weatherUnitToggleBtn");
    const currentUnit = unitBtn?.textContent?.trim() || "°C";
    actions.push(
      { label: "Refresh Weather", onClick: clickId("weatherManualRefreshBtn") },
      { label: currentUnit === "°F" ? "Switch to °C" : "Switch to °F", onClick: clickId("weatherUnitToggleBtn") },
      { label: "Change Location", onClick: clickId("weatherLocationIcon") },
      { label: "7-Day Forecast", onClick: clickId("weatherRowClickable") }
    );
  } else if (widgetKey === "focus") {
    const startBtn = document.querySelector('.focus-action[data-focus-action="start"]');
    const isRunning = Boolean(startBtn?.disabled);
    actions.push(
      {
        label: isRunning ? "Pause Focus" : "Start Focus",
        shortcut: "F",
        onClick: () => document.querySelector(`.focus-action[data-focus-action="${isRunning ? "pause" : "start"}"]`)?.click(),
      },
      { label: "Reset Timer", onClick: () => document.querySelector('.focus-action[data-focus-action="reset"]')?.click() }
    );
  } else if (widgetKey === "shortcuts") {
    const editBtn = document.getElementById("toggleShortcutEditBtn");
    actions.push(
      { label: "Add Shortcut", onClick: clickId("addShortcutBtn") },
      {
        label: editBtn?.classList.contains("is-active") ? "Done Editing" : "Edit Shortcuts",
        onClick: clickId("toggleShortcutEditBtn"),
      }
    );
  } else if (widgetKey === "notes") {
    const searchRow = document.getElementById("noteSearchRow");
    actions.push(
      { label: "New Note", onClick: clickId("addNoteTabBtn") },
      { label: searchRow && !searchRow.hidden ? "Hide Search" : "Search Notes", onClick: clickId("noteSearchToggleBtn") },
      { label: "Download .md", onClick: clickId("noteExportMdBtn") },
      { label: "Download .txt", onClick: clickId("noteExportTxtBtn") }
    );
  } else if (widgetKey === "todo") {
    const clearBtn = document.getElementById("todoClearCompletedBtn");
    if (clearBtn && !clearBtn.hidden) {
      actions.push({ label: clearBtn.textContent.trim() || "Clear Done", onClick: clickId("todoClearCompletedBtn") });
    }
  }

  return actions;
}

/**
 * Theme-matched right-click context menu for widgets and the global canvas.
 * Replaces the default browser context menu everywhere except editable inputs.
 */
export function createWidgetContextMenu({
  hideWidget,
  onOpenQuoteSettings,
  slides,
  settingsUI,
  quotesWidget,
  focusWidget,
  clockWidget,
  studyWidget,
}) {
  let menuEl = null;

  function ensureMenu() {
    if (!menuEl) {
      menuEl = createEl("div", {
        className: "widget-context-menu",
        attrs: { id: "widgetContextMenu", role: "menu" },
      });
      document.body.appendChild(menuEl);
    }
    return menuEl;
  }

  function close() {
    menuEl?.classList.remove("is-open");
  }

  function isOpen() {
    return Boolean(menuEl?.classList.contains("is-open"));
  }

  function addItem(container, { label, shortcut, active, danger, disabled, onClick }) {
    const displayLabel = active ? `✓ ${label}` : label;
    const btn = createEl(
      "button",
      {
        className: `ctx-menu-item ${danger ? "is-danger" : ""}`,
        attrs: { type: "button", role: "menuitem" },
      },
      createEl("span", { className: "ctx-menu-label", text: displayLabel })
    );
    if (shortcut) btn.appendChild(createEl("span", { className: "ctx-menu-shortcut", text: shortcut }));
    if (disabled) btn.disabled = true;
    else {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        close();
        onClick?.();
      });
    }
    container.appendChild(btn);
  }

  function openGlobal(clientX, clientY) {
    const menu = ensureMenu();
    const frag = document.createDocumentFragment();
    frag.appendChild(createEl("div", { className: "ctx-menu-header", text: "Cosmic Clock" }));

    if (!document.body.classList.contains("widgets-disabled")) {
      const activeSlide = slides.getActiveSlide();
      addItem(frag, { label: "Clock", active: activeSlide === 0, onClick: () => slides.goTo(0) });
      addItem(frag, { label: "Workspace", active: activeSlide === 1, onClick: () => slides.goTo(1) });
      if (!document.body.classList.contains("study-hidden")) {
        addItem(frag, { label: "Japanese Study", active: activeSlide === 2, onClick: () => slides.goTo(2) });
      }
      frag.appendChild(createEl("div", { className: "ctx-menu-divider" }));
    }
    addItem(frag, { label: "Next Quote", shortcut: "Q", onClick: () => quotesWidget.nextQuote() });
    addItem(frag, { label: "Start / Pause Focus", shortcut: "F", onClick: () => focusWidget.toggleRunning() });

    frag.appendChild(createEl("div", { className: "ctx-menu-divider" }));
    const clockState = clockWidget.getState();
    addItem(frag, {
      label: `${clockState.showSecondHand ? "✓ " : ""}Second Hand & Orbit`,
      onClick: () => {
        const el = document.getElementById("toggleSecondHand");
        if (el) { el.checked = !clockState.showSecondHand; el.dispatchEvent(new Event("change")); }
      },
    });
    addItem(frag, {
      label: `${clockState.showStars ? "✓ " : ""}Twinkling Stars`,
      onClick: () => {
        const el = document.getElementById("toggleStars");
        if (el) { el.checked = !clockState.showStars; el.dispatchEvent(new Event("change")); }
      },
    });
    addItem(frag, {
      label: `${clockState.zenMode ? "✓ " : ""}Minimal Zen Mode`,
      onClick: () => {
        const el = document.getElementById("toggleZenMode");
        if (el) { el.checked = !clockState.zenMode; el.dispatchEvent(new Event("change")); }
      },
    });

    frag.appendChild(createEl("div", { className: "ctx-menu-divider" }));
    addItem(frag, { label: "Quote Settings…", onClick: onOpenQuoteSettings });
    addItem(frag, { label: "Settings", shortcut: ",", onClick: () => settingsUI.toggleOpen() });

    menu.replaceChildren(frag);
    positionMenu(menu, clientX, clientY);
  }

  function positionMenu(menu, clientX, clientY) {
    menu.classList.add("is-open");
    const pad = 10;
    const rect = menu.getBoundingClientRect();
    const x = Math.max(pad, Math.min(clientX, window.innerWidth - rect.width - pad));
    const y = Math.max(pad, Math.min(clientY, window.innerHeight - rect.height - pad));
    menu.style.left = `${x}px`;
    menu.style.top = `${y}px`;
  }

  function openForWidget(widgetKey, clientX, clientY) {
    const menu = ensureMenu();
    const frag = document.createDocumentFragment();
    frag.appendChild(createEl("div", { className: "ctx-menu-header", text: WIDGET_META[widgetKey]?.label || widgetKey }));

    const specificActions = getWidgetActions(widgetKey, { onOpenQuoteSettings });
    if (specificActions.length > 0) {
      specificActions.forEach((act) => {
        if (act.type === "divider") frag.appendChild(createEl("div", { className: "ctx-menu-divider" }));
        else addItem(frag, act);
      });
      frag.appendChild(createEl("div", { className: "ctx-menu-divider" }));
    }

    addItem(frag, { label: "Hide Widget", danger: true, onClick: () => hideWidget(widgetKey) });

    menu.replaceChildren(frag);
    positionMenu(menu, clientX, clientY);
  }

  function openForStudy(clientX, clientY) {
    const menu = ensureMenu();
    const frag = document.createDocumentFragment();
    const { header, actions } = studyWidget.getContextActions();
    frag.appendChild(createEl("div", { className: "ctx-menu-header", text: header }));

    actions.forEach((act) => {
      if (act.type === "divider") frag.appendChild(createEl("div", { className: "ctx-menu-divider" }));
      else addItem(frag, act);
    });

    frag.appendChild(createEl("div", { className: "ctx-menu-divider" }));
    addItem(frag, { label: "Clock", onClick: () => slides.goTo(0) });
    addItem(frag, { label: "Workspace", onClick: () => slides.goTo(1) });
    addItem(frag, { label: "Settings", shortcut: ",", onClick: () => settingsUI.toggleOpen() });

    menu.replaceChildren(frag);
    positionMenu(menu, clientX, clientY);
  }

  document.addEventListener("contextmenu", (e) => {
    if (isEditableTarget(e.target)) {
      close();
      return;
    }

    e.preventDefault();

    if (e.target.closest?.("#settingBar, #appDialogModal, #weatherForecastModal, #quoteSettingsModal, #jpCustomizeModal, #jpAnkiModal, #jpImportModal, #jpMediaModal, #jpPacksModal, #jpMediaLightbox, #focusZenOverlay")) {
      close();
      return;
    }

    if (studyWidget && e.target.closest?.("#slideStudy")) {
      openForStudy(e.clientX, e.clientY);
      return;
    }

    const widget = e.target.closest?.(".dashboard-widget");
    if (widget) {
      const widgetKey = widget.getAttribute("data-widget");
      if (widgetKey) {
        openForWidget(widgetKey, e.clientX, e.clientY);
        return;
      }
    }

    openGlobal(e.clientX, e.clientY);
  });

  document.addEventListener("click", (e) => {
    if (isOpen() && !e.target.closest?.("#widgetContextMenu")) close();
  });
  window.addEventListener("resize", close);
  window.addEventListener("scroll", close, true);

  return { close, isOpen };
}

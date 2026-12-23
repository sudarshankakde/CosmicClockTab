import {
  ALL_STORAGE_KEYS,
  DEFAULT_QUOTE_CATEGORIES,
  DEFAULT_WIDGET_VISIBILITY,
  WIDGET_META,
} from "./config/defaults.js";
import { runDailyBackupIfDue } from "./services/backupService.js";
import { initStorageMode, storage } from "./services/storage.js";
import { createWidgetContextMenu } from "./ui/contextMenu.js";
import { closeAppModal, isAppModalOpen } from "./ui/modal.js";
import { createPinningManager } from "./ui/pinning.js";
import { createQuotesSettingsUI } from "./ui/quotesSettings.js";
import { createSettingsUI } from "./ui/settings.js";
import { createSlidesController } from "./ui/slides.js";
import { showToast } from "./ui/toast.js";
import { safeJsonParse, toBoolean } from "./utils/format.js";
import { createClockWidget } from "./widgets/clock.js";
import { createFocusWidget } from "./widgets/focus.js";
import { createGreetingWidget } from "./widgets/greeting.js";
import { createJapaneseStudyWidget } from "./widgets/japaneseStudy.js";
import { createNotesWidget } from "./widgets/notes.js";
import { createQuotesWidget } from "./widgets/quotes.js";
import { createShortcutsWidget } from "./widgets/shortcuts.js";
import { createTodoWidget } from "./widgets/todo.js";
import { createWeatherWidget } from "./widgets/weather.js";

function isTypingTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || Boolean(target.isContentEditable);
}

async function bootApp() {
  await initStorageMode();

  const zones = {
    topLeft: document.getElementById("zoneTopLeft"),
    bottom: document.getElementById("zoneBottom"),
    wsFocus: document.getElementById("slotWsFocus"),
    wsTasks: document.getElementById("slotWsTasks"),
    wsNotes: document.getElementById("slotWsNotes"),
    workspaceSlide: document.getElementById("slideWorkspace"),
  };

  const widgetTargets = {
    date: document.getElementById("widget-date"),
    quote: document.getElementById("widget-quote"),
    weather: document.getElementById("widget-weather"),
    focus: document.getElementById("widget-focus"),
    shortcuts: document.getElementById("widget-shortcuts"),
    notes: document.getElementById("widget-notes"),
    todo: document.getElementById("widget-todo"),
  };

  let widgetVisibility = { ...DEFAULT_WIDGET_VISIBILITY };

  function applyWidgetVisibility(nextVis) {
    widgetVisibility = { ...DEFAULT_WIDGET_VISIBILITY, ...nextVis };
    Object.entries(widgetTargets).forEach(([key, el]) => {
      el?.classList.toggle("widget-hidden", !widgetVisibility[key]);
    });
    document.body.classList.toggle("todo-widget-hidden", !widgetVisibility.todo);
  }

  const pinning = createPinningManager({
    widgetTargets,
    zones,
    getWidgetVisibility: () => widgetVisibility,
  });

  const wsDateEl = document.getElementById("wsDateText");
  const studyDateEl = document.getElementById("studyDateText");
  const greetingWidget = createGreetingWidget();
  const clockWidget = createClockWidget({
    onDateChange: (now) => {
      greetingWidget.render(now);
      const shortDate = now.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
      if (wsDateEl) wsDateEl.textContent = shortDate;
      if (studyDateEl) studyDateEl.textContent = shortDate;
    },
  });
  const weatherWidget = createWeatherWidget();
  const focusWidget = createFocusWidget();
  const shortcutsWidget = createShortcutsWidget();
  let slides = null;
  const notesWidget = createNotesWidget();
  const todoWidget = createTodoWidget({
    onOpenWorkspace: () => slides?.goTo(1),
  });
  const studyWidget = createJapaneseStudyWidget({
    onOpenStudy: () => slides?.goTo(2),
  });

  let quotesSettingsUI = null;
  const quotesWidget = createQuotesWidget({
    onStateChange: (st) => quotesSettingsUI?.render(st),
  });
  quotesSettingsUI = createQuotesSettingsUI(quotesWidget);

  const settingsUI = createSettingsUI({
    clockWidget,
    greetingWidget,
    weatherWidget,
    focusWidget,
    pinning,
    getWidgetVisibility: () => widgetVisibility,
    setWidgetVisibility: applyWidgetVisibility,
  });

  const data = await storage.get(ALL_STORAGE_KEYS);

  const widgetsEnabled = toBoolean(data.widgetsEnabled, false);
  document.body.classList.toggle("widgets-disabled", !widgetsEnabled);
  document.body.classList.toggle("study-hidden", !toBoolean(data.showStudy, true));

  applyWidgetVisibility({
    date: toBoolean(data.showDate, true),
    quote: toBoolean(data.showQuote, true),
    weather: toBoolean(data.showWeather, true),
    focus: toBoolean(data.showFocus, true),
    shortcuts: toBoolean(data.showShortcuts, true),
    notes: toBoolean(data.showNotes, true),
    todo: toBoolean(data.showTodo, true),
  });
  pinning.applyLayout();

  greetingWidget.applyState({
    enabled: toBoolean(data.showGreeting, true),
    name: data.greetingName || "",
  });

  clockWidget.applyState({
    use24Hour: toBoolean(data.timeFormat, false),
    showAmPm: toBoolean(data.showAmPm, true),
    showSecondHand: toBoolean(data.showSecondHand, true),
    showStars: toBoolean(data.showStars, true),
    starDensity: Number(data.starDensity) || 35,
    orbitStyle: data.orbitStyle || "dashed",
    minimalMode: toBoolean(data.clockMinimalMode, false),
    zenMode: toBoolean(data.zenMode, false),
    planetSize: Number(data.planetSize) || 16,
    orbitThickness: Number(data.orbitThickness) || 1.5,
    sunSize: Number(data.sunSize) || 110,
    fontScale: Number(data.clockFontScale) || 1,
  });

  weatherWidget.applyState({
    city: data.weatherCity || "",
    unit: data.weatherUnit || "celsius",
    cache: safeJsonParse(data.lastWeatherData, null),
  });

  focusWidget.applyState({
    mode: data.focusMode || "focus",
    running: toBoolean(data.focusRunning, false),
    targetEndTime: data.focusTargetEndTime ? Number(data.focusTargetEndTime) : null,
    remainingSeconds: data.focusRemainingSeconds ? Number(data.focusRemainingSeconds) : NaN,
    focusDurationSeconds: data.focusDurationSeconds ? Number(data.focusDurationSeconds) : NaN,
    focusMinutes: data.focusMinutes ? Number(data.focusMinutes) : NaN,
    autoFullscreen: toBoolean(data.focusAutoFullscreen, true),
    soundEnabled: toBoolean(data.focusSoundEnabled, true),
    sessionsDate: data.focusSessionsDate || "",
    sessionsCount: data.focusSessionsCount ? Number(data.focusSessionsCount) : 0,
  });

  shortcutsWidget.applyState(safeJsonParse(data.shortcutsList, null));
  notesWidget.applyState(safeJsonParse(data.notesData, null), data.notesContent || "");
  todoWidget.applyState(safeJsonParse(data.todoItemsList, []));
  studyWidget.applyState({
    savedPrefs: safeJsonParse(data.jpStudyPrefs, null),
    savedProgress: safeJsonParse(data.jpStudyProgress, null),
    savedCustom: safeJsonParse(data.jpCustomCards, []),
    savedDecks: safeJsonParse(data.jpCustomDecks, []),
    savedDisabled: safeJsonParse(data.jpDisabledIds, []),
    savedOverrides: safeJsonParse(data.jpCardOverrides, {}),
    savedDeckSettings: safeJsonParse(data.jpDeckSettings, {}),
    savedAnkiConfig: safeJsonParse(data.jpAnkiConfig, null),
    savedAnkiCards: safeJsonParse(data.jpAnkiCards, []),
  });

  const savedQuoteCategories = safeJsonParse(data.quoteCategories, null);
  quotesWidget.applyState({
    categories: Array.isArray(savedQuoteCategories) && savedQuoteCategories.length > 0
      ? savedQuoteCategories
      : [...DEFAULT_QUOTE_CATEGORIES],
    mode: ["random", "daily", "rotate"].includes(data.quoteMode) ? data.quoteMode : "random",
    rotateMinutes: Number(data.quoteRotateMinutes) || 15,
    favoritesOnly: toBoolean(data.quoteFavoritesOnly, false),
    liveApi: toBoolean(data.quoteLiveApi, false),
    favorites: safeJsonParse(data.quoteFavorites, []),
    customQuotes: safeJsonParse(data.customQuotes, []),
    recentIds: safeJsonParse(data.quoteRecentIds, []),
    lastDailyKey: data.quoteLastDailyKey || "",
    lastDailyId: data.quoteLastDailyId || "",
  });
  quotesSettingsUI.render();

  const defaultSlide = Math.max(0, Math.min(2, Number(data.defaultSlide) || 0));

  settingsUI.syncControls({
    theme: data.themeSelected || "neo",
    showCardBg: toBoolean(data.showCardBg, false),
    settingsTab: data.settingsTab || "appearance",
    widgetsEnabled,
    defaultSlide,
    autoDailyBackup: toBoolean(data.autoDailyBackup, true),
    lastDailyBackupDate: data.lastDailyBackupDate || "",
  });

  const hideWidget = async (key) => {
    const nextVis = { ...widgetVisibility, [key]: false };
    applyWidgetVisibility(nextVis);
    const toggleKey = WIDGET_META[key]?.toggleKey;
    if (toggleKey) await storage.set({ [toggleKey]: "false" });
    const checkbox = document.querySelector(`[data-widget-toggle="${CSS.escape(key)}"]`);
    if (checkbox) checkbox.checked = false;
    pinning.applyLayout();
    showToast(`${WIDGET_META[key]?.label || key} hidden — restore in Settings`);
  };

  slides = createSlidesController({ initialSlide: defaultSlide });
  window.addEventListener("cosmic:study-visibility", () => slides.sync());

  const contextMenu = createWidgetContextMenu({
    hideWidget,
    onOpenQuoteSettings: () => quotesSettingsUI.open(),
    slides,
    settingsUI,
    quotesWidget,
    focusWidget,
    clockWidget,
    studyWidget,
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (contextMenu.isOpen()) contextMenu.close();
      else if (isAppModalOpen()) closeAppModal();
      else if (studyWidget.hasOpenModal()) studyWidget.closeModals();
      else if (quotesSettingsUI.isOpen()) quotesSettingsUI.close();
      else if (weatherWidget.isForecastModalOpen()) weatherWidget.closeForecastModal();
      else if (settingsUI.isOpen()) settingsUI.setOpen(false);
      else if (focusWidget.isZenActive()) focusWidget.exitZenFocus();
      return;
    }

    if (e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target) || isAppModalOpen() || quotesSettingsUI.isOpen() || studyWidget.hasOpenModal()) return;
    if (slides.getActiveSlide() === 2 && studyWidget.handleShortcut(e)) return;
    const key = e.key.toLowerCase();
    if (key === ",") {
      e.preventDefault();
      settingsUI.toggleOpen();
    } else if (key === "q") {
      e.preventDefault();
      quotesWidget.nextQuote();
    } else if (key === "f") {
      e.preventDefault();
      focusWidget.toggleRunning();
    }
  });

  setTimeout(() => {
    document.body.classList.remove("no-transition");
  }, 50);

  // Silent daily progress backup (IndexedDB 14-day vault + Downloads/CosmicClockBackups/)
  setTimeout(() => {
    runDailyBackupIfDue().catch(() => {});
  }, 3000);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootApp);
} else {
  bootApp();
}

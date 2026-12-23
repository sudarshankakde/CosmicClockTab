export const THEMES = [
  { id: "neo", label: "Nebula" },
  { id: "ocean", label: "Neptune" },
  { id: "sunset", label: "Venus" },
  { id: "forest", label: "Earth" },
  { id: "sakura", label: "Stardust" },
  { id: "cyberpunk", label: "Supernova" },
  { id: "paper", label: "Comet" },
  { id: "green", label: "Aurora" },
  { id: "gray", label: "Lunar" },
  { id: "sky", label: "Deep Space" },
  { id: "neon", label: "Quasar" },
  { id: "warm", label: "Mars" },
  { id: "coffee", label: "Jupiter" },
  { id: "dark", label: "Eclipse" },
  { id: "black", label: "Void" },
];

export const THEME_IDS = THEMES.map((t) => t.id);

export const DEFAULT_WIDGET_ORDER = [
  "date",
  "quote",
  "weather",
  "focus",
  "shortcuts",
  "notes",
  "todo",
];

export const WIDGET_META = {
  date: { label: "Date", orderLabel: "Date HUD", toggleKey: "showDate" },
  quote: { label: "Inspiration", orderLabel: "Quotes HUD", toggleKey: "showQuote" },
  weather: { label: "Weather", orderLabel: "Weather Card", toggleKey: "showWeather" },
  focus: { label: "Focus", orderLabel: "Focus Timer", toggleKey: "showFocus" },
  shortcuts: { label: "Quick shortcuts", orderLabel: "Shortcuts Grid", toggleKey: "showShortcuts" },
  notes: { label: "Sticky Notes", orderLabel: "Sticky Notes", toggleKey: "showNotes" },
  todo: { label: "Todo Checklist", orderLabel: "Todo Checklist", toggleKey: "showTodo" },
};

export const DEFAULT_WIDGET_VISIBILITY = Object.fromEntries(
  DEFAULT_WIDGET_ORDER.map((key) => [key, true])
);

export const DEFAULT_SHORTCUTS = [
  { id: "sc-mail", title: "Mail", url: "https://mail.google.com" },
  { id: "sc-video", title: "YouTube", url: "https://www.youtube.com" },
  { id: "sc-code", title: "GitHub", url: "https://github.com" },
  { id: "sc-cal", title: "Calendar", url: "https://calendar.google.com" },
  { id: "sc-docs", title: "Docs", url: "https://docs.google.com" },
  { id: "sc-maps", title: "Maps", url: "https://maps.google.com" },
];

export const QUOTE_CATEGORIES = [
  { id: "cosmic", label: "Cosmic" },
  { id: "focus", label: "Focus" },
  { id: "stoicism", label: "Stoicism" },
  { id: "anime", label: "Anime" },
  { id: "coding", label: "Coding" },
  { id: "motivation", label: "Motivation" },
  { id: "mindfulness", label: "Mindfulness" },
  { id: "science", label: "Science" },
  { id: "custom", label: "Custom" },
];

export const DEFAULT_QUOTE_CATEGORIES = QUOTE_CATEGORIES.map((c) => c.id);

export const DEFAULT_PINNED_SLOTS = {
  date: { x: 40, y: 100 },
  quote: { x: 40, y: 260 },
  weather: { x: 40, y: 470 },
  shortcuts: { x: 40, y: 630 },
  notes: { x: -360, y: 100 },
  todo: { x: -360, y: 430 },
  focus: { x: -360, y: 680 },
};

export const DEFAULT_WIDGET_SIZES = {
  date: { w: 320, h: 120 },
  quote: { w: 320, h: 190 },
  weather: { w: 320, h: 165 },
  shortcuts: { w: 320, h: 240 },
  notes: { w: 320, h: 390 },
  todo: { w: 320, h: 340 },
  focus: { w: 320, h: 230 },
};

export const WEATHER_CACHE_TTL_MS = 20 * 60 * 1000;
export const BACKUP_SCHEMA_VERSION = 2;

export const SYNCABLE_KEYS = new Set([
  "themeSelected",
  "showCardBg",
  "timeFormat",
  "showAmPm",
  "showGreeting",
  "greetingName",
  "clockMinimalMode",
  "zenMode",
  "clockFontScale",
  "starDensity",
  "showSecondHand",
  "showStars",
  "orbitStyle",
  "planetSize",
  "orbitThickness",
  "sunSize",
  "sidebarCollapsed",
  "widgetsEnabled",
  "widgetPlacements",
  "settingsTab",
  "widgetOrder",
  "showDate",
  "showQuote",
  "showWeather",
  "showFocus",
  "showShortcuts",
  "showNotes",
  "showTodo",
  "showStudy",
  "defaultSlide",
  "weatherUnit",
  "weatherCity",
  "focusAutoFullscreen",
  "focusSoundEnabled",
  "focusDurationSeconds",
  "quoteCategories",
  "quoteMode",
  "quoteRotateMinutes",
  "quoteFavoritesOnly",
  "quoteFavorites",
  "quoteLiveApi",
  "shortcutsList",
]);

export const LOCAL_ONLY_KEYS = new Set([
  "useCloudSync",
  "lastWeatherData",
  "notesData",
  "notesContent",
  "todoItemsList",
  "pinnedWidgets",
  "customQuotes",
  "focusMode",
  "focusRemainingSeconds",
  "focusMinutes",
  "focusTargetEndTime",
  "focusRunning",
  "focusSessionsDate",
  "focusSessionsCount",
  "jpStudyProgress",
  "jpCustomCards",
  "jpCustomDecks",
  "jpDisabledIds",
  "jpCardOverrides",
  "jpDeckSettings",
  "jpAnkiConfig",
  "jpAnkiCards",
  "jpStudyPrefs",
  "autoDailyBackup",
  "lastDailyBackupDate",
  "quoteRecentIds",
  "quoteLastDailyKey",
  "quoteLastDailyId",
]);

export const ALL_STORAGE_KEYS = [...SYNCABLE_KEYS, ...LOCAL_ONLY_KEYS];

export const CACHE_KEYS = new Set([
  "themeSelected",
  "showCardBg",
  "sidebarCollapsed",
  "widgetsEnabled",
  "showSecondHand",
  "showStars",
  "clockMinimalMode",
  "zenMode",
  "planetSize",
  "orbitThickness",
  "sunSize",
  "clockFontScale",
]);

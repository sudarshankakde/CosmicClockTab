import { THEME_IDS, THEMES, WIDGET_META } from "../config/defaults.js";
import { exportFullBackup, importBackupPayload, importFullBackup, runDailyBackupIfDue } from "../services/backupService.js";
import { getBackupFolderLabel, listBackupSnapshots } from "../services/dailyBackup.js";
import { getCloudSyncEnabled, setCloudSyncEnabled, storage } from "../services/storage.js";
import { createEl } from "../utils/dom.js";
import { openConfirmModal } from "./modal.js";
import { showToast } from "./toast.js";

export function createSettingsUI({
  clockWidget,
  greetingWidget,
  weatherWidget,
  focusWidget,
  pinning,
  getWidgetVisibility,
  setWidgetVisibility,
}) {
  const settingIcon = document.getElementById("settingIcon");
  const settingBar = document.getElementById("settingBar");
  const tabs = document.querySelectorAll(".settings-tab");
  const panes = document.querySelectorAll(".settings-pane");
  const themeGrid = document.getElementById("items");

  const toggleWidgetsGlobal = document.getElementById("toggleWidgetsGlobal");
  const widgetsSubSettings = document.getElementById("widgetsSubSettings");
  const widgetToggleInputs = document.querySelectorAll("[data-widget-toggle]");

  const toggleSecondHand = document.getElementById("toggleSecondHand");
  const toggleStars = document.getElementById("toggleStars");
  const format24Checkbox = document.getElementById("formate");
  const toggleAmPm = document.getElementById("toggleAmPm");
  const toggleMinimalClock = document.getElementById("toggleMinimalClock");
  const toggleZenMode = document.getElementById("toggleZenMode");
  const toggleShowCardBg = document.getElementById("toggleShowCardBg");
  const toggleGreeting = document.getElementById("toggleGreeting");
  const greetingNameRow = document.getElementById("greetingNameRow");
  const greetingNameInput = document.getElementById("greetingNameInput");
  const toggleStudySlide = document.getElementById("toggleStudySlide");
  const defaultSlideBtns = document.querySelectorAll("[data-default-slide]");
  const orbitStyleBtns = document.querySelectorAll("#orbitStyleSelector button");
  const sliderPlanetSize = document.getElementById("sliderPlanetSize");
  const sliderOrbitThickness = document.getElementById("sliderOrbitThickness");
  const sliderSunSize = document.getElementById("sliderSunSize");
  const sliderClockFont = document.getElementById("sliderClockFontScale");
  const sliderStarDensity = document.getElementById("sliderStarDensity");

  const toggleWeatherUnit = document.querySelectorAll("[data-weather-unit]");
  const toggleFocusFullscreen = document.getElementById("toggleFocusFullscreen");
  const toggleFocusSound = document.getElementById("toggleFocusSound");
  const toggleCloudSync = document.getElementById("toggleCloudSync");
  const toggleAutoDailyBackup = document.getElementById("toggleAutoDailyBackup");
  const dailyBackupStatus = document.getElementById("dailyBackupStatus");
  const runBackupNowBtn = document.getElementById("btnRunBackupNow");
  const snapshotsListEl = document.getElementById("backupSnapshotsList");
  const exportBackupBtn = document.getElementById("btnExportBackup");
  const importBackupInput = document.getElementById("inputImportBackup");
  const resetDefaultsBtn = document.getElementById("btnResetDefaults");

  function setOpen(isOpen) {
    settingBar?.classList.toggle("is-open", isOpen);
    settingIcon?.setAttribute("data-event", isOpen ? "opened" : "closed");
  }

  function isOpen() {
    return Boolean(settingBar?.classList.contains("is-open"));
  }

  function setTab(tabName) {
    const valid = ["appearance", "widgets", "clock", "backup"].includes(tabName) ? tabName : "appearance";
    tabs.forEach((tab) => {
      tab.classList.toggle("is-active", tab.getAttribute("data-settings-tab") === valid);
    });
    panes.forEach((pane) => {
      pane.hidden = pane.getAttribute("data-settings-panel") !== valid;
    });
    storage.set({ settingsTab: valid });
  }

  function applyTheme(themeId) {
    const valid = THEME_IDS.includes(themeId) ? themeId : "neo";
    THEME_IDS.forEach((id) => document.body.classList.remove(id));
    document.body.classList.add(valid);
    themeGrid?.querySelectorAll(".settingItem").forEach((el) => {
      el.classList.toggle("is-active", el.getAttribute("data-theme") === valid);
    });
  }

  function renderThemes() {
    if (!themeGrid) return;
    const frag = document.createDocumentFragment();
    THEMES.forEach((theme) => {
      const chip = createEl("button", {
        className: "settingItem",
        text: theme.label,
        attrs: { type: "button" },
        dataset: { theme: theme.id },
      });
      chip.addEventListener("click", async () => {
        applyTheme(theme.id);
        await storage.set({ themeSelected: theme.id });
      });
      frag.appendChild(chip);
    });
    themeGrid.replaceChildren(frag);
  }

  function syncWeatherUnitButtons(unit) {
    toggleWeatherUnit.forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-weather-unit") === unit);
    });
  }

  function syncDefaultSlideButtons(slideIdx) {
    const studyHidden = document.body.classList.contains("study-hidden");
    const safeIdx = slideIdx === 2 && studyHidden ? 0 : slideIdx;
    defaultSlideBtns.forEach((btn) => {
      const idx = Number(btn.getAttribute("data-default-slide"));
      btn.classList.toggle("is-active", idx === safeIdx);
      if (idx === 2) btn.disabled = studyHidden;
    });
  }

  async function renderBackupSnapshots() {
    if (!snapshotsListEl) return;
    const rows = await listBackupSnapshots();
    if (rows.length === 0) {
      snapshotsListEl.replaceChildren(createEl("div", { className: "settings-note", text: "No snapshots saved yet. Click Backup Now or wait for daily auto-backup." }));
      return;
    }
    const frag = document.createDocumentFragment();
    rows.forEach((snap) => {
      const restoreBtn = createEl("button", { className: "ws-tool-btn", text: "Restore", attrs: { type: "button" } });
      restoreBtn.addEventListener("click", async () => {
        const ok = await openConfirmModal({
          title: `Restore snapshot "${snap.label}"?`,
          message: "Replaces current settings and progress with this snapshot (a safety backup is created first).",
          confirmLabel: "Restore",
        });
        if (!ok) return;
        try {
          const { keysRestored, restoredPacks } = await importBackupPayload(snap.payload);
          showToast(`Restored ${keysRestored} settings${restoredPacks ? ` + ${restoredPacks} pack(s)` : ""}. Reloading...`);
          setTimeout(() => window.location.reload(), 650);
        } catch (err) {
          showToast(err.message || "Restore failed", "error");
        }
      });
      const stats = snap.studyStats || {};
      frag.appendChild(
        createEl(
          "div",
          { className: "backup-snapshot-row" },
          createEl(
            "div",
            { className: "backup-snapshot-meta" },
            createEl("span", { text: snap.label }),
            createEl("span", { className: "backup-snapshot-sub", text: `${stats.cardsTracked || 0} cards · ${stats.streak || 0}d streak` })
          ),
          restoreBtn
        )
      );
    });
    snapshotsListEl.replaceChildren(frag);
  }

  function syncControls({ theme, showCardBg, settingsTab, widgetsEnabled, defaultSlide = 0, autoDailyBackup = true, lastDailyBackupDate = "" }) {
    applyTheme(theme);
    setTab(settingsTab);
    if (toggleShowCardBg) toggleShowCardBg.checked = Boolean(showCardBg);
    document.body.classList.toggle("frameless-widgets", !showCardBg);

    if (toggleWidgetsGlobal) toggleWidgetsGlobal.checked = widgetsEnabled;
    widgetsSubSettings?.classList.toggle("is-disabled", !widgetsEnabled);

    const vis = getWidgetVisibility();
    widgetToggleInputs.forEach((input) => {
      const key = input.getAttribute("data-widget-toggle");
      input.checked = vis[key] !== false;
    });

    const clock = clockWidget.getState();
    if (toggleSecondHand) toggleSecondHand.checked = clock.showSecondHand;
    if (toggleStars) toggleStars.checked = clock.showStars;
    if (format24Checkbox) format24Checkbox.checked = clock.use24Hour;
    if (toggleAmPm) toggleAmPm.checked = clock.showAmPm;
    if (toggleMinimalClock) toggleMinimalClock.checked = clock.minimalMode;
    if (toggleZenMode) toggleZenMode.checked = clock.zenMode;
    orbitStyleBtns.forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-orbit-style") === clock.orbitStyle);
    });
    if (sliderPlanetSize) sliderPlanetSize.value = String(clock.planetSize);
    if (sliderOrbitThickness) sliderOrbitThickness.value = String(clock.orbitThickness);
    if (sliderSunSize) sliderSunSize.value = String(clock.sunSize);
    if (sliderClockFont) sliderClockFont.value = String(clock.fontScale);
    if (sliderStarDensity) sliderStarDensity.value = String(clock.starDensity);

    const greeting = greetingWidget.getState();
    if (toggleGreeting) toggleGreeting.checked = greeting.enabled;
    if (greetingNameRow) greetingNameRow.hidden = !greeting.enabled;
    if (greetingNameInput) greetingNameInput.value = greeting.name;
    if (toggleStudySlide) toggleStudySlide.checked = !document.body.classList.contains("study-hidden");
    syncDefaultSlideButtons(defaultSlide);

    syncWeatherUnitButtons(weatherWidget.getUnit());

    const focus = focusWidget.getState();
    if (toggleFocusFullscreen) toggleFocusFullscreen.checked = focus.autoFullscreen;
    if (toggleFocusSound) toggleFocusSound.checked = focus.soundEnabled;
    if (toggleCloudSync) toggleCloudSync.checked = getCloudSyncEnabled();
    if (toggleAutoDailyBackup) toggleAutoDailyBackup.checked = autoDailyBackup;
    if (dailyBackupStatus) {
      dailyBackupStatus.textContent = lastDailyBackupDate
        ? `Last backup: ${lastDailyBackupDate} · ${getBackupFolderLabel()}`
        : `Saves once/day to ${getBackupFolderLabel()} and 14-day vault.`;
    }
    renderBackupSnapshots();
  }

  function bindEvents() {
    renderThemes();

    settingIcon?.addEventListener("click", () => setOpen(!isOpen()));
    tabs.forEach((tab) => {
      tab.addEventListener("click", () => setTab(tab.getAttribute("data-settings-tab")));
    });

    document.addEventListener("click", (e) => {
      if (!e.target.isConnected) return;
      if (e.target.closest("#settingIcon, #settingBar, #appDialogModal, #quoteSettingsModal, #widgetContextMenu")) return;
      setOpen(false);
    });

    toggleWidgetsGlobal?.addEventListener("change", async () => {
      const enabled = toggleWidgetsGlobal.checked;
      document.body.classList.toggle("widgets-disabled", !enabled);
      widgetsSubSettings?.classList.toggle("is-disabled", !enabled);
      pinning.applyLayout();
      await storage.set({ widgetsEnabled: String(enabled) });
    });

    widgetToggleInputs.forEach((input) => {
      input.addEventListener("change", async () => {
        const key = input.getAttribute("data-widget-toggle");
        const nextVis = { ...getWidgetVisibility(), [key]: input.checked };
        setWidgetVisibility(nextVis);
        const toggleKey = WIDGET_META[key]?.toggleKey;
        if (toggleKey) await storage.set({ [toggleKey]: String(input.checked) });
        pinning.applyLayout();
      });
    });

    toggleSecondHand?.addEventListener("change", () => clockWidget.updateOption("showSecondHand", toggleSecondHand.checked, "showSecondHand"));
    toggleStars?.addEventListener("change", () => clockWidget.updateOption("showStars", toggleStars.checked, "showStars"));
    format24Checkbox?.addEventListener("change", () => clockWidget.updateOption("use24Hour", format24Checkbox.checked, "timeFormat"));
    toggleAmPm?.addEventListener("change", () => clockWidget.updateOption("showAmPm", toggleAmPm.checked, "showAmPm"));
    toggleMinimalClock?.addEventListener("change", () => clockWidget.updateOption("minimalMode", toggleMinimalClock.checked, "clockMinimalMode"));
    toggleZenMode?.addEventListener("change", () => clockWidget.updateOption("zenMode", toggleZenMode.checked, "zenMode"));

    orbitStyleBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const style = btn.getAttribute("data-orbit-style");
        orbitStyleBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        clockWidget.updateOption("orbitStyle", style, "orbitStyle");
      });
    });

    sliderPlanetSize?.addEventListener("input", (e) => clockWidget.updateOption("planetSize", Number(e.target.value), "planetSize"));
    sliderOrbitThickness?.addEventListener("input", (e) => clockWidget.updateOption("orbitThickness", Number(e.target.value), "orbitThickness"));
    sliderSunSize?.addEventListener("input", (e) => clockWidget.updateOption("sunSize", Number(e.target.value), "sunSize"));
    sliderClockFont?.addEventListener("input", (e) => clockWidget.updateOption("fontScale", Number(e.target.value), "clockFontScale"));
    sliderStarDensity?.addEventListener("input", (e) => clockWidget.updateOption("starDensity", Number(e.target.value), "starDensity"));

    toggleShowCardBg?.addEventListener("change", async () => {
      const showBg = toggleShowCardBg.checked;
      document.body.classList.toggle("frameless-widgets", !showBg);
      await storage.set({ showCardBg: String(showBg) });
    });

    toggleGreeting?.addEventListener("change", () => {
      greetingWidget.setEnabled(toggleGreeting.checked);
      if (greetingNameRow) greetingNameRow.hidden = !toggleGreeting.checked;
    });
    greetingNameInput?.addEventListener("input", () => greetingWidget.setName(greetingNameInput.value));
    toggleStudySlide?.addEventListener("change", async () => {
      const enabled = toggleStudySlide.checked;
      document.body.classList.toggle("study-hidden", !enabled);
      await storage.set({ showStudy: String(enabled) });
      const curActive = defaultSlideBtns.length
        ? Number([...defaultSlideBtns].find((b) => b.classList.contains("is-active"))?.getAttribute("data-default-slide") || 0)
        : 0;
      if (!enabled && curActive === 2) {
        await storage.set({ defaultSlide: "0" });
        syncDefaultSlideButtons(0);
      } else {
        syncDefaultSlideButtons(curActive);
      }
      window.dispatchEvent(new Event("cosmic:study-visibility"));
    });

    defaultSlideBtns.forEach((btn) => {
      btn.addEventListener("click", async () => {
        const idx = Number(btn.getAttribute("data-default-slide")) || 0;
        syncDefaultSlideButtons(idx);
        await storage.set({ defaultSlide: String(idx) });
        showToast(`Default screen set to ${idx === 0 ? "Clock" : idx === 1 ? "Workspace" : "Study"}`);
      });
    });

    toggleWeatherUnit.forEach((btn) => {
      btn.addEventListener("click", async () => {
        const unit = btn.getAttribute("data-weather-unit");
        await weatherWidget.setUnit(unit);
        syncWeatherUnitButtons(unit);
      });
    });

    toggleFocusFullscreen?.addEventListener("change", () => focusWidget.setAutoFullscreen(toggleFocusFullscreen.checked));
    toggleFocusSound?.addEventListener("change", () => focusWidget.setSoundEnabled(toggleFocusSound.checked));

    toggleCloudSync?.addEventListener("change", async () => {
      await setCloudSyncEnabled(toggleCloudSync.checked);
      showToast(toggleCloudSync.checked ? "Chrome profile sync enabled" : "Switched to local-only storage");
    });

    toggleAutoDailyBackup?.addEventListener("change", async () => {
      await storage.set({ autoDailyBackup: String(toggleAutoDailyBackup.checked) });
      showToast(toggleAutoDailyBackup.checked ? "Daily system backup enabled" : "Auto-download disabled (vault snapshots stay active)");
    });

    runBackupNowBtn?.addEventListener("click", async () => {
      const res = await runDailyBackupIfDue({ force: true });
      if (dailyBackupStatus) {
        dailyBackupStatus.textContent = `Last backup: ${res.today} · ${res.savedToDisk ? getBackupFolderLabel() : "Saved in 14-day vault"}`;
      }
      renderBackupSnapshots();
      showToast(res.savedToDisk ? `Saved backup to ${getBackupFolderLabel()}` : "Snapshot saved in 14-day vault");
    });

    exportBackupBtn?.addEventListener("click", async () => {
      await exportFullBackup();
      renderBackupSnapshots();
      showToast("Full backup exported");
    });

    importBackupInput?.addEventListener("change", async () => {
      const file = importBackupInput.files?.[0];
      importBackupInput.value = "";
      if (!file) return;
      try {
        const { keysRestored, restoredPacks } = await importFullBackup(file);
        showToast(`Restored ${keysRestored} settings${restoredPacks ? ` + ${restoredPacks} pack(s)` : ""}. Reloading...`);
        setTimeout(() => window.location.reload(), 650);
      } catch (err) {
        showToast(err.message || "Backup import failed", "error");
      }
    });

    resetDefaultsBtn?.addEventListener("click", async () => {
      const confirmed = await openConfirmModal({
        title: "Reset all settings?",
        message: "This clears themes, notes, todos, custom quotes, shortcuts, and preferences back to defaults. A safety snapshot stays in the 14-day vault.",
        confirmLabel: "Reset Everything",
        danger: true,
      });
      if (!confirmed) return;
      await runDailyBackupIfDue({ force: true });
      await storage.clear();
      window.location.reload();
    });
  }

  bindEvents();

  return {
    setOpen,
    isOpen,
    toggleOpen: () => setOpen(!isOpen()),
    syncControls,
  };
}

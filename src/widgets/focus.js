import { playFocusChime } from "../services/audio.js";
import { storage } from "../services/storage.js";
import { showToast } from "../ui/toast.js";
import { formatDuration, getTodayKey, parseDurationInput } from "../utils/format.js";

export function createFocusWidget() {
  const timerEl = document.getElementById("focusTimerDisplay");
  const modeLabelEl = document.getElementById("focusModeLabel");
  const actionButtons = document.querySelectorAll(".focus-action");
  const presetButtons = document.querySelectorAll(".focus-presets button");
  const customInput = document.getElementById("focusCustomDuration");
  const customSetBtn = document.getElementById("focusCustomSetBtn");
  const customErrorEl = document.getElementById("focusCustomError");
  const modeTabButtons = document.querySelectorAll("[data-focus-mode-btn]");
  const sessionsCountEl = document.getElementById("wsFocusSessions");

  const zenOverlay = document.getElementById("focusZenOverlay");
  const zenLabelEl = document.getElementById("focusZenLabel");
  const zenTimerEl = document.getElementById("focusZenTimer");
  const zenProgressBar = document.getElementById("focusZenProgressBar");
  const zenToggleBtn = document.getElementById("focusZenToggleBtn");
  const zenResetBtn = document.getElementById("focusZenResetBtn");
  const zenFullscreenBtn = document.getElementById("focusZenFullscreenBtn");
  const zenExitBtn = document.getElementById("focusZenExitBtn");

  const state = {
    mode: "focus",
    running: false,
    inZenFocus: false,
    remainingSeconds: 25 * 60,
    targetEndTime: null,
    autoFullscreen: true,
    soundEnabled: true,
    sessionsDate: "",
    sessionsToday: 0,
    presets: {
      focus: 25 * 60,
      shortBreak: 5 * 60,
      longBreak: 15 * 60,
    },
  };

  let intervalId = null;
  let errorTimerId = null;

  function showInlineError(msg) {
    if (!customErrorEl) return;
    customErrorEl.textContent = msg;
    customErrorEl.hidden = !msg;
    if (errorTimerId) clearTimeout(errorTimerId);
    if (msg) {
      errorTimerId = setTimeout(() => {
        customErrorEl.textContent = "";
        customErrorEl.hidden = true;
      }, 3500);
    }
  }

  function render() {
    const formatted = formatDuration(state.remainingSeconds);
    const total = Math.max(1, state.presets[state.mode] || 1);
    const progressPct = Math.max(0, Math.min(100, ((total - state.remainingSeconds) / total) * 100));

    if (timerEl) timerEl.textContent = formatted;
    if (modeLabelEl) {
      const labels = {
        focus: state.running ? "Focus session running" : "Focus session",
        shortBreak: state.running ? "Short break running" : "Short break",
        longBreak: state.running ? "Long break running" : "Long break",
      };
      modeLabelEl.textContent = labels[state.mode] || "Focus session";
    }

    if (zenTimerEl) zenTimerEl.textContent = formatted;
    if (zenLabelEl) {
      const zenLabels = {
        focus: state.running ? "Focus Session" : "Focus Paused",
        shortBreak: state.running ? "Short Break" : "Break Paused",
        longBreak: state.running ? "Long Break" : "Break Paused",
      };
      zenLabelEl.textContent = zenLabels[state.mode] || "Focus Session";
    }
    if (zenProgressBar) zenProgressBar.style.transform = `scaleX(${progressPct / 100})`;
    if (zenToggleBtn) zenToggleBtn.textContent = state.running ? "Pause" : "Resume";
    if (zenFullscreenBtn) {
      zenFullscreenBtn.textContent = document.fullscreenElement ? "Exit Fullscreen" : "Fullscreen";
    }
    if (zenOverlay) {
      zenOverlay.classList.toggle("is-paused", !state.running);
      zenOverlay.setAttribute("aria-hidden", String(!state.inZenFocus));
    }

    const startBtn = document.querySelector('.focus-action[data-focus-action="start"]');
    const pauseBtn = document.querySelector('.focus-action[data-focus-action="pause"]');
    if (startBtn) startBtn.disabled = state.running;
    if (pauseBtn) pauseBtn.disabled = !state.running;

    modeTabButtons.forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-focus-mode-btn") === state.mode);
    });
    if (sessionsCountEl) {
      const today = getTodayKey();
      const count = state.sessionsDate === today ? state.sessionsToday : 0;
      sessionsCountEl.textContent = `${count} session${count === 1 ? "" : "s"} today`;
    }
  }

  async function persist() {
    await storage.set({
      focusMode: state.mode,
      focusRemainingSeconds: String(state.remainingSeconds),
      focusDurationSeconds: String(state.presets.focus),
      focusMinutes: String(Math.max(1, Math.round(state.presets.focus / 60))),
      focusRunning: String(state.running),
      focusTargetEndTime: state.targetEndTime ? String(state.targetEndTime) : "",
      focusSessionsDate: state.sessionsDate,
      focusSessionsCount: String(state.sessionsToday),
    });
  }

  function clearTick() {
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
  }

  function enterFullscreenIfAllowed() {
    if (!state.autoFullscreen || document.fullscreenElement) return;
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  }

  function leaveFocusVisuals() {
    state.inZenFocus = false;
    document.body.classList.remove("body-focus-mode");
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }

  function toggleFullscreenManual() {
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    } else if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  }

  async function handleComplete() {
    clearTick();
    const completedMode = state.mode;
    state.running = false;
    state.targetEndTime = null;
    leaveFocusVisuals();

    if (state.soundEnabled) playFocusChime();
    if (completedMode === "focus") {
      const today = getTodayKey();
      if (state.sessionsDate !== today) {
        state.sessionsDate = today;
        state.sessionsToday = 0;
      }
      state.sessionsToday += 1;
    }
    showToast(completedMode === "focus" ? "Focus session complete! Take a short break." : "Break complete! Ready to focus.");

    state.mode = completedMode === "focus" ? "shortBreak" : "focus";
    state.remainingSeconds = state.presets[state.mode];
    render();
    await persist();
  }

  function syncFromClock() {
    if (!state.running || !state.targetEndTime) return;
    const left = Math.ceil((state.targetEndTime - Date.now()) / 1000);
    if (left <= 0) {
      state.remainingSeconds = 0;
      handleComplete();
      return;
    }
    state.remainingSeconds = left;
    render();
  }

  function startTick() {
    clearTick();
    intervalId = setInterval(syncFromClock, 500);
  }

  async function start() {
    if (state.running) return;
    if (state.remainingSeconds <= 0) {
      state.remainingSeconds = state.presets[state.mode];
    }
    state.running = true;
    state.inZenFocus = true;
    state.targetEndTime = Date.now() + state.remainingSeconds * 1000;
    document.body.classList.add("body-focus-mode");
    enterFullscreenIfAllowed();

    render();
    startTick();
    await persist();
  }

  async function pause({ keepZen = false } = {}) {
    if (!state.running) return;
    syncFromClock();
    clearTick();
    state.running = false;
    state.targetEndTime = null;
    if (!keepZen) leaveFocusVisuals();
    render();
    await persist();
  }

  async function toggleRunning() {
    if (state.running) await pause({ keepZen: state.inZenFocus });
    else await start();
  }

  async function exitZenFocus() {
    if (state.running) {
      syncFromClock();
      clearTick();
      state.running = false;
      state.targetEndTime = null;
    }
    leaveFocusVisuals();
    render();
    await persist();
  }

  async function reset() {
    clearTick();
    state.running = false;
    state.targetEndTime = null;
    state.remainingSeconds = state.presets[state.mode];
    leaveFocusVisuals();
    render();
    await persist();
  }

  async function applyCustomDuration() {
    if (!customInput) return;
    const result = parseDurationInput(customInput.value);
    if (!result.ok) {
      showInlineError(result.error);
      customInput.focus();
      return;
    }
    showInlineError("");
    state.mode = "focus";
    state.presets.focus = result.totalSeconds;
    state.remainingSeconds = result.totalSeconds;
    clearTick();
    state.running = false;
    state.targetEndTime = null;
    leaveFocusVisuals();
    customInput.value = "";
    render();
    await persist();
    showToast(`Focus timer set to ${formatDuration(result.totalSeconds)}`);
  }

  async function setAutoFullscreen(enabled) {
    state.autoFullscreen = Boolean(enabled);
    await storage.set({ focusAutoFullscreen: String(state.autoFullscreen) });
  }

  async function setSoundEnabled(enabled) {
    state.soundEnabled = Boolean(enabled);
    await storage.set({ focusSoundEnabled: String(state.soundEnabled) });
  }

  function applyState(next) {
    state.autoFullscreen = Boolean(next.autoFullscreen);
    state.soundEnabled = next.soundEnabled !== false;
    const today = getTodayKey();
    if (next.sessionsDate === today && Number.isFinite(next.sessionsCount)) {
      state.sessionsDate = today;
      state.sessionsToday = Math.max(0, next.sessionsCount);
    } else {
      state.sessionsDate = today;
      state.sessionsToday = 0;
    }

    if (Number.isFinite(next.focusDurationSeconds) && next.focusDurationSeconds >= 5) {
      state.presets.focus = next.focusDurationSeconds;
    } else if (Number.isFinite(next.focusMinutes) && next.focusMinutes >= 1) {
      state.presets.focus = next.focusMinutes * 60;
    }

    if (["focus", "shortBreak", "longBreak"].includes(next.mode)) {
      state.mode = next.mode;
    }

    if (next.running && Number.isFinite(next.targetEndTime) && next.targetEndTime > Date.now()) {
      state.running = true;
      state.inZenFocus = true;
      state.targetEndTime = next.targetEndTime;
      state.remainingSeconds = Math.ceil((next.targetEndTime - Date.now()) / 1000);
      document.body.classList.add("body-focus-mode");
      startTick();
    } else {
      state.running = false;
      state.inZenFocus = false;
      state.targetEndTime = null;
      const savedRem = next.remainingSeconds;
      state.remainingSeconds = Number.isFinite(savedRem) && savedRem > 0 ? savedRem : state.presets[state.mode];
    }

    render();
  }

  function bindEvents() {
    actionButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const action = btn.getAttribute("data-focus-action");
        if (action === "start") start();
        else if (action === "pause") pause();
        else if (action === "reset") reset();
      });
    });

    presetButtons.forEach((btn) => {
      btn.addEventListener("click", async () => {
        const mins = Number(btn.getAttribute("data-focus-minutes"));
        if (!Number.isFinite(mins) || mins < 1) return;
        state.mode = "focus";
        state.presets.focus = mins * 60;
        state.remainingSeconds = mins * 60;
        clearTick();
        state.running = false;
        state.targetEndTime = null;
        leaveFocusVisuals();
        render();
        await persist();
      });
    });

    modeTabButtons.forEach((btn) => {
      btn.addEventListener("click", async () => {
        const nextMode = btn.getAttribute("data-focus-mode-btn");
        if (!["focus", "shortBreak", "longBreak"].includes(nextMode)) return;
        clearTick();
        state.running = false;
        state.targetEndTime = null;
        state.mode = nextMode;
        state.remainingSeconds = state.presets[nextMode];
        leaveFocusVisuals();
        render();
        await persist();
      });
    });

    customSetBtn?.addEventListener("click", applyCustomDuration);
    if (timerEl) {
      timerEl.title = "Click to start/pause Focus Mode · Right-click for options";
      timerEl.addEventListener("click", () => toggleRunning());
    }
    customInput?.addEventListener("input", () => showInlineError(""));
    customInput?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        applyCustomDuration();
      }
    });

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) syncFromClock();
    });

    document.addEventListener("fullscreenchange", () => render());

    zenToggleBtn?.addEventListener("click", () => toggleRunning());
    zenResetBtn?.addEventListener("click", async () => {
      state.remainingSeconds = state.presets[state.mode];
      clearTick();
      state.running = false;
      state.targetEndTime = null;
      render();
      await persist();
    });
    zenFullscreenBtn?.addEventListener("click", toggleFullscreenManual);
    zenExitBtn?.addEventListener("click", exitZenFocus);
  }

  bindEvents();

  return {
    applyState,
    toggleRunning,
    exitZenFocus,
    isZenActive: () => state.inZenFocus,
    setAutoFullscreen,
    setSoundEnabled,
    getState: () => ({
      autoFullscreen: state.autoFullscreen,
      soundEnabled: state.soundEnabled,
    }),
  };
}

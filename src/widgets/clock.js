import { storage } from "../services/storage.js";

export function createClockWidget({ onDateChange }) {
  const currentHourEl = document.getElementById("currentHour");
  const currentMinuteEl = document.getElementById("currentMinute");
  const currentAmPmEl = document.getElementById("currentAmPm");
  const miniClockEl = document.getElementById("workspaceMiniClock");
  const studyMiniClockEl = document.getElementById("studyMiniClock");
  const hourHand = document.getElementById("hour");
  const minuteHand = document.getElementById("minute");
  const secondHand = document.getElementById("second");
  const currentDateEl = document.getElementById("currentDate");
  const starsContainer = document.getElementById("starsContainer");
  const rings = [
    document.getElementById("orbitRing1"),
    document.getElementById("orbitRing2"),
    document.getElementById("orbitRing3"),
  ];

  const state = {
    use24Hour: false,
    showAmPm: true,
    showSecondHand: true,
    showStars: true,
    starDensity: 35,
    orbitStyle: "dashed",
    minimalMode: false,
    zenMode: false,
    planetSize: 16,
    orbitThickness: 1.5,
    sunSize: 110,
    fontScale: 1,
  };

  let lastMinute = -1;
  let lastHour = -1;
  let lastDay = -1;
  let last24Hour = null;
  let lastShowAmPm = null;
  let rafId = null;
  let intervalId = null;

  function renderClock() {
    const now = new Date();
    const h24 = now.getHours();
    const minutes = now.getMinutes();
    const seconds = now.getSeconds();
    const ms = now.getMilliseconds();
    const displayHour = state.use24Hour ? h24 : h24 % 12 || 12;

    if (!state.minimalMode) {
      const secDeg = (seconds + ms / 1000) * 6;
      const minDeg = minutes * 6 + (seconds + ms / 1000) * 0.1;
      const hourDeg = (h24 % 12) * 30 + minutes * 0.5 + (seconds + ms / 1000) * (30 / 3600);
      if (hourHand) hourHand.style.transform = `rotate(${hourDeg}deg)`;
      if (minuteHand) minuteHand.style.transform = `rotate(${minDeg}deg)`;
      if (secondHand && state.showSecondHand) secondHand.style.transform = `rotate(${secDeg}deg)`;
    }

    if (minutes !== lastMinute || state.use24Hour !== last24Hour || state.showAmPm !== lastShowAmPm) {
      const hourText = state.use24Hour ? String(displayHour).padStart(2, "0") : String(displayHour);
      const minText = String(minutes).padStart(2, "0");
      const amPmText = h24 >= 12 ? "PM" : "AM";
      const shouldShow = !state.use24Hour && state.showAmPm;

      if (currentHourEl) currentHourEl.textContent = hourText;
      if (currentMinuteEl) currentMinuteEl.textContent = minText;
      if (currentAmPmEl) {
        currentAmPmEl.textContent = amPmText;
        currentAmPmEl.hidden = !shouldShow;
      }
      const clockText = shouldShow ? `${hourText}:${minText} ${amPmText}` : `${hourText}:${minText}`;
      if (miniClockEl) miniClockEl.textContent = clockText;
      if (studyMiniClockEl) studyMiniClockEl.textContent = clockText;
      lastMinute = minutes;
      last24Hour = state.use24Hour;
      lastShowAmPm = state.showAmPm;
    }

    const day = now.getDate();
    if (h24 !== lastHour || day !== lastDay) {
      if (day !== lastDay && currentDateEl) {
        currentDateEl.textContent = now.toLocaleDateString(undefined, {
          weekday: "long",
          month: "long",
          day: "numeric",
        });
      }
      lastHour = h24;
      lastDay = day;
      if (onDateChange) onDateChange(now);
    }
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
  }

  function startLoop() {
    stopLoop();
    renderClock();
    if (document.hidden) return;

    if (state.showSecondHand && !state.minimalMode) {
      const tick = () => {
        renderClock();
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    } else {
      intervalId = setInterval(renderClock, 1000);
    }
  }

  function renderStars(count) {
    if (!starsContainer) return;
    const clamped = Math.max(0, Math.min(120, Math.round(count)));
    const frag = document.createDocumentFragment();
    for (let i = 0; i < clamped; i += 1) {
      const star = document.createElement("div");
      star.className = "star";
      const size = (Math.random() * 2.8 + 1.2).toFixed(1);
      star.style.left = `${(Math.random() * 100).toFixed(2)}vw`;
      star.style.bottom = `${(Math.random() * 100).toFixed(2)}vh`;
      star.style.width = `${size}px`;
      star.style.height = `${size}px`;
      star.style.animationDelay = `${(Math.random() * 5).toFixed(1)}s`;
      star.style.animationDuration = `${(Math.random() * 6 + 4).toFixed(1)}s`;
      frag.appendChild(star);
    }
    starsContainer.replaceChildren(frag);
  }

  function applyOrbitStyle(style) {
    state.orbitStyle = style === "solid" ? "solid" : style === "dotted" ? "dotted" : "dashed";
    rings.forEach((ring) => {
      if (!ring) return;
      ring.classList.remove("orbit-solid", "orbit-dotted");
      if (state.orbitStyle === "solid") ring.classList.add("orbit-solid");
      if (state.orbitStyle === "dotted") ring.classList.add("orbit-dotted");
    });
  }

  function applyVisualVars() {
    const root = document.documentElement.style;
    root.setProperty("--planet-size", `${state.planetSize}px`);
    root.setProperty("--orbit-thickness", `${state.orbitThickness}px`);
    root.setProperty("--sun-size", `${state.sunSize}px`);
    root.setProperty("--clock-font-scale", String(state.fontScale));
    document.body.classList.toggle("second-hand-hidden", !state.showSecondHand);
    document.body.classList.toggle("stars-hidden", !state.showStars);
    document.body.classList.toggle("clock-digital-only", state.minimalMode);
    document.body.classList.toggle("zen-mode", state.zenMode);
  }

  function applyState(next) {
    Object.assign(state, next);
    applyOrbitStyle(state.orbitStyle);
    applyVisualVars();
    renderStars(state.starDensity);
    lastMinute = -1;
    startLoop();
  }

  async function updateOption(key, value, storageKey) {
    state[key] = value;
    applyVisualVars();
    if (key === "orbitStyle") applyOrbitStyle(value);
    if (key === "starDensity") renderStars(value);
    if (key === "use24Hour" || key === "showAmPm") lastMinute = -1;
    if (key === "showSecondHand" || key === "minimalMode") startLoop();
    else renderClock();
    await storage.set({ [storageKey]: String(value) });
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopLoop();
    else startLoop();
  });

  return {
    getState: () => ({ ...state }),
    applyState,
    updateOption,
    refresh: renderClock,
  };
}

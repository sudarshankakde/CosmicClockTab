import { storage } from "../services/storage.js";
import { getGreetingText } from "../utils/format.js";

export function createGreetingWidget() {
  const banner = document.getElementById("greetingBanner");
  const textEl = document.getElementById("greetingText");
  const state = {
    enabled: true,
    name: "",
  };

  function render(now = new Date()) {
    if (!banner || !textEl) return;
    banner.classList.toggle("widget-hidden", !state.enabled);
    if (state.enabled) {
      textEl.textContent = getGreetingText(now, state.name);
    }
  }

  function applyState({ enabled, name }) {
    state.enabled = Boolean(enabled);
    state.name = typeof name === "string" ? name : "";
    render();
  }

  async function setEnabled(enabled) {
    state.enabled = Boolean(enabled);
    render();
    await storage.set({ showGreeting: String(state.enabled) });
  }

  async function setName(name) {
    state.name = String(name || "").trim().slice(0, 40);
    render();
    await storage.set({ greetingName: state.name });
  }

  return {
    getState: () => ({ ...state }),
    applyState,
    setEnabled,
    setName,
    render,
  };
}

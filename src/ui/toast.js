import { createEl } from "../utils/dom.js";

/**
 * Show a non-blocking, XSS-safe toast notification.
 */
export function showToast(message, variant = "info", durationMs = 3000) {
  let container = document.getElementById("toast-container");
  if (!container) {
    container = createEl("div", { className: "toast-container", attrs: { id: "toast-container" } });
    document.body.appendChild(container);
  }

  const toast = createEl(
    "div",
    { className: `toast-notification toast-${variant}`, attrs: { role: "status", "aria-live": "polite" } },
    createEl("span", { className: "toast-message", text: String(message ?? "") })
  );
  container.appendChild(toast);

  requestAnimationFrame(() => toast.classList.add("show"));

  setTimeout(() => {
    toast.classList.remove("show");
    const cleanup = () => {
      toast.remove();
      if (container.children.length === 0) container.remove();
    };
    toast.addEventListener("transitionend", cleanup, { once: true });
    setTimeout(cleanup, 400);
  }, durationMs);
}

function isTypingOrBlocked(target) {
  if (!target) return false;
  if (target.closest?.("input, textarea, select, [contenteditable='true']")) return true;
  if (document.body.classList.contains("body-focus-mode")) return true;
  if (document.getElementById("appDialogModal")?.classList.contains("is-open")) return true;
  if (document.getElementById("weatherForecastModal")?.classList.contains("is-open")) return true;
  if (document.getElementById("quoteSettingsModal")?.classList.contains("is-open")) return true;
  if (document.getElementById("jpCustomizeModal")?.classList.contains("is-open")) return true;
  if (document.getElementById("jpAnkiModal")?.classList.contains("is-open")) return true;
  if (document.getElementById("jpImportModal")?.classList.contains("is-open")) return true;
  if (document.getElementById("jpMediaModal")?.classList.contains("is-open")) return true;
  if (document.getElementById("jpPacksModal")?.classList.contains("is-open")) return true;
  if (document.getElementById("jpMediaLightbox")?.classList.contains("is-open")) return true;
  if (document.getElementById("settingBar")?.classList.contains("is-open")) return true;
  return false;
}

/**
 * Full-screen horizontal slide controller:
 * - Slide 0: Pure Cosmic Clock + Context + Quote + Shortcuts Dock
 * - Slide 1: Spacious Workspace (Focus | Tasks | Notes)
 * - Slide 2: Japanese Kanji & Vocab Study Desk (toggleable)
 */
export function createSlidesController({ initialSlide = 0 } = {}) {
  const viewport = document.getElementById("slidesViewport");
  const track = document.getElementById("slidesTrack");
  const dots = document.querySelectorAll("[data-slide-dot]");
  const prevBtn = document.getElementById("slidePrevBtn");
  const nextBtn = document.getElementById("slideNextBtn");
  const slideEls = document.querySelectorAll("[data-slide-panel]");

  let activeIndex = Number.isInteger(initialSlide) ? initialSlide : 0;
  let lastWheelSwitchAt = 0;
  let touchStartX = 0;
  let touchStartY = 0;

  function getMaxSlideIndex() {
    if (document.body.classList.contains("widgets-disabled")) return 0;
    const studyHidden = document.body.classList.contains("study-hidden");
    return studyHidden ? 1 : Math.max(0, slideEls.length - 1);
  }

  function render() {
    const maxIdx = getMaxSlideIndex();
    if (activeIndex < 0) activeIndex = 0;
    if (activeIndex > maxIdx) activeIndex = maxIdx;
    if (viewport && viewport.scrollLeft !== 0) {
      viewport.scrollLeft = 0;
    }
    if (track) {
      track.style.transform = `translate3d(${-activeIndex * 100}vw, 0, 0)`;
    }
    slideEls.forEach((el) => {
      const idx = Number(el.getAttribute("data-slide-panel"));
      const isHidden = idx !== activeIndex;
      el.setAttribute("aria-hidden", String(isHidden));
      el.inert = isHidden;
    });
    dots.forEach((dot) => {
      const idx = Number(dot.getAttribute("data-slide-dot"));
      const isCurrent = idx === activeIndex;
      dot.classList.toggle("is-active", isCurrent);
      dot.setAttribute("aria-selected", String(isCurrent));
    });
    if (prevBtn) prevBtn.disabled = activeIndex <= 0;
    if (nextBtn) nextBtn.disabled = activeIndex >= maxIdx;
    document.body.dataset.activeSlide = String(activeIndex);
  }

  function goTo(index) {
    const clamped = Math.max(0, Math.min(getMaxSlideIndex(), index));
    if (clamped === activeIndex) return;
    activeIndex = clamped;
    render();
  }

  function bindEvents() {
    dots.forEach((dot) => {
      dot.addEventListener("click", () => {
        goTo(Number(dot.getAttribute("data-slide-dot")));
      });
    });

    prevBtn?.addEventListener("click", () => goTo(activeIndex - 1));
    nextBtn?.addEventListener("click", () => goTo(activeIndex + 1));

    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTypingOrBlocked(e.target)) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        goTo(activeIndex + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goTo(activeIndex - 1);
      }
    });

    // Horizontal trackpad swipe support (debounced, ignores editable/nested horizontal scroll)
    document.addEventListener(
      "wheel",
      (e) => {
        if (isTypingOrBlocked(e.target)) return;
        if (e.target.closest?.(".notes-tabs, .dashboard, .jp-mgr-list, .jp-deck-strip")) return;
        if (Math.abs(e.deltaX) < 38 || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
        const now = Date.now();
        if (now - lastWheelSwitchAt < 650) return;
        lastWheelSwitchAt = now;
        if (e.deltaX > 0) goTo(activeIndex + 1);
        else goTo(activeIndex - 1);
      },
      { passive: true }
    );

    // Touch swipe support
    document.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches.length !== 1 || isTypingOrBlocked(e.target)) return;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      },
      { passive: true }
    );

    document.addEventListener(
      "touchend",
      (e) => {
        if (!touchStartX || e.changedTouches.length !== 1 || isTypingOrBlocked(e.target)) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;
        touchStartX = 0;
        touchStartY = 0;
        if (Math.abs(dx) < 60 || Math.abs(dx) <= Math.abs(dy) * 1.4) return;
        if (dx < 0) goTo(activeIndex + 1);
        else goTo(activeIndex - 1);
      },
      { passive: true }
    );
  }

  bindEvents();
  render();

  return {
    goTo,
    sync: render,
    getActiveSlide: () => activeIndex,
  };
}

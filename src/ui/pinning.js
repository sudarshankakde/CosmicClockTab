const HOME_SLOT = {
  date: "topLeft",
  weather: "topLeft",
  quote: "bottom",
  shortcuts: "bottom",
  focus: "wsFocus",
  todo: "wsTasks",
  notes: "wsNotes",
};

/**
 * Permanent two-slide layout manager (no sidebar):
 * - Slide 0 (Clock):     Greeting + Date + Weather (top-left), Orbit Clock (center), Quote + Dock (bottom)
 * - Slide 1 (Workspace): Focus | Tasks | Notes spacious 3-column canvas
 */
export function createPinningManager({ widgetTargets, zones, getWidgetVisibility }) {
  function mountWidgets() {
    const order = ["date", "weather", "quote", "shortcuts", "focus", "todo", "notes"];
    order.forEach((key) => {
      const el = widgetTargets[key];
      const target = zones[HOME_SLOT[key]];
      if (el && target) target.appendChild(el);
    });
  }

  function applyLayout() {
    const visibility = getWidgetVisibility();
    const disabled = document.body.classList.contains("widgets-disabled");

    const filled = { topLeft: false, bottom: false, wsFocus: false, wsTasks: false, wsNotes: false };
    Object.entries(HOME_SLOT).forEach(([key, slot]) => {
      if (!disabled && visibility[key] !== false && widgetTargets[key]) {
        filled[slot] = true;
      }
    });

    zones.topLeft?.classList.toggle("is-empty", !filled.topLeft);
    zones.bottom?.classList.toggle("is-empty", !filled.bottom);
    zones.wsFocus?.classList.toggle("is-empty", !filled.wsFocus);
    zones.wsTasks?.classList.toggle("is-empty", !filled.wsTasks);
    zones.wsNotes?.classList.toggle("is-empty", !filled.wsNotes);

    const anyWorkspace = filled.wsFocus || filled.wsTasks || filled.wsNotes;
    zones.workspaceSlide?.classList.toggle("is-empty-state", !anyWorkspace);
    zones.workspaceSlide?.classList.toggle("no-focus", !filled.wsFocus);
    zones.workspaceSlide?.classList.toggle("no-tasks", !filled.wsTasks);
    zones.workspaceSlide?.classList.toggle("no-notes", !filled.wsNotes);
  }

  mountWidgets();

  return {
    applyLayout,
  };
}

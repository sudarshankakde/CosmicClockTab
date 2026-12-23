(function () {
  "use strict";
  try {
    const theme = localStorage.getItem("themeSelected");
    if (theme && /^[a-z0-9-]+$/i.test(theme)) {
      document.body.className = `${theme} no-transition`;
    }

    const widgetsEnabled = localStorage.getItem("widgetsEnabled");
    if (widgetsEnabled === "false" || widgetsEnabled === null) {
      document.body.classList.add("widgets-disabled");
    }

    if (localStorage.getItem("showCardBg") !== "true") {
      document.body.classList.add("frameless-widgets");
    }
    if (localStorage.getItem("showSecondHand") === "false") {
      document.body.classList.add("second-hand-hidden");
    }
    if (localStorage.getItem("showStars") === "false") {
      document.body.classList.add("stars-hidden");
    }
    if (localStorage.getItem("clockMinimalMode") === "true") {
      document.body.classList.add("clock-digital-only");
    }
    if (localStorage.getItem("zenMode") === "true") {
      document.body.classList.add("zen-mode");
    }
    if (localStorage.getItem("showStudy") === "false") {
      document.body.classList.add("study-hidden");
    }

    const root = document.documentElement.style;
    const cssVars = [
      ["planetSize", "--planet-size", "px"],
      ["orbitThickness", "--orbit-thickness", "px"],
      ["sunSize", "--sun-size", "px"],
      ["clockFontScale", "--clock-font-scale", ""],
    ];

    for (const [key, cssVar, unit] of cssVars) {
      const value = localStorage.getItem(key);
      if (value !== null && value !== "" && Number.isFinite(Number(value))) {
        root.setProperty(cssVar, `${value}${unit}`);
      }
    }
  } catch (err) {
    console.error("Cosmic Clock boot cache error:", err);
  }
})();

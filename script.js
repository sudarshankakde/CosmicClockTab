// ==========================================
// 1. SELECTORS & CORE STATE
// ==========================================
const stars = document.querySelectorAll(".star");
const currentHour = document.getElementById("currentHour");
const currentMinute = document.getElementById("currentMinute");
const hourHand = document.getElementById("hour");
const minuteHand = document.getElementById("minute");
const secondHand = document.getElementById("second");
const currentDate = document.getElementById("currentDate");

const formateCheckbox = document.getElementById("formate");
const formateContainer = document.getElementById("formate_input");

const weatherLocation = document.getElementById("weatherLocation");
const weatherSummary = document.getElementById("weatherSummary");
const weatherTemp = document.getElementById("weatherTemp");
const weatherCityInput = document.getElementById("weatherCityInput");
const weatherRefreshButton = document.getElementById("weatherRefreshButton");

const focusTimerDisplay = document.getElementById("focusTimerDisplay");
const focusModeLabel = document.getElementById("focusModeLabel");
const focusActionButtons = document.querySelectorAll(".focus-action");
const focusPresetButtons = document.querySelectorAll(".focus-presets button");
const focusCustomDuration = document.getElementById("focusCustomDuration");
const focusCustomSetBtn = document.getElementById("focusCustomSetBtn");

// Custom Quote Selectors
const quoteText = document.getElementById("quoteText");
const quoteAuthor = document.getElementById("quoteAuthor");
const quoteRefreshBtn = document.getElementById("quoteRefreshBtn");

// Collapsible Sidebar Selector
const sidebarToggle = document.getElementById("sidebarToggle");

// Watch Customization Selectors
const toggleSecondHand = document.getElementById("toggleSecondHand");
const toggleStars = document.getElementById("toggleStars");
const orbitStyleBtns = document.querySelectorAll("#orbitStyleSelector button");
const orbitRing1 = document.getElementById("orbitRing1");
const orbitRing2 = document.getElementById("orbitRing2");
const orbitRing3 = document.getElementById("orbitRing3");
const sliderPlanetSize = document.getElementById("sliderPlanetSize");
const sliderOrbitThickness = document.getElementById("sliderOrbitThickness");
const sliderSunSize = document.getElementById("sliderSunSize");

// Widget Re-order Selectors
const widgetOrderListContainer = document.getElementById("widgetOrderList");
const dashboardContainer = document.getElementById("dashboard");
const widgetToggleInputs = document.querySelectorAll("[data-widget-toggle]");
const toggleWidgetsGlobal = document.getElementById("toggleWidgetsGlobal");
const widgetsSubSettings = document.getElementById("widgetsSubSettings");

const settingsBar = document.getElementById("settingBar");
const settingsTabs = document.querySelectorAll(".settings-tab");
const settingsPanes = document.querySelectorAll(".settings-pane");

const widgetTargets = {
  date: document.getElementById("widget-date"),
  quote: document.getElementById("widget-quote"),
  weather: document.getElementById("widget-weather"),
  focus: document.getElementById("widget-focus"),
  shortcuts: document.getElementById("widget-shortcuts"),
  notes: document.getElementById("widget-notes"),
  todo: document.getElementById("widget-todo"),
};

const defaultWidgetOrder = ["date", "quote", "weather", "focus", "shortcuts", "notes", "todo"];

const defaultWidgetVisibility = {
  date: true,
  quote: true,
  weather: true,
  focus: true,
  shortcuts: true,
  notes: true,
  todo: true,
};

const widgetState = {
  order: [...defaultWidgetOrder],
};

const weatherState = {
  city: "",
  hasCachedData: false,
  daily: null
};

const focusState = {
  mode: "focus",
  running: false,
  remainingSeconds: 25 * 60,
  intervalId: null,
  presets: {
    focus: 25 * 60,
    shortBreak: 5 * 60,
    longBreak: 15 * 60,
  },
};

const quotesList = [
  { text: "The stars don't look bigger, but they do look brighter.", author: "Sally Ride" },
  { text: "Somewhere, something incredible is waiting to be known.", author: "Carl Sagan" },
  { text: "For in the idea of space, there is a kind of infinity.", author: "Gaston Bachelard" },
  { text: "The cosmos is within us. We are made of star-stuff.", author: "Carl Sagan" },
  { text: "Across the sea of space, the stars are other suns.", author: "Christiaan Huygens" },
  { text: "Do not look at the stars as bright spots only. Try to take in the vastness of the universe.", author: "Maria Mitchell" },
  { text: "Focus is a matter of deciding what things you're not going to do.", author: "John Carmack" },
  { text: "Time you enjoy wasting is not wasted time.", author: "Marthe Troly-Curtin" },
  { text: "Simplicity is the ultimate sophistication.", author: "Leonardo da Vinci" },
  { text: "Quiet minds cannot be perplexed or frightened.", author: "Robert Louis Stevenson" },
  { text: "Slow down and everything you're chasing will come around and catch you.", author: "John De Paula" },
  { text: "It is during our darkest moments that we must focus to see the light.", author: "Aristotle" },
  { text: "The universe is under no obligation to make sense to you.", author: "Neil deGrasse Tyson" },
  { text: "To look up at the stars is always to feel humbled, yet inspired.", author: "Unknown" },
  { text: "Believe in the me that believes in you!", author: "Kamina (Gurren Lagann)" },
  { text: "If you don't take risks, you can't create a future!", author: "Monkey D. Luffy (One Piece)" },
  { text: "The ticket to the future is always open.", author: "Vash the Stampede (Trigun)" },
  { text: "The moment you think about giving up, think of the reason why you held on so long.", author: "Natsu Dragneel (Fairy Tail)" },
  { text: "If you don't like your destiny, don't accept it. Instead, have the courage to change it.", author: "Naruto Uzumaki (Naruto)" },
  { text: "Knowing what it feels like to be in pain is exactly why we try to be kind to others.", author: "Jiraiya (Naruto)" },
  { text: "We are all like fireworks: We climb, we shine and always go our separate ways.", author: "Toshiro Hitsugaya (Bleach)" },
  { text: "Fear is not evil. It tells you what your weakness is, so you can become stronger.", author: "Gildarts Clive (Fairy Tail)" },
  { text: "Even if we forget the faces of our friends, we will never forget the bonds we shared.", author: "Yuzuru Otonashi (Angel Beats!)" }
];

// ==========================================
// 2. HELPER UTILITIES
// ==========================================
function toBoolean(value, fallback = false) {
  if (value === true || value === "true") {
    return true;
  }
  if (value === false || value === "false") {
    return false;
  }
  return fallback;
}

const storage = {
  async get(keys) {
    if (globalThis.chrome?.storage?.local) {
      return new Promise((resolve) => {
        chrome.storage.local.get(keys, resolve);
      });
    }
    return keys.reduce((result, key) => {
      result[key] = localStorage.getItem(key);
      return result;
    }, {});
  },
  async set(items) {
    // Sync to localStorage as a fast cache to prevent layout shift & FOUC on reload
    Object.entries(items).forEach(([key, value]) => {
      try {
        localStorage.setItem(key, value);
      } catch (e) {
        console.error("Failed to write to localStorage cache:", e);
      }
    });

    if (globalThis.chrome?.storage?.local) {
      return new Promise((resolve) => {
        chrome.storage.local.set(items, resolve);
      });
    }
  },
  async clear() {
    try {
      localStorage.clear();
    } catch (e) {
      console.error("Failed to clear localStorage cache:", e);
    }
    if (globalThis.chrome?.storage?.local) {
      return new Promise((resolve) => {
        chrome.storage.local.clear(resolve);
      });
    }
  },
};

const themesList = [
  "neo", "green", "gray", "sky", "neon", "warm", "coffee", "dark", 
  "black", "ocean", "sunset", "forest", "sakura", "cyberpunk", "paper"
];

function applyTheme(themeName) {
  themesList.forEach((t) => {
    document.body.classList.remove(t);
  });
  document.body.classList.add(themeName);
}

function showToast(message) {
  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    container.className = "toast-container";
    document.body.appendChild(container);
  }

  const toast = document.createElement("div");
  toast.className = "toast-notification";
  toast.innerHTML = `<span class="toast-message">${message}</span>`;
  container.appendChild(toast);

  // Trigger reveal animation
  setTimeout(() => toast.classList.add("show"), 10);

  // Remove toast after duration
  setTimeout(() => {
    toast.classList.remove("show");
    toast.addEventListener("transitionend", () => {
      toast.remove();
      if (container.children.length === 0) {
        container.remove();
      }
    });
  }, 3000);
}

// ==========================================================
// 3. SETTINGS & TAB CONTROLS
// ==========================================
function setSettingsOpen(isOpen) {
  settingsBar.classList.toggle("is-open", isOpen);
  document.getElementById("settingIcon").setAttribute("data-event", isOpen ? "opened" : "closed");
  const rightTodoPanel = document.getElementById("rightTodoPanel");
  if (rightTodoPanel) {
    rightTodoPanel.classList.toggle("settings-open", isOpen);
  }
}

function setSettingsTab(tabName) {
  settingsTabs.forEach((tab) => {
    tab.classList.toggle("is-active", tab.getAttribute("data-settings-tab") === tabName);
  });
  settingsPanes.forEach((pane) => {
    const isActive = pane.getAttribute("data-settings-panel") === tabName;
    pane.hidden = !isActive;
  });
  storage.set({ settingsTab: tabName });
}

// ==========================================
// 4. QUOTES LOGIC
// ==========================================
function loadRandomQuote() {
  const randomIndex = Math.floor(Math.random() * quotesList.length);
  const selectedQuote = quotesList[randomIndex];
  quoteText.style.opacity = 0;
  quoteAuthor.style.opacity = 0;
  
  setTimeout(() => {
    quoteText.textContent = `"${selectedQuote.text}"`;
    quoteAuthor.textContent = `— ${selectedQuote.author}`;
    quoteText.style.opacity = 1;
    quoteAuthor.style.opacity = 1;
  }, 250);
}

quoteRefreshBtn.addEventListener("click", loadRandomQuote);

// ==========================================
// 5. SIDEBAR COLLAPSE LOGIC
// ==========================================
async function toggleSidebarCollapse(isCollapsed) {
  const body = document.body;
  if (typeof isCollapsed === "boolean") {
    body.classList.toggle("body-sidebar-collapsed", isCollapsed);
  } else {
    body.classList.toggle("body-sidebar-collapsed");
  }
  const currentCollapsed = body.classList.contains("body-sidebar-collapsed");
  await storage.set({ sidebarCollapsed: String(currentCollapsed) });

  // Relocate widgets dynamically based on the new sidebar collapse state
  applyWidgetOrder(widgetState.order);
}

sidebarToggle.addEventListener("click", () => toggleSidebarCollapse());

// ==========================================
// 5.5 MASTER WIDGETS TOGGLE LOGIC
// ==========================================
async function updateWidgetsEnabledState(isEnabled, initialBoot = false) {
  document.body.classList.toggle("widgets-disabled", !isEnabled);
  if (widgetsSubSettings) {
    widgetsSubSettings.classList.toggle("is-disabled", !isEnabled);
  }
  if (!initialBoot) {
    await storage.set({ widgetsEnabled: String(isEnabled) });
  }
}

if (toggleWidgetsGlobal) {
  toggleWidgetsGlobal.addEventListener("change", () => {
    updateWidgetsEnabledState(toggleWidgetsGlobal.checked);
  });
}

// ==========================================
// 6. WIDGET VISIBILITY & SORTING
// ==========================================
function getWidgetVisibilityFromInputs() {
  const visibility = {};
  widgetToggleInputs.forEach((toggle) => {
    const widgetKey = toggle.getAttribute("data-widget-toggle");
    visibility[widgetKey] = toggle.checked;
  });
  return visibility;
}

function applyWidgetVisibility(visibility) {
  const resolvedVisibility = { ...defaultWidgetVisibility, ...visibility };
  Object.entries(widgetTargets).forEach(([key, element]) => {
    if (!element) return;
    element.classList.toggle("widget-hidden", !resolvedVisibility[key]);
  });

  const allHidden = Object.values(resolvedVisibility).every((v) => v === false);
  const emptyState = document.getElementById("dashboardEmptyState");
  if (emptyState) {
    emptyState.classList.toggle("widget-hidden", !allHidden);
  }

  updateSidebarEmptyState();
}

function getEffectiveWidgetOrder() {
  const pinnedKeys = Object.keys(pinnedWidgets).filter(key => pinnedWidgets[key]?.pinned);
  const unpinnedKeys = widgetState.order.filter(key => !pinnedKeys.includes(key));
  const sortedPinnedKeys = widgetState.order.filter(key => pinnedKeys.includes(key));
  return [...sortedPinnedKeys, ...unpinnedKeys];
}

function applyWidgetOrder(order) {
  const effectiveOrder = getEffectiveWidgetOrder();
  
  // Calculate sidebar right edge once to avoid layout reflows in loop
  const isSidebarCollapsed = document.body.classList.contains("body-sidebar-collapsed");
  const widgetsDisabled = document.body.classList.contains("widgets-disabled");
  const dashboardRect = dashboardContainer && !isSidebarCollapsed && !widgetsDisabled
    ? dashboardContainer.getBoundingClientRect()
    : null;
  const sidebarRight = dashboardRect ? dashboardRect.right : 0;

  effectiveOrder.forEach((widgetKey) => {
    const element = document.getElementById(`widget-${widgetKey}`);
    if (element) {
      const isPinned = pinnedWidgets[widgetKey]?.pinned;
      
      if (!isPinned || !isSidebarCollapsed) {
        dashboardContainer.appendChild(element);
        element.classList.remove("is-pinned");
        element.style.left = "";
        element.style.top = "";
      } else {
        element.classList.add("is-pinned");
        document.body.appendChild(element);
        
        let targetX = pinnedWidgets[widgetKey].x;
        let targetY = pinnedWidgets[widgetKey].y;
        
        // Push widget to the right if it overlaps with the open sidebar
        if (sidebarRight > 0 && targetX < sidebarRight && !element.classList.contains("is-dragging")) {
          // Keep the relative offset from the left edge of the sidebar
          targetX = sidebarRight + Math.max(10, targetX);
        }
        
        element.style.left = `${targetX}px`;
        element.style.top = `${targetY}px`;
      }
    }
  });

  updateSidebarEmptyState();
}

function updateSidebarEmptyState() {
  const sidebarWidgetsCount = Object.keys(widgetTargets).filter((key) => {
    const toggleEl = document.querySelector(`[data-widget-toggle="${key}"]`);
    const isVisible = toggleEl ? toggleEl.checked : true;
    const isPinned = pinnedWidgets[key]?.pinned || false;
    return isVisible && !isPinned;
  }).length;

  const sidebarToggle = document.getElementById("sidebarToggle");
  if (sidebarWidgetsCount === 0) {
    if (sidebarToggle) {
      sidebarToggle.classList.add("sidebar-toggle-hidden");
    }
    document.body.classList.add("body-sidebar-collapsed");
  } else {
    if (sidebarToggle) {
      sidebarToggle.classList.remove("sidebar-toggle-hidden");
    }
    // Restore sidebarCollapsed state from storage/localStorage
    const collapsedVal = localStorage.getItem("sidebarCollapsed");
    const isCollapsed = collapsedVal !== "false";
    document.body.classList.toggle("body-sidebar-collapsed", isCollapsed);
  }
}

function renderWidgetOrderList(order) {
  widgetOrderListContainer.innerHTML = "";
  order.forEach((widgetKey, idx) => {
    const item = document.createElement("div");
    item.className = "widget-order-item";

    const nameSpan = document.createElement("span");
    nameSpan.className = "settings-label-with-icon";
    const prettyNames = {
      date: "Date HUD",
      quote: "Quotes HUD",
      weather: "Weather Card",
      focus: "Focus Timer",
      shortcuts: "Shortcuts Grid",
      notes: "Sticky Notes",
      todo: "Todo Checklist",
    };
    
    const svgIcons = {
      date: ` <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-calendar-day-fill" viewBox="0 0 16 16">
  <path d="M4 .5a.5.5 0 0 0-1 0V1H2a2 2 0 0 0-2 2v1h16V3a2 2 0 0 0-2-2h-1V.5a.5.5 0 0 0-1 0V1H4zM16 14a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V5h16zm-4.785-6.145a.428.428 0 1 0 0-.855.426.426 0 0 0-.43.43c0 .238.192.425.43.425m.336.563h-.672v4.105h.672zm-6.867 4.105v-2.3h2.261v-.61H4.684V7.801h2.464v-.61H4v5.332zm3.296 0h.676V9.98c0-.554.227-1.007.953-1.007.125 0 .258.004.329.015v-.613a2 2 0 0 0-.254-.02c-.582 0-.891.32-1.012.567h-.02v-.504H7.98z"/>
</svg>`,
      quote: `<span class="settings-label-with-icon">
                     <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-chat-right-quote-fill" viewBox="0 0 16 16">
  <path d="M16 2a2 2 0 0 0-2-2H2a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h9.586a1 1 0 0 1 .707.293l2.853 2.853a.5.5 0 0 0 .854-.353zM7.194 4.766q.13.188.227.401c.428.948.393 2.377-.942 3.706a.446.446 0 0 1-.612.01.405.405 0 0 1-.011-.59c.419-.416.672-.831.809-1.22-.269.165-.588.26-.93.26C4.775 7.333 4 6.587 4 5.667S4.776 4 5.734 4c.271 0 .528.06.756.166l.008.004c.169.07.327.182.469.324q.128.125.227.272M11 7.073c-.269.165-.588.26-.93.26-.958 0-1.735-.746-1.735-1.666S9.112 4 10.069 4c.271 0 .528.06.756.166l.008.004c.17.07.327.182.469.324q.128.125.227.272.131.188.228.401c.428.948.392 2.377-.942 3.706a.446.446 0 0 1-.613.01.405.405 0 0 1-.011-.59c.42-.416.672-.831.81-1.22z"/>
</svg>`,
      weather: `<span class="settings-label-with-icon">
                       <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-clouds-fill" viewBox="0 0 16 16">
  <path d="M11.473 9a4.5 4.5 0 0 0-8.72-.99A3 3 0 0 0 3 14h8.5a2.5 2.5 0 1 0-.027-5"/>
  <path d="M14.544 9.772a3.5 3.5 0 0 0-2.225-1.676 5.5 5.5 0 0 0-6.337-4.002 4.002 4.002 0 0 1 7.392.91 2.5 2.5 0 0 1 1.17 4.769z"/>
</svg>`,
      focus:` <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-hourglass-split" viewBox="0 0 16 16">
  <path d="M2.5 15a.5.5 0 1 1 0-1h1v-1a4.5 4.5 0 0 1 2.557-4.06c.29-.139.443-.377.443-.59v-.7c0-.213-.154-.451-.443-.59A4.5 4.5 0 0 1 3.5 3V2h-1a.5.5 0 0 1 0-1h11a.5.5 0 0 1 0 1h-1v1a4.5 4.5 0 0 1-2.557 4.06c-.29.139-.443.377-.443.59v.7c0 .213.154.451.443.59A4.5 4.5 0 0 1 12.5 13v1h1a.5.5 0 0 1 0 1zm2-13v1c0 .537.12 1.045.337 1.5h6.326c.216-.455.337-.963.337-1.5V2zm3 6.35c0 .701-.478 1.236-1.011 1.492A3.5 3.5 0 0 0 4.5 13s.866-1.299 3-1.48zm1 0v3.17c2.134.181 3 1.48 3 1.48a3.5 3.5 0 0 0-1.989-3.158C8.978 9.586 8.5 9.052 8.5 8.351z"/>
</svg>`,
      shortcuts: `<svg class="settings-item-icon" xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="currentColor" viewBox="0 0 16 16"><path d="M1 2.5A1.5 1.5 0 0 1 2.5 1h3A1.5 1.5 0 0 1 7 2.5v3A1.5 1.5 0 0 1 5.5 7h-3A1.5 1.5 0 0 1 1 5.5v-3zm8 0A1.5 1.5 0 0 1 10.5 1h3A1.5 1.5 0 0 1 15 2.5v3A1.5 1.5 0 0 1 13.5 7h-3A1.5 1.5 0 0 1 9 5.5v-3zm-8 8A1.5 1.5 0 0 1 2.5 9h-3A1.5 1.5 0 0 1 1 10.5v3A1.5 1.5 0 0 1 2.5 15h3A1.5 1.5 0 0 1 7 13.5v-3zm8 8A1.5 1.5 0 0 1 10.5 9h3a1.5 1.5 0 0 1 1.5 1.5v3a1.5 1.5 0 0 1-1.5 1.5h-3A1.5 1.5 0 0 1 9 13.5v-3z"/></svg>`,
      notes: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-sticky-fill" viewBox="0 0 16 16"><path d="M2.5 1A1.5 1.5 0 0 0 1 2.5v11A1.5 1.5 0 0 0 2.5 15h6.086a1.5 1.5 0 0 0 1.06-.44l4.915-4.914A1.5 1.5 0 0 0 15 8.586V2.5A1.5 1.5 0 0 0 13.5 1zm6 8.5a1 1 0 0 1 1-1h4.396a.25.25 0 0 1 .177.427l-5.146 5.146a.25.25 0 0 1-.427-.177z"/></svg>`,
      todo: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-check-square-fill" viewBox="0 0 16 16"><path d="M2 0a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V2a2 2 0 0 0-2-2zm10.03 4.97a.75.75 0 0 1 .011 1.05l-3.992 4.99a.75.75 0 0 1-1.08.02L4.324 8.384a.75.75 0 1 1 1.06-1.06l2.094 2.093 3.473-4.425a.75.75 0 0 1 1.08-.022z"/></svg>`,
    };

    nameSpan.innerHTML = `${svgIcons[widgetKey] || ""} ${prettyNames[widgetKey] || widgetKey}`;
    item.appendChild(nameSpan);

    const btns = document.createElement("div");
    btns.className = "order-btns";

    const upBtn = document.createElement("button");
    upBtn.className = "order-btn";
    upBtn.type = "button";
    upBtn.textContent = "▲";
    upBtn.disabled = idx === 0;
    upBtn.addEventListener("click", () => moveWidget(idx, -1));

    const downBtn = document.createElement("button");
    downBtn.className = "order-btn";
    downBtn.type = "button";
    downBtn.textContent = "▼";
    downBtn.disabled = idx === order.length - 1;
    downBtn.addEventListener("click", () => moveWidget(idx, 1));

    btns.appendChild(upBtn);
    btns.appendChild(downBtn);
    item.appendChild(btns);
    widgetOrderListContainer.appendChild(item);
  });
}

async function moveWidget(currentIndex, direction) {
  const order = [...widgetState.order];
  const targetIndex = currentIndex + direction;
  if (targetIndex >= 0 && targetIndex < order.length) {
    const temp = order[currentIndex];
    order[currentIndex] = order[targetIndex];
    order[targetIndex] = temp;

    widgetState.order = order;
    applyWidgetOrder(order);
    renderWidgetOrderList(order);
    await storage.set({ widgetOrder: JSON.stringify(order) });
  }
}

widgetToggleInputs.forEach((toggle) => {
  toggle.addEventListener("change", async () => {
    const widgetKey = toggle.getAttribute("data-widget-toggle");
    const isVisible = toggle.checked;
    await storage.set({ [`show${widgetKey.charAt(0).toUpperCase()}${widgetKey.slice(1)}`]: String(isVisible) });
    
    // Crucial Bugfix: Read actual checkbox states rather than default values
    const currentVisibility = getWidgetVisibilityFromInputs();
    applyWidgetVisibility(currentVisibility);
  });
});

// ==========================================
// 7. ORBIT CLOCK RENDERING & CUSTOMIZATIONS
// ==========================================
let lastRenderedMinute = -1;
let lastRenderedDay = -1;
let lastRenderedUse24Hour = null;

function updateClockDisplay() {
  const now = new Date();
  const use24Hour = formateCheckbox.checked;
  const hours24 = now.getHours();
  const displayHour = use24Hour ? hours24 : hours24 % 12 || 12;
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  const milliseconds = now.getMilliseconds();

  // Smooth rotation degrees utilizing milliseconds
  const secondDegrees = (seconds + milliseconds / 1000) * 6;
  const minuteDegrees = minutes * 6 + (seconds + milliseconds / 1000) * 0.1;
  const hourDegrees = (hours24 % 12) * 30 + minutes * 0.5 + (seconds + milliseconds / 1000) * (30 / 3600);

  hourHand.style.transform = `rotate(${hourDegrees}deg)`;
  minuteHand.style.transform = `rotate(${minuteDegrees}deg)`;
  secondHand.style.transform = `rotate(${secondDegrees}deg)`;

  // Update text elements only if values have actually changed to minimize DOM reflows
  if (minutes !== lastRenderedMinute || use24Hour !== lastRenderedUse24Hour) {
    currentHour.textContent = displayHour;
    currentMinute.textContent = String(minutes).padStart(2, "0");
    lastRenderedMinute = minutes;
    lastRenderedUse24Hour = use24Hour;
  }

  const day = now.getDate();
  if (day !== lastRenderedDay) {
    currentDate.textContent = now.toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
    lastRenderedDay = day;
  }
}

function applyOrbitStyle(style) {
  orbitStyleBtns.forEach((btn) => {
    btn.classList.toggle("is-active", btn.getAttribute("data-orbit-style") === style);
  });
  const rings = [orbitRing1, orbitRing2, orbitRing3];
  rings.forEach((ring) => {
    if (!ring) return;
    ring.classList.remove("orbit-solid", "orbit-dotted");
    if (style === "solid") ring.classList.add("orbit-solid");
    if (style === "dotted") ring.classList.add("orbit-dotted");
  });
}

orbitStyleBtns.forEach((btn) => {
  btn.addEventListener("click", async () => {
    const style = btn.getAttribute("data-orbit-style");
    applyOrbitStyle(style);
    await storage.set({ orbitStyle: style });
  });
});

toggleSecondHand.addEventListener("change", async () => {
  const isVisible = toggleSecondHand.checked;
  document.body.classList.toggle("second-hand-hidden", !isVisible);
  await storage.set({ showSecondHand: String(isVisible) });
});

toggleStars.addEventListener("change", async () => {
  const isVisible = toggleStars.checked;
  document.body.classList.toggle("stars-hidden", !isVisible);
  await storage.set({ showStars: String(isVisible) });
});

// ==========================================
// 8. FOCUS / POMODORO STATE MACHINE
// ==========================================
function updateFocusDisplay() {
  focusTimerDisplay.textContent = formatDuration(Math.max(0, focusState.remainingSeconds));
  if (focusState.mode === "focus") {
    focusModeLabel.textContent = focusState.running ? "Focus session running" : "Focus session";
  } else if (focusState.mode === "shortBreak") {
    focusModeLabel.textContent = focusState.running ? "Short break running" : "Short break";
  } else {
    focusModeLabel.textContent = focusState.running ? "Long break running" : "Long break";
  }
}

function formatDuration(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

async function persistFocusState() {
  await storage.set({
    focusMode: focusState.mode,
    focusRemainingSeconds: String(focusState.remainingSeconds),
    focusMinutes: String(Math.round(focusState.presets.focus / 60)),
  });
}

function stopFocusTimer() {
  if (focusState.intervalId) {
    clearInterval(focusState.intervalId);
    focusState.intervalId = null;
  }
  focusState.running = false;

  document.body.classList.remove("body-focus-mode");
  if (document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch((err) => {
      console.warn("Exit fullscreen failed:", err);
    });
  }
  updateFocusDisplay();
}

async function setFocusMode(mode) {
  focusState.mode = mode;
  focusState.remainingSeconds = focusState.presets[mode];
  stopFocusTimer();
  updateFocusDisplay();
  await persistFocusState();
}

async function startFocusTimer() {
  if (focusState.running) {
    return;
  }

  focusState.running = true;
  updateFocusDisplay();

  if (focusState.mode === "focus") {
    document.body.classList.add("body-focus-mode");
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch((err) => {
        console.warn("Fullscreen permission denied or blocked:", err);
      });
    }
  }

  focusState.intervalId = setInterval(async () => {
    focusState.remainingSeconds -= 1;
    if (focusState.remainingSeconds <= 0) {
      focusState.remainingSeconds = 0;
      updateFocusDisplay();
      stopFocusTimer();

      if (focusState.mode === "focus") {
        await setFocusMode("shortBreak");
      } else {
        await setFocusMode("focus");
      }
      return;
    }
    updateFocusDisplay();
    await persistFocusState();
  }, 1000);
}

async function resetFocusTimer() {
  await setFocusMode(focusState.mode);
}

focusActionButtons.forEach((button) => {
  button.addEventListener("click", async () => {
    const action = button.getAttribute("data-focus-action");
    if (action === "start") {
      await startFocusTimer();
    }
    if (action === "pause") {
      stopFocusTimer();
      await persistFocusState();
    }
    if (action === "reset") {
      await resetFocusTimer();
    }
  });
});

focusPresetButtons.forEach((button) => {
  button.addEventListener("click", async () => {
    const minutes = Number(button.getAttribute("data-focus-minutes"));
    focusState.mode = "focus";
    focusState.presets.focus = minutes * 60;
    focusState.remainingSeconds = minutes * 60;
    stopFocusTimer();
    await persistFocusState();
    updateFocusDisplay();
  });
});

async function setCustomFocusDuration() {
  if (!focusCustomDuration) return;
  const valStr = focusCustomDuration.value.trim();

  // Parse format MM:SS or MM
  const match = valStr.match(/^(\d+)(?::([0-5]?\d))?$/);
  if (!match) {
    alert("Please enter a duration in MM:SS or MM format (e.g., 7:30 or 25).");
    focusCustomDuration.focus();
    return;
  }

  const minutes = parseInt(match[1], 10);
  const seconds = match[2] ? parseInt(match[2], 10) : 0;
  const totalSeconds = minutes * 60 + seconds;

  if (totalSeconds < 5 || totalSeconds > 180 * 60) {
    alert("Please enter a duration between 5 seconds and 180 minutes.");
    focusCustomDuration.focus();
    return;
  }

  focusState.mode = "focus";
  focusState.presets.focus = totalSeconds;
  focusState.remainingSeconds = totalSeconds;
  stopFocusTimer();
  updateFocusDisplay();
  await persistFocusState();

  focusCustomDuration.value = ""; // Clear input
}

if (focusCustomSetBtn) {
  focusCustomSetBtn.addEventListener("click", setCustomFocusDuration);
}

if (focusCustomDuration) {
  focusCustomDuration.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      setCustomFocusDuration();
    }
  });
}

// ==========================================
// 9. WEATHER API & FORECAST LOGIC
// ==========================================
function getWeatherSummary(code) {
  const weatherCodes = {
    0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
    45: "Fog", 48: "Rime fog", 51: "Light drizzle", 53: "Drizzle",
    55: "Dense drizzle", 56: "Freezing drizzle", 57: "Freezing drizzle",
    61: "Light rain", 63: "Rain", 65: "Heavy rain", 66: "Freezing rain",
    67: "Freezing rain", 71: "Light snow", 73: "Snow", 75: "Heavy snow",
    77: "Snow grains", 80: "Light showers", 81: "Showers", 82: "Violent showers",
    85: "Snow showers", 86: "Snow showers", 95: "Thunderstorm",
    96: "Thunderstorm with hail", 99: "Thunderstorm with hail",
  };
  return weatherCodes[code] || "Weather unavailable";
}

function getWeatherSVG(code, size = 32) {
  const sunPath = `<circle cx="16" cy="16" r="6" fill="#FFDF73" stroke="#E68A00" stroke-width="1.5"/><line x1="16" y1="3" x2="16" y2="7" stroke="#E68A00" stroke-width="2" stroke-linecap="round"/><line x1="16" y1="25" x2="16" y2="29" stroke="#E68A00" stroke-width="2" stroke-linecap="round"/><line x1="3" y1="16" x2="7" y2="16" stroke="#E68A00" stroke-width="2" stroke-linecap="round"/><line x1="25" y1="16" x2="29" y2="16" stroke="#E68A00" stroke-width="2" stroke-linecap="round"/><line x1="6.8" y1="6.8" x2="9.6" y2="9.6" stroke="#E68A00" stroke-width="2" stroke-linecap="round"/><line x1="22.4" y1="22.4" x2="25.2" y2="25.2" stroke="#E68A00" stroke-width="2" stroke-linecap="round"/><line x1="6.8" y1="25.2" x2="9.6" y2="22.4" stroke="#E68A00" stroke-width="2" stroke-linecap="round"/><line x1="22.4" y1="9.6" x2="25.2" y2="6.8" stroke="#E68A00" stroke-width="2" stroke-linecap="round"/>`;
  const cloudPath = `<path d="M9 20a5 5 0 0 1 5-5h.5a5.5 5.5 0 0 1 10.5-2.5h.5a4.5 4.5 0 0 1 0 9H9z" fill="#D2E8FF" stroke="#5C86B0" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  const rainPath = `<path d="M12 18a4 4 0 0 1 4-4h.4a4.5 4.5 0 0 1 8.6-2h.4a3.6 3.6 0 0 1 0 7.2H12z" fill="#A8CDFC" stroke="#3F6A9B" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><line x1="15" y1="21" x2="13" y2="25" stroke="#3F6A9B" stroke-width="2" stroke-linecap="round"/><line x1="20" y1="21" x2="18" y2="25" stroke="#3F6A9B" stroke-width="2" stroke-linecap="round"/><line x1="25" y1="21" x2="23" y2="25" stroke="#3F6A9B" stroke-width="2" stroke-linecap="round"/>`;
  const stormPath = `<path d="M12 18a4 4 0 0 1 4-4h.4a4.5 4.5 0 0 1 8.6-2h.4a3.6 3.6 0 0 1 0 7.2H12z" fill="#9FB5D0" stroke="#3F4F6B" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M18 20l-3 4h4l-2 5" stroke="#FFDF73" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const snowPath = `<path d="M12 18a4 4 0 0 1 4-4h.4a4.5 4.5 0 0 1 8.6-2h.4a3.6 3.6 0 0 1 0 7.2H12z" fill="#E2F1FF" stroke="#8AB1D6" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="15" cy="22" r="1.5" fill="#8AB1D6"/><circle cx="21" cy="22" r="1.5" fill="#8AB1D6"/><circle cx="27" cy="22" r="1.5" fill="#8AB1D6"/>`;

  let inner = "";
  if (code === 0) inner = sunPath;
  else if ([1, 2, 3].includes(code)) inner = `<g transform="translate(-2, -2)">${sunPath}</g><g transform="translate(1, 2)">${cloudPath}</g>`;
  else if ([45, 48].includes(code)) inner = `${cloudPath}<line x1="8" y1="21" x2="24" y2="21" stroke="#8AB1D6" stroke-width="2" stroke-linecap="round"/><line x1="10" y1="24" x2="22" y2="24" stroke="#8AB1D6" stroke-width="2" stroke-linecap="round"/>`;
  else if ([51, 53, 55, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) inner = rainPath;
  else if ([71, 73, 75, 77, 85, 86].includes(code)) inner = snowPath;
  else if ([95, 96, 99].includes(code)) inner = stormPath;
  else inner = cloudPath;

  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32">${inner}</svg>`;
}

function updateWeatherGraphic(code) {
  const weatherGraphic = document.getElementById("weatherGraphic");
  if (weatherGraphic) {
    weatherGraphic.innerHTML = getWeatherSVG(code, 38);
  }
}

async function fetchWeather(cityName) {
  const city = cityName || weatherState.city || "";
  const weatherCard = document.getElementById("weatherWidgetCard");

  if (!city) {
    weatherLocation.textContent = "No Location Set";
    weatherSummary.textContent = "Click to set city for weather";
    weatherTemp.textContent = "";
    const weatherGraphic = document.getElementById("weatherGraphic");
    if (weatherGraphic) {
      weatherGraphic.innerHTML = "";
    }
    if (weatherCard) {
      weatherCard.classList.remove("is-loading");
      weatherCard.classList.add("weather-empty");
    }
    return;
  }

  if (weatherCard) {
    weatherCard.classList.remove("weather-empty");
  }

  // Check if we have cached data for this specific city
  const isDifferentCity = weatherState.city && city.toLowerCase() !== weatherState.city.toLowerCase();
  const hasCache = weatherState.hasCachedData && !isDifferentCity;

  if (!hasCache) {
    if (weatherCard) weatherCard.classList.add("is-loading");
    weatherLocation.textContent = "Loading weather...";
    weatherSummary.textContent = "Fetching forecast...";
    weatherTemp.textContent = "--°";
  }

  try {
    let geocodeResponse = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`);
    let geocodeData = await geocodeResponse.json();
    let match = geocodeData?.results?.[0];

    if (!match && city.includes(",")) {
      const firstSegment = city.split(",")[0].trim();
      geocodeResponse = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(firstSegment)}&count=1&language=en&format=json`);
      geocodeData = await geocodeResponse.json();
      match = geocodeData?.results?.[0];
    }

    if (!match) {
      weatherLocation.textContent = "City not found";
      weatherSummary.textContent = "Try another location";
      if (weatherCard) weatherCard.classList.remove("is-loading");
      return;
    }

    const weatherResponse = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${match.latitude}&longitude=${match.longitude}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&temperature_unit=celsius&timezone=auto`
    );
    const weatherData = await weatherResponse.json();
    const currentWeather = weatherData.current;
    
    // Store daily data for forecast modal
    weatherState.daily = weatherData.daily;

    weatherState.city = match.name;
    const locationLabel = `${match.name}${match.admin1 ? `, ${match.admin1}` : ""}`;
    const summaryLabel = getWeatherSummary(currentWeather.weather_code);
    const tempLabel = `${Math.round(currentWeather.temperature_2m)}°`;

    weatherLocation.textContent = locationLabel;
    weatherSummary.textContent = summaryLabel;
    weatherTemp.textContent = tempLabel;
    updateWeatherGraphic(currentWeather.weather_code);
    
    // Cache the last loaded weather data
    const weatherInfoToCache = {
      city: match.name,
      locationLabel: locationLabel,
      summary: summaryLabel,
      temp: tempLabel,
      weatherCode: currentWeather.weather_code,
      daily: weatherData.daily
    };
    
    weatherState.hasCachedData = true;

    await storage.set({ 
      weatherCity: city,
      lastWeatherData: JSON.stringify(weatherInfoToCache)
    });

    if (weatherCard) {
      weatherCard.classList.remove("is-loading");
    }
  } catch (error) {
    console.error("fetchWeather error:", error);
    if (!hasCache) {
      weatherLocation.textContent = "Weather unavailable";
      weatherSummary.textContent = "Check your connection or try again";
      weatherTemp.textContent = "--°";
      if (weatherCard) weatherCard.classList.remove("is-loading");
    }
  }
}

async function fetchWeatherByCoords(latitude, longitude, cityName) {
  const weatherCard = document.getElementById("weatherWidgetCard");
  const hasCache = weatherState.hasCachedData;

  if (!hasCache) {
    if (weatherCard) weatherCard.classList.add("is-loading");
    weatherLocation.textContent = "Loading weather...";
    weatherSummary.textContent = "Fetching forecast...";
    weatherTemp.textContent = "--°";
  }

  try {
    const weatherResponse = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&temperature_unit=celsius&timezone=auto`
    );
    const weatherData = await weatherResponse.json();
    const currentWeather = weatherData.current;

    // Store daily data for forecast modal
    weatherState.daily = weatherData.daily;

    weatherState.city = cityName;
    const locationLabel = cityName;
    const summaryLabel = getWeatherSummary(currentWeather.weather_code);
    const tempLabel = `${Math.round(currentWeather.temperature_2m)}°`;

    weatherLocation.textContent = locationLabel;
    weatherSummary.textContent = summaryLabel;
    weatherTemp.textContent = tempLabel;
    updateWeatherGraphic(currentWeather.weather_code);
    
    // Cache the last loaded weather data
    const weatherInfoToCache = {
      city: cityName,
      locationLabel: locationLabel,
      summary: summaryLabel,
      temp: tempLabel,
      weatherCode: currentWeather.weather_code,
      daily: weatherData.daily
    };
    
    weatherState.hasCachedData = true;

    await storage.set({ 
      weatherCity: cityName,
      lastWeatherData: JSON.stringify(weatherInfoToCache)
    });

    if (weatherCard) {
      weatherCard.classList.remove("is-loading");
    }
  } catch (error) {
    console.error("fetchWeatherByCoords error:", error);
    if (!hasCache) {
      weatherLocation.textContent = "Weather unavailable";
      weatherSummary.textContent = "Check your connection or try again";
      weatherTemp.textContent = "--°";
      if (weatherCard) weatherCard.classList.remove("is-loading");
    }
  }
}

async function autoDetectLocation() {
  const weatherCard = document.getElementById("weatherWidgetCard");
  weatherLocation.textContent = "Detecting location...";
  weatherSummary.textContent = "Checking coordinates...";

  const fallbackIPDetect = async () => {
    try {
      const response = await fetch("https://ipapi.co/json/");
      const data = await response.json();
      if (data.latitude && data.longitude) {
        const cityLabel = data.city ? `${data.city}, ${data.region_code || data.region || ""}` : "Detected Location";
        await fetchWeatherByCoords(data.latitude, data.longitude, cityLabel);
        return true;
      }
    } catch (e) {
      console.error("IP geolocation failed", e);
    }
    return false;
  };

  if ("geolocation" in navigator) {
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;
        let cityName = "Detected Location";
        try {
          const geoRes = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`);
          const geoData = await geoRes.json();
          cityName = geoData.city || geoData.locality || "Detected Location";
          if (geoData.principalSubdivision) {
            cityName += `, ${geoData.principalSubdivision}`;
          }
        } catch (e) {
          console.error("Reverse geocoding failed", e);
        }
        await fetchWeatherByCoords(lat, lon, cityName);
      },
      async (error) => {
        console.warn("HTML5 geolocation failed, using IP fallback.");
        const success = await fallbackIPDetect();
        if (!success) {
          weatherLocation.textContent = "Add a city";
          weatherSummary.textContent = "Location detection failed. Enter a city.";
          if (weatherCard) weatherCard.classList.remove("is-loading");
        }
      },
      { timeout: 4000 }
    );
  } else {
    const success = await fallbackIPDetect();
    if (!success) {
      weatherLocation.textContent = "Add a city";
      weatherSummary.textContent = "Enter a location to load weather";
      if (weatherCard) weatherCard.classList.remove("is-loading");
    }
  }
}

// Location input visibility toggle
const weatherLocationIcon = document.getElementById("weatherLocationIcon");
const weatherControls = document.getElementById("weatherControls");
if (weatherLocationIcon && weatherControls) {
  weatherLocationIcon.addEventListener("click", (e) => {
    e.stopPropagation(); // Avoid opening the forecast modal
    weatherControls.classList.toggle("widget-hidden");
  });
}

// 7-Day Forecast Modal triggers
const weatherRowClickable = document.getElementById("weatherRowClickable");
const forecastModal = document.getElementById("weatherForecastModal");
const closeForecastBtn = document.getElementById("closeForecastBtn");
const forecastLocationName = document.getElementById("forecastLocationName");
const forecastDaysContainer = document.getElementById("forecastDaysContainer");

function showForecastModal() {
  forecastLocationName.textContent = weatherLocation.textContent;
  forecastDaysContainer.innerHTML = "";

  if (!weatherState.daily || !weatherState.daily.time) {
    forecastDaysContainer.innerHTML = `<div style="text-align: center; opacity: 0.65; padding: 24px;">No forecast data loaded. Make sure location detection is working.</div>`;
    forecastModal.classList.add("is-open");
    return;
  }

  const times = weatherState.daily.time;
  const codes = weatherState.daily.weather_code;
  const maxTemps = weatherState.daily.temperature_2m_max;
  const minTemps = weatherState.daily.temperature_2m_min;

  times.forEach((timeStr, idx) => {
    const date = new Date(timeStr + "T00:00:00");
    const dayName = idx === 0 ? "Today" : date.toLocaleDateString("en-US", { weekday: "long" });
    const code = codes[idx];
    const maxTemp = Math.round(maxTemps[idx]);
    const minTemp = Math.round(minTemps[idx]);

    const row = document.createElement("div");
    row.className = "forecast-day-row";
    row.style.animation = `paneReveal 0.3s cubic-bezier(0.16, 1, 0.3, 1) ${idx * 0.04}s both`;

    row.innerHTML = `
      <span class="forecast-day-name">${dayName}</span>
      <div class="forecast-day-graphic">${getWeatherSVG(code, 26)}</div>
      <span class="forecast-day-desc">${getWeatherSummary(code)}</span>
      <div class="forecast-day-temps">
        <span class="temp-max">${maxTemp}°</span>
        <span class="temp-min">${minTemp}°</span>
      </div>
    `;
    forecastDaysContainer.appendChild(row);
  });

  forecastModal.classList.add("is-open");
}

if (weatherRowClickable && forecastModal) {
  weatherRowClickable.addEventListener("click", (e) => {
    if (!weatherState.city) {
      if (weatherControls) {
        weatherControls.classList.toggle("widget-hidden");
        if (!weatherControls.classList.contains("widget-hidden")) {
          weatherCityInput.focus();
        }
      }
    } else {
      showForecastModal();
    }
  });
  
  const closeFn = () => {
    forecastModal.classList.remove("is-open");
  };

  if (closeForecastBtn) {
    closeForecastBtn.addEventListener("click", closeFn);
  }

  forecastModal.addEventListener("click", (e) => {
    if (e.target === forecastModal) {
      closeFn();
    }
  });
}

weatherRefreshButton.addEventListener("click", () => {
  fetchWeather(weatherCityInput.value.trim());
  weatherControls.classList.add("widget-hidden");
});

weatherCityInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    fetchWeather(weatherCityInput.value.trim());
    weatherControls.classList.add("widget-hidden");
  }
});

const weatherDetectBtn = document.getElementById("weatherDetectBtn");
if (weatherDetectBtn) {
  weatherDetectBtn.addEventListener("click", () => {
    autoDetectLocation();
    weatherControls.classList.add("widget-hidden");
  });
}

// ==========================================================
// 10. NEW WIDGETS LOGIC (NOTES, TODO, PINNING)
// ==========================================

// Global Pinned Widgets State
let pinnedWidgets = {};

// Todo Checklist State
let todoItems = [];

// Debounce helper for Notes auto-save
function debounce(func, timeout = 500) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => { func.apply(this, args); }, timeout);
  };
}

// Format command handler for contenteditable elements
function formatText(command, value = null) {
  document.execCommand(command, false, value);
}

// -----------------------------
// A. STICKY NOTES LOGIC
// -----------------------------
const notesEditor = document.getElementById("notesEditor");
const notesToolbar = document.querySelector(".notes-toolbar");
const notesTabsContainer = document.getElementById("notesTabsContainer");
const addNoteTabBtn = document.getElementById("addNoteTabBtn");
const noteTitleInput = document.getElementById("noteTitleInput");

let notesData = {
  activeNoteId: null,
  notes: []
};

// Render notes tabs dynamically
function renderNotesTabs() {
  if (!notesTabsContainer) return;
  notesTabsContainer.innerHTML = "";

  notesData.notes.forEach((note) => {
    const tab = document.createElement("div");
    tab.className = `note-tab ${note.id === notesData.activeNoteId ? "is-active" : ""}`;
    tab.setAttribute("data-id", note.id);
    
    // Truncate title if too long for display chip
    const displayName = note.title.trim() || "Untitled Note";
    const titleSpan = document.createElement("span");
    titleSpan.textContent = displayName.length > 15 ? displayName.substring(0, 12) + "..." : displayName;
    tab.appendChild(titleSpan);

    // Only render close button if there is more than 1 note
    if (notesData.notes.length > 1) {
      const closeBtn = document.createElement("button");
      closeBtn.className = "note-tab-close-btn";
      closeBtn.innerHTML = "×";
      closeBtn.type = "button";
      closeBtn.title = "Delete Note";
      closeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        deleteNote(note.id);
      });
      tab.appendChild(closeBtn);
    }

    tab.addEventListener("click", () => selectNote(note.id));
    notesTabsContainer.appendChild(tab);
  });

  // Scroll active tab into view
  const activeTab = notesTabsContainer.querySelector(".note-tab.is-active");
  if (activeTab) {
    activeTab.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
  }
}

// Select note tab
function selectNote(noteId) {
  notesData.activeNoteId = noteId;
  const note = notesData.notes.find(n => n.id === noteId);
  if (note && notesEditor && noteTitleInput) {
    notesEditor.innerHTML = note.content || "";
    noteTitleInput.value = note.title || "";
  }
  renderNotesTabs();
  saveNotesData();
}

// Save notes to storage
async function saveNotesData() {
  await storage.set({ notesData: JSON.stringify(notesData) });
}

// Create new note
async function createNewNote() {
  const newId = "note-" + Date.now() + "-" + Math.random().toString(36).substr(2, 9);
  const newNote = {
    id: newId,
    title: `Note ${notesData.notes.length + 1}`,
    content: ""
  };
  notesData.notes.push(newNote);
  notesData.activeNoteId = newId;
  selectNote(newId);
}

// Delete note
async function deleteNote(noteId) {
  const note = notesData.notes.find(n => n.id === noteId);
  if (!note) return;

  // If the note has content, ask for confirmation
  const hasContent = note.content && note.content.replace(/<[^>]*>/g, '').trim().length > 0;
  if (hasContent && !confirm(`Are you sure you want to delete "${note.title || 'this note'}"?`)) {
    return;
  }

  const noteIndex = notesData.notes.findIndex(n => n.id === noteId);
  notesData.notes = notesData.notes.filter(n => n.id !== noteId);

  // If we deleted the active note, activate another one
  if (notesData.activeNoteId === noteId) {
    const nextActiveIndex = Math.min(noteIndex, notesData.notes.length - 1);
    notesData.activeNoteId = notesData.notes[nextActiveIndex].id;
  }

  const activeNote = notesData.notes.find(n => n.id === notesData.activeNoteId);
  if (activeNote && notesEditor && noteTitleInput) {
    notesEditor.innerHTML = activeNote.content || "";
    noteTitleInput.value = activeNote.title || "";
  }

  renderNotesTabs();
  await saveNotesData();
}

if (notesToolbar && notesEditor) {
  // Toolbar formatting clicks
  notesToolbar.addEventListener("click", (e) => {
    const btn = e.target.closest(".toolbar-btn");
    if (!btn) return;
    e.preventDefault();
    const command = btn.getAttribute("data-command");
    formatText(command);
    notesEditor.focus();
  });

  // Debounced auto-save content on input
  const autoSaveNotes = debounce(async () => {
    const activeNote = notesData.notes.find(n => n.id === notesData.activeNoteId);
    if (activeNote) {
      activeNote.content = notesEditor.innerHTML;
      await saveNotesData();
    }
  }, 500);

  notesEditor.addEventListener("input", autoSaveNotes);

  // Format shortcuts (Ctrl+B, Ctrl+I, Ctrl+U) inside notes editor
  notesEditor.addEventListener("keydown", (e) => {
    if (e.ctrlKey) {
      if (e.key === "b" || e.key === "B") {
        e.preventDefault();
        formatText("bold");
      }
      if (e.key === "i" || e.key === "I") {
        e.preventDefault();
        formatText("italic");
      }
      if (e.key === "u" || e.key === "U") {
        e.preventDefault();
        formatText("underline");
      }
    }
  });
}

// Bind add note button click
if (addNoteTabBtn) {
  addNoteTabBtn.addEventListener("click", createNewNote);
}

// Bind note title input change to update tabs and state
if (noteTitleInput) {
  noteTitleInput.addEventListener("input", async () => {
    const activeNote = notesData.notes.find(n => n.id === notesData.activeNoteId);
    if (activeNote) {
      activeNote.title = noteTitleInput.value;
      renderNotesTabs();
      await saveNotesData();
    }
  });
}

// -----------------------------
// B. TODO CHECKLIST LOGIC
// -----------------------------
const todoInput = document.getElementById("todoInput");
const todoAddBtn = document.getElementById("todoAddBtn");
const todoListContainer = document.getElementById("todoListContainer");
const todoInputToolbar = document.querySelector(".todo-input-toolbar");
const rightTodoList = document.getElementById("rightTodoList");

// Setup todo text formatting clicks
if (todoInputToolbar && todoInput) {
  todoInputToolbar.addEventListener("click", (e) => {
    const btn = e.target.closest(".todo-toolbar-btn");
    if (!btn) return;
    e.preventDefault();
    const command = btn.getAttribute("data-command");
    formatText(command);
    todoInput.focus();
  });
}

// Add todo handler
async function addTodoItem() {
  if (!todoInput) return;
  const content = todoInput.innerHTML.trim();
  const textContent = todoInput.textContent.trim();
  if (!textContent && !content) return;

  const newItem = {
    id: "todo-" + Date.now() + "-" + Math.random().toString(36).substr(2, 9),
    text: content,
    completed: false
  };

  todoItems.push(newItem);
  todoInput.innerHTML = ""; // Clear input
  
  await saveTodoItems();
  renderTodoLists();
}

if (todoAddBtn && todoInput) {
  todoAddBtn.addEventListener("click", addTodoItem);

  // Key listeners inside todo input (Enter adds, formats work too)
  todoInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      addTodoItem();
    }
    if (e.ctrlKey) {
      if (e.key === "b" || e.key === "B") {
        e.preventDefault();
        formatText("bold");
      }
      if (e.key === "i" || e.key === "I") {
        e.preventDefault();
        formatText("italic");
      }
    }
  });
}

async function saveTodoItems() {
  await storage.set({ todoItemsList: JSON.stringify(todoItems) });
}

// Toggle todo completion
async function toggleTodoItem(id, completed) {
  const item = todoItems.find(t => t.id === id);
  if (item) {
    item.completed = completed;
    await saveTodoItems();
    renderTodoLists();
  }
}

// Edit todo item text in place
async function editTodoItem(id, newText) {
  const item = todoItems.find(t => t.id === id);
  if (item) {
    item.text = newText;
    await saveTodoItems();
    // Sync to right reminders list directly without complete re-render (prevents losing focus)
    const rightItem = document.querySelector(`.right-todo-item[data-id="${id}"] .right-todo-text`);
    if (rightItem) {
      rightItem.innerHTML = newText;
    }
  }
}

// Delete todo item
async function deleteTodoItem(id) {
  todoItems = todoItems.filter(t => t.id !== id);
  await saveTodoItems();
  renderTodoLists();
}

// Render both the main todo checklist and the right reminders list
function renderTodoLists() {
  if (!todoListContainer || !rightTodoList) return;

  // 1. Render main widget checklist
  todoListContainer.innerHTML = "";
  todoItems.forEach(item => {
    const todoEl = document.createElement("div");
    todoEl.className = `todo-item ${item.completed ? 'is-completed' : ''}`;
    todoEl.setAttribute("data-id", item.id);

    const checkboxWrapper = document.createElement("div");
    checkboxWrapper.className = "todo-checkbox-wrapper";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "todo-checkbox";
    checkbox.checked = item.completed;
    checkbox.addEventListener("change", () => toggleTodoItem(item.id, checkbox.checked));
    checkboxWrapper.appendChild(checkbox);

    const textEl = document.createElement("div");
    textEl.className = "todo-item-text";
    textEl.contentEditable = "true";
    textEl.innerHTML = item.text;
    
    // Save in-place edits on input (debounced per item)
    const debouncedEdit = debounce((val) => editTodoItem(item.id, val), 600);
    textEl.addEventListener("input", () => debouncedEdit(textEl.innerHTML));
    
    // Format shortcuts inside task edits
    textEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        textEl.blur();
      }
      if (e.ctrlKey) {
        if (e.key === "b" || e.key === "B") {
          e.preventDefault();
          formatText("bold");
        }
        if (e.key === "i" || e.key === "I") {
          e.preventDefault();
          formatText("italic");
        }
      }
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "todo-delete-btn";
    deleteBtn.title = "Delete Task";
    deleteBtn.type = "button";
    deleteBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="currentColor" viewBox="0 0 16 16"><path d="M11 1.5v1h3.5a.5.5 0 0 1 0 1h-.538l-.853 10.66A2 2 0 0 1 11.115 16H4.885a2 2 0 0 1-1.993-1.84L2.038 3.5H1.5a.5.5 0 0 1 0-1H5v-1A1.5 1.5 0 0 1 6.5 0h3A1.5 1.5 0 0 1 11 1.5Zm-5 0v1h4v-1a.5.5 0 0 0-.5-.5h-3a.5.5 0 0 0-.5.5ZM4.5 5.029l.5 8.5a.5.5 0 1 0 .998-.06l-.5-8.5a.5.5 0 1 0-.998.06Zm6.53-.528a.5.5 0 0 0-.528.47l-.5 8.5a.5.5 0 0 0 .998.058l.5-8.5a.5.5 0 0 0-.47-.528ZM8 4.5a.5.5 0 0 0-.5.5v8.5a.5.5 0 0 0 1 0V5a.5.5 0 0 0-.5-.5Z"/></svg>`;
    deleteBtn.addEventListener("click", () => deleteTodoItem(item.id));

    todoEl.appendChild(checkboxWrapper);
    todoEl.appendChild(textEl);
    todoEl.appendChild(deleteBtn);
    todoListContainer.appendChild(todoEl);
  });

  // 2. Render right-side floating reminders panel (Only uncompleted tasks)
  rightTodoList.innerHTML = "";
  const uncompleted = todoItems.filter(t => !t.completed);
  uncompleted.forEach(item => {
    const chip = document.createElement("div");
    chip.className = "right-todo-item";
    chip.setAttribute("data-id", item.id);

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "right-todo-checkbox";
    checkbox.checked = false;
    checkbox.addEventListener("change", () => {
      chip.style.opacity = "0";
      chip.style.transform = "scale(0.9)";
      setTimeout(() => {
        toggleTodoItem(item.id, true);
      }, 200);
    });

    const textEl = document.createElement("div");
    textEl.className = "right-todo-text";
    textEl.innerHTML = item.text;

    chip.appendChild(checkbox);
    chip.appendChild(textEl);
    rightTodoList.appendChild(chip);
  });
  
  // Hide reminders header if empty
  const rightTodoHeader = document.querySelector(".right-todo-header");
  if (rightTodoHeader) {
    rightTodoHeader.style.display = uncompleted.length > 0 ? "block" : "none";
  }
}

// -----------------------------
// C. PINNING & DRAG AND DROP LOGIC
// -----------------------------

// Constrain coordinates to prevent overlap with top corners (sidebar button and settings cog)
function constrainCoords(left, top, width = 320, height = 200) {
  let newLeft = Math.max(10, Math.min(left, window.innerWidth - width - 10));
  let newTop = Math.max(10, Math.min(top, window.innerHeight - height - 10));

  // Avoid top-left sidebar toggle button (0,0) -> (90,90)
  if (newTop < 90 && newLeft < 90) {
    if (90 - newLeft < 90 - newTop) {
      newLeft = 90;
    } else {
      newTop = 90;
    }
  }

  // Avoid top-right settings sliders cog (window.innerWidth - 90, 0) -> (window.innerWidth, 90)
  if (newTop < 90 && newLeft + width > window.innerWidth - 90) {
    if ((newLeft + width) - (window.innerWidth - 90) < 90 - newTop) {
      newLeft = window.innerWidth - width - 90;
    } else {
      newTop = 90;
    }
  }

  return { x: newLeft, y: newTop };
}

// Default non-overlapping grid slots for pinned widgets (keeping center clock clear)
const defaultPinnedSlots = {
  date: { x: 40, y: 100 },
  quote: { x: 40, y: 280 },
  weather: { x: 40, y: 460 },
  shortcuts: { x: 40, y: 620 },
  notes: { x: -360, y: 100 },      // Negative values offset from right margin
  todo: { x: -360, y: 360 },
  focus: { x: -360, y: 620 }
};

// Check if two rectangles overlap
function isOverlapping(rect1, rect2) {
  return !(rect1.right < rect2.left || 
           rect1.left > rect2.right || 
           rect1.bottom < rect2.top || 
           rect1.top > rect2.bottom);
}

// Default widget heights to use when not rendered on boot
const defaultWidgetSizes = {
  date: { w: 320, h: 120 },
  quote: { w: 320, h: 140 },
  weather: { w: 320, h: 160 },
  shortcuts: { w: 320, h: 240 },
  notes: { w: 320, h: 380 },
  todo: { w: 320, h: 300 },
  focus: { w: 320, h: 220 }
};

function getWidgetDimensions(widgetKey, element) {
  const defaultSize = defaultWidgetSizes[widgetKey] || { w: 320, h: 200 };
  if (!element) return defaultSize;
  const rect = element.getBoundingClientRect();
  return {
    w: rect.width > 50 ? rect.width : defaultSize.w,
    h: rect.height > 50 ? rect.height : defaultSize.h
  };
}

// Resolve coordinate overlap by shifting widget downwards until it finds a clear slot, or shifting to other side if full
function resolveOverlap(widgetKey, coords, element) {
  const dims = getWidgetDimensions(widgetKey, element);
  let resolvedX = coords.x;
  let resolvedY = coords.y;
  const width = dims.w;
  const height = dims.h;

  let hasCollision = true;
  let attempts = 0;
  const maxAttempts = 20;

  while (hasCollision && attempts < maxAttempts) {
    hasCollision = false;
    const currentRect = {
      left: resolvedX,
      right: resolvedX + width,
      top: resolvedY,
      bottom: resolvedY + height
    };

    // Check against all other pinned widgets
    for (const [key, otherEl] of Object.entries(widgetTargets)) {
      if (key === widgetKey || !otherEl) continue;
      if (pinnedWidgets[key]?.pinned) {
        const otherSaved = pinnedWidgets[key];
        const otherDims = getWidgetDimensions(key, otherEl);
        const otherWidth = otherDims.w;
        const otherHeight = otherDims.h;

        const otherBox = {
          left: otherSaved.x,
          right: otherSaved.x + otherWidth,
          top: otherSaved.y,
          bottom: otherSaved.y + otherHeight
        };

        if (isOverlapping(currentRect, otherBox)) {
          resolvedY = otherSaved.y + otherHeight + 20; // Shift down by other widget height + spacing
          
          // If shifting down pushes the widget past the bottom screen limit:
          // Move it to the other side of the screen at the top slot!
          if (resolvedY + height > window.innerHeight - 10) {
            resolvedY = 100; // Reset to top
            if (resolvedX < window.innerWidth / 2) {
              resolvedX = window.innerWidth - width - 40; // Swap to right side
            } else {
              resolvedX = 40; // Swap to left side
            }
          }
          
          hasCollision = true;
          attempts++;
          break;
        }
      }
    }
  }

  return constrainCoords(resolvedX, resolvedY, width, height);
}

// Toggle a widget's pinned/floating state
async function toggleWidgetPin(widgetKey) {
  const widget = widgetTargets[widgetKey];
  if (!widget) return;

  const isCurrentlyPinned = pinnedWidgets[widgetKey]?.pinned || false;
  const newPinnedState = !isCurrentlyPinned;

  if (newPinnedState) {
    const defaultSlot = defaultPinnedSlots[widgetKey] || { x: 40, y: 100 };
    const defaultX = defaultSlot.x < 0 ? window.innerWidth + defaultSlot.x : defaultSlot.x;
    const defaultY = defaultSlot.y;

    let left = (pinnedWidgets[widgetKey]?.pinned && pinnedWidgets[widgetKey]?.x !== undefined) ? pinnedWidgets[widgetKey].x : defaultX;
    let top = (pinnedWidgets[widgetKey]?.pinned && pinnedWidgets[widgetKey]?.y !== undefined) ? pinnedWidgets[widgetKey].y : defaultY;

    // Migrate any legacy centered positions to slots to improve visual organization
    const centeredX = window.innerWidth / 2 - 160;
    const centeredY = window.innerHeight / 2 - 100;
    if (Math.abs(left - centeredX) < 10 && Math.abs(top - centeredY) < 10) {
      left = defaultX;
      top = defaultY;
    }

    const dims = getWidgetDimensions(widgetKey, widget);
    const initialCoords = constrainCoords(left, top, dims.w, dims.h);
    const coords = resolveOverlap(widgetKey, initialCoords, widget);

    pinnedWidgets[widgetKey] = { pinned: true, x: coords.x, y: coords.y };
  } else {
    pinnedWidgets[widgetKey] = { pinned: false, x: 0, y: 0 };
  }

  // Save changes
  await storage.set({ pinnedWidgets: JSON.stringify(pinnedWidgets) });

  // Dynamically relocate DOM elements depending on sidebar state
  applyWidgetOrder(widgetState.order);

  // Update pin button SVG path
  const pinBtn = widget.querySelector(".widget-pin-btn");
  const svgPath = pinBtn ? pinBtn.querySelector("path") : null;
  if (svgPath) {
    if (newPinnedState) {
      svgPath.setAttribute("d", "M9.828.722a.5.5 0 0 1 .354.146l4.95 4.95a.5.5 0 0 1 0 .707c-.48.48-1.072.588-1.503.588-.177 0-.335-.018-.46-.039l-3.134 3.134a6 6 0 0 1 .16 1.013c.046.702-.032 1.687-.72 2.375a.5.5 0 0 1-.707 0l-2.829-2.828-3.182 3.182c-.195.195-1.219.902-1.414.707s.512-1.22.707-1.414l3.182-3.182-2.828-2.829a.5.5 0 0 1 0-.707c.688-.688 1.673-.767 2.375-.72a6 6 0 0 1 1.013.16l3.134-3.133a3 3 0 0 1-.04-.461c0-.43.108-1.022.589-1.503a.5.5 0 0 1 .353-.146");
    } else {
      svgPath.setAttribute("d", "M4.146.146A.5.5 0 0 1 4.5 0h7a.5.5 0 0 1 .5.5v3.793l2 2V9.5a.5.5 0 0 1-.5.5h-4v4.5a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5V10h-4a.5.5 0 0 1-.5-.5V5.793l2-2V.5a.5.5 0 0 1 .146-.354zm.638 1.707L3.5 3.078v2.215l-1.854 1.853v1.708h10.708V8.854L10.5 7.001V4.786l-1.284-1.284a.5.5 0 0 1-.146-.354V1.5H5.5v.707a.5.5 0 0 1-.146.354z");
    }
  }

  // Show toast notification
  const widgetTitle = widget.querySelector(".widget-title")?.textContent.trim() || widgetKey;
  if (newPinnedState) {
    showToast(`${widgetTitle} pinned to homescreen`);
  } else {
    showToast(`${widgetTitle} removed from homescreen`);
  }
}

// Setup dragging event listeners for floating widgets
function makeWidgetDraggable(widget, dragHandle, widgetKey) {
  if (!widget || !dragHandle) return;

  let startX = 0, startY = 0, initialLeft = 0, initialTop = 0;

  dragHandle.addEventListener("mousedown", dragStart);
  dragHandle.addEventListener("touchstart", dragStart, { passive: false });

  function dragStart(e) {
    if (!widget.classList.contains("is-pinned")) return;

    // Don't drag if clicking buttons, links, or contenteditable fields
    if (e.target.closest("button") || e.target.closest("a") || e.target.closest("[contenteditable='true']")) {
      return;
    }

    e.preventDefault();

    const clientX = e.type === "touchstart" ? e.touches[0].clientX : e.clientX;
    const clientY = e.type === "touchstart" ? e.touches[0].clientY : e.clientY;

    startX = clientX;
    startY = clientY;

    const rect = widget.getBoundingClientRect();
    initialLeft = rect.left;
    initialTop = rect.top;

    widget.classList.add("is-dragging");

    document.addEventListener("mousemove", dragMove);
    document.addEventListener("mouseup", dragEnd);
    document.addEventListener("touchmove", dragMove, { passive: false });
    document.addEventListener("touchend", dragEnd);
  }

  function dragMove(e) {
    if (!widget.classList.contains("is-pinned")) return;
    e.preventDefault();

    const clientX = e.type === "touchmove" ? e.touches[0].clientX : e.clientX;
    const clientY = e.type === "touchmove" ? e.touches[0].clientY : e.clientY;

    const dx = clientX - startX;
    const dy = clientY - startY;

    const rect = widget.getBoundingClientRect();
    const coords = constrainCoords(initialLeft + dx, initialTop + dy, rect.width, rect.height);

    widget.style.left = `${coords.x}px`;
    widget.style.top = `${coords.y}px`;
  }

  async function dragEnd(e) {
    widget.classList.remove("is-dragging");

    document.removeEventListener("mousemove", dragMove);
    document.removeEventListener("mouseup", dragEnd);
    document.removeEventListener("touchmove", dragMove);
    document.removeEventListener("touchend", dragEnd);

    const rect = widget.getBoundingClientRect();
    const initialCoords = constrainCoords(rect.left, rect.top, rect.width, rect.height);
    const coords = resolveOverlap(widgetKey, initialCoords, widget);

    pinnedWidgets[widgetKey] = {
      pinned: true,
      x: coords.x,
      y: coords.y
    };
    await storage.set({ pinnedWidgets: JSON.stringify(pinnedWidgets) });
    
    // Refresh layout to reposition to resolve overlap
    applyWidgetOrder(widgetState.order);
  }
}

// Bind pinning and drag listeners to all widgets
function initializeDraggables() {
  Object.entries(widgetTargets).forEach(([key, widget]) => {
    if (!widget) return;

    const pinBtn = widget.querySelector(".widget-pin-btn");
    if (pinBtn) {
      // Clear existing listeners to prevent duplicate triggers
      const newPinBtn = pinBtn.cloneNode(true);
      pinBtn.parentNode.replaceChild(newPinBtn, pinBtn);
      newPinBtn.addEventListener("click", () => toggleWidgetPin(key));
    }

    const dragHandle = widget.querySelector(".widget-drag-handle");
    if (dragHandle) {
      // Clear existing listeners to prevent duplicate triggers
      const newDragHandle = dragHandle.cloneNode(true);
      dragHandle.parentNode.replaceChild(newDragHandle, dragHandle);
      makeWidgetDraggable(widget, newDragHandle, key);
    }
  });
}

// Bind drag listeners initially
setTimeout(initializeDraggables, 50);


// ==========================================
// 11. INITIALIZATION & BOOTSTRAPPING
// ==========================================
async function initializeSettings() {
  const data = await storage.get([
    "themeSelected", "timeFormat", "weatherCity", "lastWeatherData", "focusMinutes", "focusMode",
    "focusRemainingSeconds", "settingsTab", "showDate", "showQuote", "showWeather",
    "showFocus", "showShortcuts", "sidebarCollapsed", "orbitStyle", "showSecondHand",
    "showStars", "widgetOrder", "planetSize", "orbitThickness", "sunSize",
    "notesContent", "todoItemsList", "pinnedWidgets", "widgetsEnabled"
  ]);

  const widgetsEnabled = toBoolean(data.widgetsEnabled, false);
  if (toggleWidgetsGlobal) {
    toggleWidgetsGlobal.checked = widgetsEnabled;
  }
  updateWidgetsEnabledState(widgetsEnabled, true);

  formateCheckbox.checked = toBoolean(data.timeFormat, false);

  if (data.weatherCity) {
    weatherState.city = data.weatherCity;
    weatherCityInput.value = data.weatherCity;
  }

  // Load and apply cached weather data on startup if present
  let cachedWeather = null;
  if (data.lastWeatherData) {
    try {
      cachedWeather = typeof data.lastWeatherData === "string" ? JSON.parse(data.lastWeatherData) : data.lastWeatherData;
    } catch (e) {
      console.warn("Failed to parse cached weather:", e);
    }
  }

  const weatherCard = document.getElementById("weatherWidgetCard");
  if (cachedWeather) {
    weatherState.daily = cachedWeather.daily || null;
    weatherState.hasCachedData = true;
    
    // Render cached weather instantly to prevent loading delay/layout shift
    weatherLocation.textContent = cachedWeather.locationLabel || "";
    weatherSummary.textContent = cachedWeather.summary || "";
    weatherTemp.textContent = cachedWeather.temp || "--°";
    if (cachedWeather.weatherCode !== undefined) {
      updateWeatherGraphic(cachedWeather.weatherCode);
    }
    
    // Remove loading class so user doesn't see a skeleton/loading state
    if (weatherCard) {
      weatherCard.classList.remove("is-loading");
    }
  } else {
    weatherState.hasCachedData = false;
    // Ensure loading class is present if no cache exists, unless no city is set
    if (weatherCard) {
      if (weatherState.city) {
        weatherCard.classList.add("is-loading");
      } else {
        weatherCard.classList.remove("is-loading");
        weatherCard.classList.add("weather-empty");
      }
    }
  }

  if (data.focusMinutes) {
    focusState.presets.focus = Number(data.focusMinutes) * 60;
    focusState.remainingSeconds = Number(data.focusMinutes) * 60;
  }

  if (data.focusMode === "shortBreak" || data.focusMode === "longBreak") {
    focusState.mode = data.focusMode;
    focusState.remainingSeconds = focusState.presets[data.focusMode];
  }

  if (data.focusRemainingSeconds) {
    focusState.remainingSeconds = Number(data.focusRemainingSeconds);
  }

  if (data.themeSelected) {
    applyTheme(data.themeSelected);
    highlightActiveTheme(data.themeSelected);
  } else {
    applyTheme("neo");
    highlightActiveTheme("neo");
  }

  // Sidebar Collapse state boot
  const isCollapsed = toBoolean(data.sidebarCollapsed, true);
  toggleSidebarCollapse(isCollapsed);

  // Watch Customization boot
  const orbitsStyle = data.orbitStyle || "dashed";
  applyOrbitStyle(orbitsStyle);

  const planetSizeVal = data.planetSize || "16";
  const orbitThicknessVal = data.orbitThickness || "1.5";
  const sunSizeVal = data.sunSize || "110";

  if (sliderPlanetSize) sliderPlanetSize.value = planetSizeVal;
  if (sliderOrbitThickness) sliderOrbitThickness.value = orbitThicknessVal;
  if (sliderSunSize) sliderSunSize.value = sunSizeVal;

  document.documentElement.style.setProperty("--planet-size", `${planetSizeVal}px`);
  document.documentElement.style.setProperty("--orbit-thickness", `${orbitThicknessVal}px`);
  document.documentElement.style.setProperty("--sun-size", `${sunSizeVal}px`);

  const isSecondHandVisible = toBoolean(data.showSecondHand, true);
  toggleSecondHand.checked = isSecondHandVisible;
  document.body.classList.toggle("second-hand-hidden", !isSecondHandVisible);

  const isStarsVisible = toBoolean(data.showStars, true);
  toggleStars.checked = isStarsVisible;
  document.body.classList.toggle("stars-hidden", !isStarsVisible);

  // Widget Order boot
  let savedOrder;
  try {
    savedOrder = data.widgetOrder ? JSON.parse(data.widgetOrder) : null;
  } catch (e) {
    savedOrder = null;
  }
  
  if (Array.isArray(savedOrder)) {
    widgetState.order = savedOrder;
  } else {
    widgetState.order = [...defaultWidgetOrder];
  }

  // Load Pinned Widgets state (needed for applyWidgetOrder sorting on boot)
  try {
    pinnedWidgets = data.pinnedWidgets ? JSON.parse(data.pinnedWidgets) : {};
    
    // Constrain loaded coordinates to screen on reload without rearranging them
    Object.keys(pinnedWidgets).forEach((key) => {
      if (pinnedWidgets[key]?.pinned) {
        const widget = widgetTargets[key];
        const dims = getWidgetDimensions(key, widget);
        const initialCoords = constrainCoords(pinnedWidgets[key].x, pinnedWidgets[key].y, dims.w, dims.h);
        pinnedWidgets[key].x = initialCoords.x;
        pinnedWidgets[key].y = initialCoords.y;
      }
    });
  } catch (e) {
    pinnedWidgets = {};
  }

  applyWidgetOrder(widgetState.order);
  renderWidgetOrderList(widgetState.order);

  // Widget Visibility toggle boot
  const widgetVisibility = {
    date: toBoolean(data.showDate, true),
    quote: toBoolean(data.showQuote, true),
    weather: toBoolean(data.showWeather, true),
    focus: toBoolean(data.showFocus, true),
    shortcuts: toBoolean(data.showShortcuts, true),
    notes: toBoolean(data.showNotes, true),
    todo: toBoolean(data.showTodo, true),
  };

  widgetToggleInputs.forEach((toggle) => {
    const widgetKey = toggle.getAttribute("data-widget-toggle");
    toggle.checked = widgetVisibility[widgetKey] ?? true;
  });

  applyWidgetVisibility(widgetVisibility);

  // Load Notes data (with migration support)
  try {
    const savedNotes = data.notesData ? JSON.parse(data.notesData) : null;
    if (savedNotes && savedNotes.notes && savedNotes.notes.length > 0) {
      notesData = savedNotes;
    } else {
      // Migrate old note or setup default note
      notesData = {
        activeNoteId: "note-default",
        notes: [{
          id: "note-default",
          title: "Note 1",
          content: data.notesContent || ""
        }]
      };
    }
  } catch (e) {
    notesData = {
      activeNoteId: "note-default",
      notes: [{
        id: "note-default",
        title: "Note 1",
        content: ""
      }]
    };
  }
  
  // Select active note and render tabs
  if (notesEditor && noteTitleInput) {
    const activeNote = notesData.notes.find(n => n.id === notesData.activeNoteId) || notesData.notes[0];
    if (activeNote) {
      notesData.activeNoteId = activeNote.id;
      notesEditor.innerHTML = activeNote.content || "";
      noteTitleInput.value = activeNote.title || "";
    }
    renderNotesTabs();
  }

  // Load Todo items
  try {
    todoItems = data.todoItemsList ? JSON.parse(data.todoItemsList) : [];
  } catch (e) {
    todoItems = [];
  }
  renderTodoLists();

  // Set initial SVG paths for pinned buttons on boot
  Object.keys(pinnedWidgets).forEach((widgetKey) => {
    if (pinnedWidgets[widgetKey]?.pinned) {
      const widget = widgetTargets[widgetKey];
      const pinBtn = widget ? widget.querySelector(".widget-pin-btn") : null;
      const svgPath = pinBtn ? pinBtn.querySelector("path") : null;
      if (svgPath) {
        svgPath.setAttribute("d", "M9.828.722a.5.5 0 0 1 .354.146l4.95 4.95a.5.5 0 0 1 0 .707c-.48.48-1.072.588-1.503.588-.177 0-.335-.018-.46-.039l-3.134 3.134a6 6 0 0 1 .16 1.013c.046.702-.032 1.687-.72 2.375a.5.5 0 0 1-.707 0l-2.829-2.828-3.182 3.182c-.195.195-1.219.902-1.414.707s.512-1.22.707-1.414l3.182-3.182-2.828-2.829a.5.5 0 0 1 0-.707c.688-.688 1.673-.767 2.375-.72a6 6 0 0 1 1.013.16l3.134-3.133a3 3 0 0 1-.04-.461c0-.43.108-1.022.589-1.503a.5.5 0 0 1 .353-.146");
      }
    }
  });

  // Re-run drag/pin listener attachment to make sure relocated widgets are bound
  initializeDraggables();

  // Active Pane Tab boot
  setSettingsTab(data.settingsTab === "widgets" ? "widgets" : data.settingsTab === "clock" ? "clock" : "appearance");
  updateClockDisplay();
  updateFocusDisplay();

  // Remove no-transition class to enable transitions for subsequent user actions
  setTimeout(() => {
    document.body.classList.remove("no-transition");
  }, 50);
}

formateContainer.addEventListener("change", async () => {
  await storage.set({ timeFormat: String(formateCheckbox.checked) });
  updateClockDisplay();
});

window.addEventListener("load", () => {
  loadRandomQuote();
  initializeSettings().then(() => {
    if (weatherState.city) {
      fetchWeather(weatherState.city);
    } else {
      fetchWeather("");
    }
  });

  stars.forEach((element) => {
    const x = Math.floor(Math.random() * 100);
    const y = Math.floor(Math.random() * 100);
    const size = (Math.random() * 3 + 1.5).toFixed(1);
    const delay = (Math.random() * 5).toFixed(1);
    const duration = (Math.random() * 6 + 4).toFixed(1);
    element.style.left = `${x}vw`;
    element.style.bottom = `${y}vh`;
    element.style.height = `${size}px`;
    element.style.width = `${size}px`;
    element.style.animationDelay = `${delay}s`;
    element.style.animationDuration = `${duration}s`;
  });

  function tick() {
    updateClockDisplay();
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
});

document.getElementById("settingIcon").addEventListener("click", function () {
  const event = this.getAttribute("data-event");
  if (event === "closed") {
    setSettingsOpen(true);
  } else if (event === "opened") {
    setSettingsOpen(false);
  }
});

document.addEventListener("click", function (event) {
  if (!event.target.isConnected) {
    return;
  }
  if (event.target.closest("#items") || event.target.closest("#settingIcon") || event.target.closest("#settingBar")) {
    return;
  }
  setSettingsOpen(false);
});

function highlightActiveTheme(theme) {
  const elements = document.getElementsByClassName("settingItem");
  for (let i = 0; i < elements.length; i++) {
    const item = elements[i];
    if (item.getAttribute("data-theme") === theme) {
      item.classList.add("is-active");
    } else {
      item.classList.remove("is-active");
    }
  }
}

const elements = document.getElementsByClassName("settingItem");
const setTheme = async function () {
  const attribute = this.getAttribute("data-theme");
  applyTheme(attribute);
  highlightActiveTheme(attribute);
  await storage.set({ themeSelected: attribute });
};

for (let i = 0; i < elements.length; i++) {
  elements[i].addEventListener("click", setTheme, false);
}

settingsTabs.forEach((tab) => {
  const tabName = tab.getAttribute("data-settings-tab");
  tab.addEventListener("click", () => setSettingsTab(tabName));
});

if (sliderPlanetSize) {
  sliderPlanetSize.addEventListener("input", async (e) => {
    const val = e.target.value;
    document.documentElement.style.setProperty("--planet-size", `${val}px`);
    await storage.set({ planetSize: val });
  });
}

if (sliderOrbitThickness) {
  sliderOrbitThickness.addEventListener("input", async (e) => {
    const val = e.target.value;
    document.documentElement.style.setProperty("--orbit-thickness", `${val}px`);
    await storage.set({ orbitThickness: val });
  });
}

if (sliderSunSize) {
  sliderSunSize.addEventListener("input", async (e) => {
    const val = e.target.value;
    document.documentElement.style.setProperty("--sun-size", `${val}px`);
    await storage.set({ sunSize: val });
  });
}

const btnResetDefaults = document.getElementById("btnResetDefaults");
if (btnResetDefaults) {
  btnResetDefaults.addEventListener("click", async () => {
    if (confirm("Are you sure you want to reset all settings to defaults?")) {
      await storage.clear();
      window.location.reload();
    }
  });
}

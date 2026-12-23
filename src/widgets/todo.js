import { storage } from "../services/storage.js";
import { showToast } from "../ui/toast.js";
import { createEl, sanitizeHtml, setTrustedSvg } from "../utils/dom.js";
import { debounce, generateId } from "../utils/format.js";
import { TRASH_SVG } from "../utils/icons.js";
import { applyRichFormat, handlePlainPaste } from "../utils/richText.js";

const PRIORITY_ORDER = ["low", "medium", "high"];
const PRIORITY_LABELS = { low: "Low priority", medium: "Medium priority", high: "High priority" };
const CLOCK_HIDE_AFTER_COMPLETED_MS = 12 * 60 * 60 * 1000;

function shouldShowOnClock(item, now = Date.now()) {
  if (item.hiddenFromClock) return false;
  if (!item.completed) return true;
  if (!Number.isFinite(item.completedAt)) return true;
  return now - item.completedAt < CLOCK_HIDE_AFTER_COMPLETED_MS;
}

export function createTodoWidget({ onOpenWorkspace } = {}) {
  const input = document.getElementById("todoInput");
  const addBtn = document.getElementById("todoAddBtn");
  const toolbar = document.querySelector(".todo-input-toolbar");
  const prioritySelect = document.getElementById("todoPrioritySelect");
  const filterTabs = document.querySelectorAll(".todo-filter-btn");
  const clearCompletedBtn = document.getElementById("todoClearCompletedBtn");
  const listEl = document.getElementById("todoListContainer");
  const wsTaskCountEl = document.getElementById("wsTaskCount");
  const wsTaskProgressEl = document.getElementById("wsTaskProgress");
  const clockTodoEl = document.getElementById("clockTodoList");

  let items = [];
  let activeFilter = "all"; // "all" | "active" | "done"

  async function save() {
    await storage.set({ todoItemsList: JSON.stringify(items) });
  }

  function getFilteredItems() {
    if (activeFilter === "active") return items.filter((t) => !t.completed);
    if (activeFilter === "done") return items.filter((t) => t.completed);
    return items;
  }

  function renderRightPanel() {
    if (!clockTodoEl) return;
    const now = Date.now();
    const visibleOnClock = items.filter((t) => shouldShowOnClock(t, now));
    if (visibleOnClock.length === 0) {
      clockTodoEl.hidden = true;
      clockTodoEl.replaceChildren();
      return;
    }

    const MAX_SHOWN = 6;
    const frag = document.createDocumentFragment();
    visibleOnClock.slice(0, MAX_SHOWN).forEach((item) => {
      const row = createEl("div", {
        className: `clock-todo-item ${item.completed ? "is-completed" : ""}`,
        dataset: { id: item.id },
      });

      const check = createEl("input", {
        className: "todo-checkbox clock-todo-check",
        attrs: { type: "checkbox", "aria-label": item.completed ? "Mark incomplete" : "Complete task" },
      });
      check.checked = Boolean(item.completed);
      check.addEventListener("change", () => toggleItem(item.id, check.checked));

      const dot = createEl("span", {
        className: `todo-priority-dot is-${item.priority}`,
        attrs: { title: PRIORITY_LABELS[item.priority] },
      });

      const textEl = createEl("span", { className: "clock-todo-text" });
      textEl.innerHTML = sanitizeHtml(item.text);

      const dismissBtn = createEl("button", {
        className: "clock-todo-dismiss",
        text: "×",
        attrs: { type: "button", title: "Remove from clock view", "aria-label": "Remove from clock view" },
      });
      dismissBtn.addEventListener("click", () => hideFromClock(item.id));

      row.append(check, dot, textEl, dismissBtn);
      frag.appendChild(row);
    });

    if (visibleOnClock.length > MAX_SHOWN) {
      const moreBtn = createEl("button", {
        className: "clock-todo-more",
        text: `+${visibleOnClock.length - MAX_SHOWN} more in Workspace`,
        attrs: { type: "button" },
      });
      moreBtn.addEventListener("click", () => onOpenWorkspace?.());
      frag.appendChild(moreBtn);
    }

    clockTodoEl.replaceChildren(frag);
    clockTodoEl.hidden = false;
  }

  function renderMainList() {
    if (!listEl) return;
    const completedCount = items.filter((t) => t.completed).length;
    const activeCount = items.length - completedCount;
    if (wsTaskCountEl) {
      wsTaskCountEl.textContent = items.length === 0 ? "Clear" : `${activeCount} active`;
    }
    if (wsTaskProgressEl) {
      wsTaskProgressEl.textContent = items.length === 0
        ? "No tasks today"
        : `${completedCount}/${items.length} done`;
    }
    if (clearCompletedBtn) {
      clearCompletedBtn.hidden = completedCount === 0;
      clearCompletedBtn.textContent = `Clear done (${completedCount})`;
    }

    filterTabs.forEach((tab) => {
      tab.classList.toggle("is-active", tab.getAttribute("data-todo-filter") === activeFilter);
    });

    const filtered = getFilteredItems();
    if (filtered.length === 0) {
      const messages = {
        all: "No tasks yet. Add one above to stay on track.",
        active: "All tasks completed!",
        done: "No completed tasks yet.",
      };
      listEl.replaceChildren(createEl("div", { className: "todo-empty-state", text: messages[activeFilter] }));
      return;
    }

    const frag = document.createDocumentFragment();
    filtered.forEach((item) => {
      const row = createEl("div", {
        className: `todo-item ${item.completed ? "is-completed" : ""}`,
        dataset: { id: item.id },
      });

      const checkbox = createEl("input", {
        className: "todo-checkbox",
        attrs: { type: "checkbox", "aria-label": "Toggle task completion" },
      });
      checkbox.checked = item.completed;
      checkbox.addEventListener("change", () => toggleItem(item.id, checkbox.checked));

      const priorityBtn = createEl("button", {
        className: `todo-priority-dot is-${item.priority}`,
        attrs: { type: "button", title: `${PRIORITY_LABELS[item.priority]} (click to cycle)` },
      });
      priorityBtn.addEventListener("click", () => cyclePriority(item.id));

      const textEl = createEl("div", {
        className: "todo-item-text",
        attrs: { contenteditable: "true" },
      });
      textEl.innerHTML = sanitizeHtml(item.text);

      const debouncedEdit = debounce(async (html) => {
        item.text = sanitizeHtml(html);
        await save();
        const rightText = document.querySelector(`.right-todo-item[data-id="${CSS.escape(item.id)}"] .right-todo-text`);
        if (rightText) rightText.innerHTML = item.text;
      }, 450);

      textEl.addEventListener("paste", (e) => {
        handlePlainPaste(e);
        debouncedEdit(textEl.innerHTML);
      });
      textEl.addEventListener("input", () => debouncedEdit(textEl.innerHTML));
      textEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          textEl.blur();
          return;
        }
        if (e.ctrlKey || e.metaKey) {
          const key = e.key.toLowerCase();
          if (key === "b" || key === "i") {
            e.preventDefault();
            applyRichFormat(textEl, key === "b" ? "bold" : "italic");
            debouncedEdit(textEl.innerHTML);
          }
        }
      });

      const delBtn = createEl("button", {
        className: "todo-delete-btn",
        attrs: { type: "button", title: "Delete task" },
      });
      setTrustedSvg(delBtn, TRASH_SVG);
      delBtn.addEventListener("click", () => deleteItem(item.id));

      row.append(createEl("div", { className: "todo-checkbox-wrapper" }, checkbox), priorityBtn, textEl, delBtn);
      frag.appendChild(row);
    });

    listEl.replaceChildren(frag);
  }

  function render() {
    renderMainList();
    renderRightPanel();
  }

  async function addItem() {
    if (!input) return;
    const textContent = input.textContent.trim();
    if (!textContent) return;
    const priority = PRIORITY_ORDER.includes(prioritySelect?.value) ? prioritySelect.value : "medium";
    items.push({
      id: generateId("todo"),
      text: sanitizeHtml(input.innerHTML.trim()),
      completed: false,
      completedAt: null,
      hiddenFromClock: false,
      priority,
    });
    input.innerHTML = "";
    await save();
    render();
  }

  async function toggleItem(id, completed) {
    const item = items.find((t) => t.id === id);
    if (!item) return;
    item.completed = completed;
    item.completedAt = completed ? Date.now() : null;
    if (!completed) item.hiddenFromClock = false;
    await save();
    render();
  }

  async function hideFromClock(id) {
    const item = items.find((t) => t.id === id);
    if (!item) return;
    item.hiddenFromClock = true;
    await save();
    renderRightPanel();
    showToast("Removed from clock (still in Workspace)");
  }

  async function cyclePriority(id) {
    const item = items.find((t) => t.id === id);
    if (!item) return;
    const nextIdx = (PRIORITY_ORDER.indexOf(item.priority) + 1) % PRIORITY_ORDER.length;
    item.priority = PRIORITY_ORDER[nextIdx];
    await save();
    render();
  }

  async function deleteItem(id) {
    items = items.filter((t) => t.id !== id);
    await save();
    render();
  }

  async function clearCompleted() {
    const before = items.length;
    items = items.filter((t) => !t.completed);
    const removed = before - items.length;
    if (removed > 0) {
      await save();
      render();
      showToast(`Cleared ${removed} completed task${removed === 1 ? "" : "s"}`);
    }
  }

  function applyState(savedItems) {
    items = Array.isArray(savedItems)
      ? savedItems.map((t) => ({
          id: typeof t?.id === "string" ? t.id : generateId("todo"),
          text: sanitizeHtml(typeof t?.text === "string" ? t.text : ""),
          completed: Boolean(t?.completed),
          completedAt: Number.isFinite(t?.completedAt) ? t.completedAt : null,
          hiddenFromClock: Boolean(t?.hiddenFromClock),
          priority: PRIORITY_ORDER.includes(t?.priority) ? t.priority : "medium",
        }))
      : [];
    render();
  }

  // Re-evaluate 12-hour auto-hide window periodically on long-lived tabs
  setInterval(() => {
    if (!document.hidden) renderRightPanel();
  }, 60 * 1000);

  toolbar?.addEventListener("click", (e) => {
    const btn = e.target.closest(".todo-toolbar-btn");
    if (!btn || !input) return;
    e.preventDefault();
    applyRichFormat(input, btn.getAttribute("data-command"));
    input.focus();
  });

  input?.addEventListener("paste", handlePlainPaste);
  input?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      addItem();
      return;
    }
    if (e.ctrlKey || e.metaKey) {
      const key = e.key.toLowerCase();
      if (key === "b" || key === "i") {
        e.preventDefault();
        applyRichFormat(input, key === "b" ? "bold" : "italic");
      }
    }
  });

  addBtn?.addEventListener("click", addItem);
  clearCompletedBtn?.addEventListener("click", clearCompleted);
  filterTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      activeFilter = tab.getAttribute("data-todo-filter") || "all";
      renderMainList();
    });
  });

  return { applyState };
}

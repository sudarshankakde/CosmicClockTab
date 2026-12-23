import { storage } from "../services/storage.js";
import { showToast } from "../ui/toast.js";
import { createEl, downloadFile, htmlToMarkdown, htmlToPlainText, sanitizeHtml } from "../utils/dom.js";
import { countWordsAndChars, debounce, generateId, sanitizeFilename } from "../utils/format.js";
import { applyRichFormat, handlePlainPaste } from "../utils/richText.js";

export function createNotesWidget() {
  const editor = document.getElementById("notesEditor");
  const toolbar = document.querySelector(".notes-toolbar");
  const tabsContainer = document.getElementById("notesTabsContainer");
  const addTabBtn = document.getElementById("addNoteTabBtn");
  const titleInput = document.getElementById("noteTitleInput");
  const searchRow = document.getElementById("noteSearchRow");
  const searchToggleBtn = document.getElementById("noteSearchToggleBtn");
  const searchInput = document.getElementById("noteSearchInput");
  const statsEl = document.getElementById("noteStats");
  const exportMdBtn = document.getElementById("noteExportMdBtn");
  const exportTxtBtn = document.getElementById("noteExportTxtBtn");
  const inlineConfirmBar = document.getElementById("noteDeleteConfirm");

  let notesData = { activeNoteId: "note-default", notes: [{ id: "note-default", title: "Note 1", content: "" }] };
  let searchQuery = "";
  let pendingDeleteId = null;

  function getActiveNote() {
    return notesData.notes.find((n) => n.id === notesData.activeNoteId) || notesData.notes[0] || null;
  }

  async function save() {
    await storage.set({ notesData: JSON.stringify(notesData) });
  }

  function updateStats() {
    if (!statsEl || !editor) return;
    const { words, chars } = countWordsAndChars(editor.innerText || editor.textContent || "");
    statsEl.textContent = `${words} word${words === 1 ? "" : "s"} · ${chars} char${chars === 1 ? "" : "s"}`;
  }

  function renderDeleteConfirm() {
    if (!inlineConfirmBar) return;
    const target = pendingDeleteId ? notesData.notes.find((n) => n.id === pendingDeleteId) : null;
    if (!target) {
      inlineConfirmBar.hidden = true;
      inlineConfirmBar.replaceChildren();
      return;
    }

    const yesBtn = createEl("button", { className: "note-confirm-btn is-danger", text: "Delete", attrs: { type: "button" } });
    const noBtn = createEl("button", { className: "note-confirm-btn", text: "Cancel", attrs: { type: "button" } });
    yesBtn.addEventListener("click", () => finalizeDelete(target.id));
    noBtn.addEventListener("click", () => {
      pendingDeleteId = null;
      renderDeleteConfirm();
    });

    const label = target.title?.trim() || "Untitled Note";
    inlineConfirmBar.replaceChildren(
      createEl("span", { text: `Delete "${label.slice(0, 22)}"?` }),
      createEl("div", { className: "note-confirm-actions" }, noBtn, yesBtn)
    );
    inlineConfirmBar.hidden = false;
  }

  function getVisibleNotes() {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return notesData.notes;
    return notesData.notes.filter((n) => {
      const title = (n.title || "").toLowerCase();
      const body = htmlToPlainText(n.content || "").toLowerCase();
      return title.includes(q) || body.includes(q);
    });
  }

  function renderTabs() {
    if (!tabsContainer) return;
    const visible = getVisibleNotes();
    if (visible.length === 0) {
      tabsContainer.replaceChildren(createEl("span", { className: "note-search-empty", text: "No matching notes" }));
      return;
    }

    const frag = document.createDocumentFragment();
    visible.forEach((note) => {
      const displayName = note.title?.trim() || "Untitled Note";
      const chipLabel = displayName.length > 15 ? `${displayName.slice(0, 12)}...` : displayName;
      const tab = createEl(
        "div",
        {
          className: `note-tab ${note.id === notesData.activeNoteId ? "is-active" : ""}`,
          dataset: { id: note.id },
        },
        createEl("span", { text: chipLabel })
      );

      if (notesData.notes.length > 1) {
        const closeBtn = createEl("button", {
          className: "note-tab-close-btn",
          text: "×",
          attrs: { type: "button", title: "Delete note" },
        });
        closeBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          requestDelete(note.id);
        });
        tab.appendChild(closeBtn);
      }

      tab.addEventListener("click", () => selectNote(note.id));
      frag.appendChild(tab);
    });

    tabsContainer.replaceChildren(frag);
    const active = tabsContainer.querySelector(".note-tab.is-active");
    if (active) {
      const left = active.offsetLeft;
      const right = left + active.offsetWidth;
      if (left < tabsContainer.scrollLeft) {
        tabsContainer.scrollLeft = left;
      } else if (right > tabsContainer.scrollLeft + tabsContainer.clientWidth) {
        tabsContainer.scrollLeft = right - tabsContainer.clientWidth;
      }
    }
  }

  function loadActiveIntoEditor() {
    const active = getActiveNote();
    if (!active) return;
    notesData.activeNoteId = active.id;
    if (editor) editor.innerHTML = sanitizeHtml(active.content || "");
    if (titleInput) titleInput.value = active.title || "";
    updateStats();
  }

  function selectNote(noteId) {
    notesData.activeNoteId = noteId;
    pendingDeleteId = null;
    renderDeleteConfirm();
    loadActiveIntoEditor();
    renderTabs();
    save();
  }

  async function createNote() {
    const id = generateId("note");
    notesData.notes.push({ id, title: `Note ${notesData.notes.length + 1}`, content: "" });
    notesData.activeNoteId = id;
    if (searchInput && searchQuery) {
      searchQuery = "";
      searchInput.value = "";
    }
    loadActiveIntoEditor();
    renderTabs();
    await save();
    titleInput?.focus();
  }

  function requestDelete(noteId) {
    if (notesData.notes.length <= 1) return;
    const note = notesData.notes.find((n) => n.id === noteId);
    if (!note) return;
    const hasContent = htmlToPlainText(note.content || "").length > 0;
    if (!hasContent) {
      finalizeDelete(noteId);
      return;
    }
    pendingDeleteId = noteId;
    renderDeleteConfirm();
  }

  async function finalizeDelete(noteId) {
    const idx = notesData.notes.findIndex((n) => n.id === noteId);
    if (idx === -1) return;
    notesData.notes.splice(idx, 1);
    pendingDeleteId = null;
    if (notesData.activeNoteId === noteId) {
      const nextIdx = Math.min(idx, notesData.notes.length - 1);
      notesData.activeNoteId = notesData.notes[nextIdx]?.id || null;
    }
    renderDeleteConfirm();
    loadActiveIntoEditor();
    renderTabs();
    await save();
    showToast("Note deleted");
  }

  function exportActiveNote(format) {
    const note = getActiveNote();
    if (!note) return;
    const title = note.title?.trim() || "Untitled Note";
    const filename = `${sanitizeFilename(title)}.${format}`;
    if (format === "md") {
      const body = htmlToMarkdown(note.content || "");
      downloadFile(filename, `# ${title}\n\n${body}\n`, "text/markdown;charset=utf-8");
    } else {
      const body = htmlToPlainText(note.content || "");
      downloadFile(filename, `${title}\n\n${body}\n`, "text/plain;charset=utf-8");
    }
    showToast(`Downloaded ${filename}`);
  }

  function applyState(savedNotesData, legacyContent) {
    if (savedNotesData && Array.isArray(savedNotesData.notes) && savedNotesData.notes.length > 0) {
      notesData = {
        activeNoteId: savedNotesData.activeNoteId || savedNotesData.notes[0].id,
        notes: savedNotesData.notes.map((n) => ({
          id: typeof n.id === "string" ? n.id : generateId("note"),
          title: typeof n.title === "string" ? n.title : "Untitled Note",
          content: sanitizeHtml(typeof n.content === "string" ? n.content : ""),
        })),
      };
    } else {
      notesData = {
        activeNoteId: "note-default",
        notes: [{ id: "note-default", title: "Note 1", content: sanitizeHtml(legacyContent || "") }],
      };
    }
    loadActiveIntoEditor();
    renderTabs();
  }

  const autoSave = debounce(async () => {
    const active = getActiveNote();
    if (!active || !editor) return;
    active.content = sanitizeHtml(editor.innerHTML);
    await save();
  }, 400);

  toolbar?.addEventListener("click", (e) => {
    const btn = e.target.closest(".toolbar-btn");
    if (!btn || !editor) return;
    e.preventDefault();
    applyRichFormat(editor, btn.getAttribute("data-command"));
    editor.focus();
    updateStats();
    autoSave();
  });

  editor?.addEventListener("paste", (e) => {
    handlePlainPaste(e);
    updateStats();
    autoSave();
  });

  editor?.addEventListener("input", () => {
    updateStats();
    autoSave();
  });

  editor?.addEventListener("keydown", (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    const key = e.key.toLowerCase();
    const cmd = key === "b" ? "bold" : key === "i" ? "italic" : key === "u" ? "underline" : null;
    if (!cmd) return;
    e.preventDefault();
    applyRichFormat(editor, cmd);
    autoSave();
  });

  titleInput?.addEventListener("input", () => {
    const active = getActiveNote();
    if (!active) return;
    active.title = titleInput.value;
    renderTabs();
    save();
  });

  searchToggleBtn?.addEventListener("click", () => {
    if (!searchRow) return;
    const willShow = searchRow.hidden;
    searchRow.hidden = !willShow;
    searchToggleBtn.classList.toggle("is-active", willShow);
    if (willShow) {
      searchInput?.focus();
    } else if (searchInput) {
      searchInput.value = "";
      searchQuery = "";
      renderTabs();
    }
  });

  searchInput?.addEventListener("input", () => {
    searchQuery = searchInput.value;
    renderTabs();
  });

  addTabBtn?.addEventListener("click", createNote);
  exportMdBtn?.addEventListener("click", () => exportActiveNote("md"));
  exportTxtBtn?.addEventListener("click", () => exportActiveNote("txt"));

  return { applyState };
}

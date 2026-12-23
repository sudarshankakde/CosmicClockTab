import { showToast } from "../../ui/toast.js";
import { createEl } from "../../utils/dom.js";
import { buildCardsFromTable, guessImportColumnMap, parseDelimitedTable, stripAnkiMarkup } from "./ankiParser.js";

const MAP_FIELDS = [
  { key: "char", label: "Front / Word *" },
  { key: "meaning", label: "Meaning *" },
  { key: "reading", label: "Reading" },
  { key: "romaji", label: "Romaji" },
  { key: "level", label: "Deck / Level" },
  { key: "type", label: "Type" },
  { key: "topic", label: "Topic" },
  { key: "example", label: "Example" },
  { key: "story", label: "Story / Mnemonic" },
];

export function createImportModal({ store, onImported }) {
  const modal = document.getElementById("jpImportModal");
  const closeBtn = document.getElementById("closeJpImportBtn");
  const summaryEl = document.getElementById("jpImportSummary");
  const targetDeckInput = document.getElementById("jpImportDeckInput");
  const skipHeaderCheck = document.getElementById("jpImportSkipHeader");
  const skipDupesCheck = document.getElementById("jpImportSkipDupes");
  const mapGridEl = document.getElementById("jpImportMapGrid");
  const previewEl = document.getElementById("jpImportPreview");
  const confirmBtn = document.getElementById("jpImportConfirmBtn");

  let activeTable = null;
  let columnMap = {};

  function renderPreview() {
    if (!previewEl || !activeTable) return;
    const start = skipHeaderCheck?.checked ? 1 : 0;
    const sampleRows = activeTable.rows.slice(start, start + 3);
    if (sampleRows.length === 0) {
      previewEl.replaceChildren(createEl("div", { className: "jp-mgr-empty", text: "No data rows found." }));
      return;
    }

    const frag = document.createDocumentFragment();
    sampleRows.forEach((cols) => {
      const charVal = columnMap.char >= 0 ? stripAnkiMarkup(cols[columnMap.char]) : "";
      const meanVal = columnMap.meaning >= 0 ? stripAnkiMarkup(cols[columnMap.meaning]) : "";
      const readVal = columnMap.reading >= 0 ? stripAnkiMarkup(cols[columnMap.reading]) : "";
      frag.appendChild(
        createEl(
          "div",
          { className: "jp-import-preview-row" },
          createEl("span", { className: "jp-import-preview-char", text: charVal || "—" }),
          createEl("span", { className: "jp-import-preview-read", text: readVal }),
          createEl("span", { className: "jp-import-preview-mean", text: meanVal || "—" })
        )
      );
    });
    previewEl.replaceChildren(frag);
  }

  function renderMappingSelectors() {
    if (!mapGridEl || !activeTable) return;
    const sampleRow = activeTable.rows[0] || [];
    const frag = document.createDocumentFragment();

    MAP_FIELDS.forEach(({ key, label }) => {
      const select = createEl("select", { className: "jp-mgr-filter", attrs: { "aria-label": label } });
      select.appendChild(createEl("option", { text: "— Skip —", attrs: { value: "-1" } }));
      for (let i = 0; i < activeTable.columnCount; i += 1) {
        const preview = stripAnkiMarkup(sampleRow[i] || "").slice(0, 22);
        select.appendChild(
          createEl("option", {
            text: `Col ${i + 1}${preview ? `: ${preview}` : ""}`,
            attrs: { value: String(i) },
          })
        );
      }
      select.value = String(columnMap[key] ?? -1);
      select.addEventListener("change", () => {
        columnMap[key] = Number(select.value);
        renderPreview();
      });

      frag.appendChild(
        createEl("label", { className: "jp-import-map-item" }, createEl("span", { text: label }), select)
      );
    });
    mapGridEl.replaceChildren(frag);
  }

  function openTable(rawText, filename) {
    const table = parseDelimitedTable(rawText, filename);
    if (table.rows.length === 0) {
      showToast("No importable rows found in file", "error");
      return false;
    }

    activeTable = table;
    columnMap = guessImportColumnMap(table);
    const sepLabel = table.delimiter === "\t" ? "Tab (Anki TSV)" : `Delimiter "${table.delimiter}"`;
    if (summaryEl) summaryEl.textContent = `${filename} · ${table.rows.length} rows · ${table.columnCount} cols · ${sepLabel}`;
    if (targetDeckInput) {
      const base = filename.replace(/\.[^.]+$/, "").slice(0, 24) || "Imported";
      targetDeckInput.value = base;
    }
    if (skipHeaderCheck) skipHeaderCheck.checked = table.hasHeader;
    if (skipDupesCheck) skipDupesCheck.checked = true;

    renderMappingSelectors();
    renderPreview();
    modal?.classList.add("is-open");
    return true;
  }

  function close() {
    modal?.classList.remove("is-open");
    activeTable = null;
  }

  async function confirmImport() {
    if (!activeTable) return;
    if (columnMap.char < 0 || columnMap.meaning < 0) {
      showToast("Map both Front/Word and Meaning columns", "error");
      return;
    }
    const existing = skipDupesCheck?.checked ? store.getExistingFingerprints() : null;
    const { cards, skippedDupes } = buildCardsFromTable({
      rows: activeTable.rows,
      columnMap,
      skipHeader: Boolean(skipHeaderCheck?.checked),
      defaultDeck: (targetDeckInput?.value || "Imported").trim().slice(0, 28) || "Imported",
      existingFingerprints: existing,
    });

    if (cards.length === 0) {
      showToast(skippedDupes > 0 ? "All rows were duplicates — nothing added" : "No valid cards found", "error");
      return;
    }

    await store.appendCards(cards);
    close();
    showToast(`Imported ${cards.length} cards${skippedDupes > 0 ? ` (${skippedDupes} dupes skipped)` : ""}`);
    onImported?.();
  }

  closeBtn?.addEventListener("click", close);
  modal?.addEventListener("click", (e) => {
    if (e.target === modal) close();
  });
  skipHeaderCheck?.addEventListener("change", renderPreview);
  confirmBtn?.addEventListener("click", confirmImport);

  return { openTable, close, isOpen: () => Boolean(modal?.classList.contains("is-open")) };
}

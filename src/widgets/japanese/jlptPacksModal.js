import { BUILTIN_JP_LEVELS } from "../../data/japanese/index.js";
import { OPEN_JLPT_COUNTS } from "../../services/openJlptApi.js";
import { openConfirmModal } from "../../ui/modal.js";
import { showToast } from "../../ui/toast.js";
import { createEl } from "../../utils/dom.js";

export function createJlptPacksModal({ store, onMutated }) {
  const modal = document.getElementById("jpPacksModal");
  const closeBtn = document.getElementById("closeJpPacksBtn");
  const listEl = document.getElementById("jpPacksList");
  const statusEl = document.getElementById("jpPacksStatus");
  const installAllBtn = document.getElementById("jpPacksInstallAllBtn");

  let isBusy = false;

  function setStatus(text, tone = "muted") {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.dataset.tone = tone;
  }

  async function installOne(level) {
    if (isBusy) return;
    isBusy = true;
    render();
    setStatus(`Downloading JLPT ${level} from OpenJLPT…`, "muted");
    try {
      const res = await store.installLevelPack(level);
      setStatus(`Installed ${level}: ${res.vocabCount} vocab + ${res.kanjiCount} kanji cached offline.`, "ok");
      showToast(`Installed JLPT ${level} (${res.vocabCount + res.kanjiCount} cards)`);
      onMutated?.();
    } catch (err) {
      setStatus(err.message || `Failed to download ${level}`, "error");
      showToast(err.message || `Download failed for ${level}`, "error");
    } finally {
      isBusy = false;
      render();
    }
  }

  async function removeOne(level) {
    const ok = await openConfirmModal({
      title: `Remove JLPT ${level} pack?`,
      message: "Removes the downloaded OpenJLPT pack from offline cache. Starter cards, custom cards, and SRS history stay safe.",
      confirmLabel: "Remove Pack",
      danger: true,
    });
    if (!ok) return;
    await store.removeLevelPack(level);
    setStatus(`Removed JLPT ${level} pack.`, "muted");
    showToast(`Removed JLPT ${level} pack`);
    onMutated?.();
    render();
  }

  async function installAll() {
    if (isBusy) return;
    const installed = store.getInstalledPacks();
    const missing = BUILTIN_JP_LEVELS.filter((lvl) => !installed[lvl]);
    if (missing.length === 0) {
      showToast("All JLPT levels are already installed");
      return;
    }

    isBusy = true;
    render();
    let done = 0;
    try {
      for (const lvl of missing) {
        setStatus(`Downloading ${lvl} (${done + 1}/${missing.length})…`, "muted");
        await store.installLevelPack(lvl);
        done += 1;
        onMutated?.();
      }
      setStatus(`All ${missing.length} packs installed offline (7,811 vocab + 2,383 kanji total).`, "ok");
      showToast("Downloaded full JLPT N5–N1 packs");
    } catch (err) {
      setStatus(err.message || `Stopped after ${done} pack(s).`, "error");
      showToast(err.message || "Download interrupted", "error");
    } finally {
      isBusy = false;
      render();
    }
  }

  function render() {
    if (!listEl) return;
    const installed = store.getInstalledPacks();
    const frag = document.createDocumentFragment();

    BUILTIN_JP_LEVELS.forEach((lvl) => {
      const info = installed[lvl];
      const expected = OPEN_JLPT_COUNTS[lvl];
      const subText = info
        ? `Installed · ${info.vocabCount} vocab · ${info.kanjiCount} kanji`
        : `${expected.vocab} vocab · ${expected.kanji} kanji`;

      const rowActions = createEl("div", { className: "jp-pack-actions" });
      if (info) {
        const updateBtn = createEl("button", { className: "ws-tool-btn", text: "Refresh", attrs: { type: "button" } });
        updateBtn.disabled = isBusy;
        updateBtn.addEventListener("click", () => installOne(lvl));
        const rmBtn = createEl("button", { className: "ws-tool-btn jp-pack-rm-btn", text: "Remove", attrs: { type: "button" } });
        rmBtn.disabled = isBusy;
        rmBtn.addEventListener("click", () => removeOne(lvl));
        rowActions.append(updateBtn, rmBtn);
      } else {
        const dlBtn = createEl("button", { className: "ws-tool-btn is-active", text: "Download", attrs: { type: "button" } });
        dlBtn.disabled = isBusy;
        dlBtn.addEventListener("click", () => installOne(lvl));
        rowActions.appendChild(dlBtn);
      }

      frag.appendChild(
        createEl(
          "div",
          { className: `jp-pack-row ${info ? "is-installed" : ""}` },
          createEl(
            "div",
            { className: "jp-pack-meta" },
            createEl("span", { className: "jp-badge is-level", text: lvl }),
            createEl("span", { className: "jp-pack-sub", text: subText })
          ),
          rowActions
        )
      );
    });
    listEl.replaceChildren(frag);
    if (installAllBtn) {
      const allDone = BUILTIN_JP_LEVELS.every((lvl) => Boolean(installed[lvl]));
      installAllBtn.disabled = isBusy || allDone;
      installAllBtn.textContent = allDone ? "All Levels Installed" : "Download All (N5–N1)";
    }
  }

  function open() {
    render();
    modal?.classList.add("is-open");
  }

  function close() {
    modal?.classList.remove("is-open");
  }

  closeBtn?.addEventListener("click", close);
  modal?.addEventListener("click", (e) => { if (e.target === modal) close(); });
  installAllBtn?.addEventListener("click", installAll);

  return { open, close, isOpen: () => Boolean(modal?.classList.contains("is-open")) };
}

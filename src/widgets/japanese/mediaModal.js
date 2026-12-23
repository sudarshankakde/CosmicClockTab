import {
  classifyMediaMime,
  deleteMediaRecord,
  getMediaSummary,
  saveMediaBlob,
  validateMediaFile,
} from "../../services/mediaStore.js";
import { showToast } from "../../ui/toast.js";
import { createEl, setTrustedSvg } from "../../utils/dom.js";
import { generateId } from "../../utils/format.js";
import { TRASH_SVG } from "../../utils/icons.js";
import { createEmptyMedia, isSafeMediaUrl } from "./ankiParser.js";

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function createMediaModal({ store, onMutated }) {
  const modal = document.getElementById("jpMediaModal");
  const closeBtn = document.getElementById("closeJpMediaBtn");
  const titleEl = document.getElementById("jpMediaTitle");
  const listEl = document.getElementById("jpMediaList");
  const fileInput = document.getElementById("jpMediaFileInput");
  const urlInput = document.getElementById("jpMediaUrlInput");
  const urlTypeSelect = document.getElementById("jpMediaUrlType");
  const addUrlBtn = document.getElementById("jpMediaAddUrlBtn");
  const bulkInput = document.getElementById("jpMediaBulkInput");
  const storageStatEl = document.getElementById("jpMediaStorageStat");

  let activeCard = null;

  async function refreshStorageStat() {
    if (!storageStatEl) return;
    const { count, totalBytes } = await getMediaSummary();
    storageStatEl.textContent = count > 0 ? `${count} offline files (${formatBytes(totalBytes)})` : "No offline media cached yet";
  }

  function getCardMediaCopy(card) {
    const m = card?.media || createEmptyMedia();
    return {
      images: [...(m.images || [])],
      audio: [...(m.audio || [])],
      videos: [...(m.videos || [])],
    };
  }

  function renderAttachments() {
    if (!listEl) return;
    if (!activeCard) {
      listEl.replaceChildren(createEl("div", { className: "jp-mgr-empty", text: "Open a card to manage its media, or bulk-import Anki's collection.media below." }));
      return;
    }

    const media = getCardMediaCopy(activeCard);
    const items = [
      ...media.images.map((it, idx) => ({ bucket: "images", label: "Image", it, idx })),
      ...media.audio.map((it, idx) => ({ bucket: "audio", label: "Audio", it, idx })),
      ...media.videos.map((it, idx) => ({ bucket: "videos", label: "Video", it, idx })),
    ];

    if (items.length === 0) {
      listEl.replaceChildren(createEl("div", { className: "jp-mgr-empty", text: "No media attached yet. Upload an image/GIF, audio, or video below." }));
      return;
    }

    const frag = document.createDocumentFragment();
    items.forEach(({ bucket, label, it, idx }) => {
      const delBtn = createEl("button", { className: "jp-icon-btn is-danger", attrs: { type: "button", title: "Remove" } });
      setTrustedSvg(delBtn, TRASH_SVG);
      delBtn.addEventListener("click", async () => {
        const next = getCardMediaCopy(activeCard);
        next[bucket].splice(idx, 1);
        if (it.kind === "idb") await deleteMediaRecord(it.src);
        await store.setCardOverride(activeCard.id, { media: next });
        activeCard = { ...activeCard, media: next };
        renderAttachments();
        refreshStorageStat();
        onMutated?.();
      });

      frag.appendChild(
        createEl(
          "div",
          { className: "jp-media-item" },
          createEl("span", { className: "jp-badge", text: label }),
          createEl("span", { className: "jp-media-name", text: it.name || it.src }),
          createEl("span", { className: "jp-media-kind", text: it.kind === "idb" ? "Local" : it.kind === "anki" ? "Anki" : "URL" }),
          delBtn
        )
      );
    });
    listEl.replaceChildren(frag);
  }

  async function saveAttachment(bucket, entry) {
    if (!activeCard) return;
    const next = getCardMediaCopy(activeCard);
    next[bucket].push(entry);
    await store.setCardOverride(activeCard.id, { media: next });
    activeCard = { ...activeCard, media: next };
    renderAttachments();
    refreshStorageStat();
    onMutated?.();
  }

  fileInput?.addEventListener("change", async () => {
    const files = Array.from(fileInput.files || []);
    fileInput.value = "";
    if (!activeCard || files.length === 0) return;

    let added = 0;
    for (const file of files) {
      const check = validateMediaFile(file);
      if (!check.ok) {
        showToast(`${file.name}: ${check.error}`, "error");
        continue;
      }
      const key = generateId("media");
      try {
        await saveMediaBlob({ key, name: file.name, blob: file, mime: check.mime });
        await saveAttachment(check.bucket, { src: key, kind: "idb", name: file.name });
        added += 1;
      } catch (err) {
        showToast(err.message || "Failed to store media", "error");
      }
    }
    if (added > 0) showToast(`Attached ${added} media file${added > 1 ? "s" : ""}`);
  });

  addUrlBtn?.addEventListener("click", async () => {
    if (!activeCard) return;
    const raw = (urlInput?.value || "").trim();
    if (!isSafeMediaUrl(raw)) {
      showToast("Use an https:// URL (or localhost)", "error");
      return;
    }
    const bucket = urlTypeSelect?.value || classifyMediaMime(raw) || "images";
    const name = raw.split("/").pop()?.split("?")[0] || raw;
    await saveAttachment(bucket, { src: raw, kind: "url", name });
    if (urlInput) urlInput.value = "";
    showToast("Media URL attached");
  });

  bulkInput?.addEventListener("change", async () => {
    const files = Array.from(bulkInput.files || []);
    bulkInput.value = "";
    if (files.length === 0) return;

    // Only import files whose filename is referenced by an Anki card (keeps storage lean!)
    const referenced = new Set();
    store.getAllCards().forEach((c) => {
      ["images", "audio", "videos"].forEach((b) => {
        (c.media?.[b] || []).forEach((it) => {
          if (it.kind === "anki") referenced.add(it.src);
        });
      });
    });

    let cached = 0;
    for (const file of files) {
      if (referenced.size > 0 && !referenced.has(file.name)) continue;
      const check = validateMediaFile(file);
      if (!check.ok) continue;
      try {
        await saveMediaBlob({ key: `anki:${file.name}`, name: file.name, blob: file, mime: check.mime });
        cached += 1;
      } catch {
        // Skip failing file cleanly
      }
    }
    showToast(cached > 0 ? `Cached ${cached} matching Anki media files` : "No matching card media found");
    refreshStorageStat();
    onMutated?.();
  });

  function open(card = null) {
    activeCard = card;
    if (titleEl) titleEl.textContent = card ? `Media · ${card.char}` : "Study Media Manager";
    const cardOnlyControls = modal?.querySelectorAll("[data-media-card-only]");
    cardOnlyControls?.forEach((el) => { el.hidden = !card; });
    renderAttachments();
    refreshStorageStat();
    modal?.classList.add("is-open");
  }

  function close() {
    modal?.classList.remove("is-open");
  }

  closeBtn?.addEventListener("click", close);
  modal?.addEventListener("click", (e) => {
    if (e.target === modal) close();
  });

  return { open, close, isOpen: () => Boolean(modal?.classList.contains("is-open")) };
}

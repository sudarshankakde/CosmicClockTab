import { retrieveAnkiMediaFile } from "../../services/ankiApi.js";
import { getMediaRecord, saveMediaBlob } from "../../services/mediaStore.js";
import { createEl } from "../../utils/dom.js";
import { isSafeMediaUrl } from "./ankiParser.js";
import { speakJapaneseCard } from "./studyHelpers.js";

/**
 * Resolves card media (IndexedDB, AnkiConnect with IDB caching, or safe HTTPS URL),
 * manages Blob URL lifecycles, and handles image lightbox + audio/video playback.
 */
export function createMediaRenderer({ store }) {
  const activeUrls = new Set();
  let activeAudio = null;
  let renderSeq = 0;

  function revokeAll() {
    if (activeAudio) {
      activeAudio.pause();
      activeAudio = null;
    }
    activeUrls.forEach((url) => URL.revokeObjectURL(url));
    activeUrls.clear();
  }

  function trackBlobUrl(blob) {
    const url = URL.createObjectURL(blob);
    activeUrls.add(url);
    return url;
  }

  async function resolveItemUrl(item) {
    if (!item || !item.src) return null;
    if (item.kind === "url") return isSafeMediaUrl(item.src) ? item.src : null;

    const cached = await getMediaRecord(item.kind === "idb" ? item.src : `anki:${item.src}`);
    if (cached?.blob) return trackBlobUrl(cached.blob);

    if (item.kind === "anki") {
      // Also check raw filename key in case user imported collection.media manually
      const manual = await getMediaRecord(item.src);
      if (manual?.blob) return trackBlobUrl(manual.blob);

      const cfg = store.getAnkiConfig();
      if (!cfg?.url) return null;
      try {
        const fetched = await retrieveAnkiMediaFile(cfg.url, item.src);
        await saveMediaBlob({ key: `anki:${item.src}`, name: fetched.name, blob: fetched.blob, mime: fetched.mime });
        return trackBlobUrl(fetched.blob);
      } catch {
        return null;
      }
    }
    return null;
  }

  function openLightbox(src, alt = "Card image") {
    const box = document.getElementById("jpMediaLightbox");
    if (!box) return;
    const img = createEl("img", { className: "jp-lightbox-img", attrs: { src, alt } });
    box.replaceChildren(img);
    box.classList.add("is-open");
  }

  async function renderFrontImage(container, card, enabled) {
    if (!container) return;
    const seq = renderSeq;
    container.replaceChildren();
    const firstImg = enabled ? card?.media?.images?.[0] : null;
    container.hidden = !firstImg;
    if (!firstImg) return;

    const url = await resolveItemUrl(firstImg);
    if (seq !== renderSeq) return;
    if (!url) {
      container.hidden = true;
      return;
    }
    const imgEl = createEl("img", {
      className: "jp-card-media-img is-front",
      attrs: { src: url, alt: card.meaning || "Flashcard image", loading: "lazy" },
    });
    imgEl.addEventListener("click", (e) => {
      e.stopPropagation();
      openLightbox(url, card.meaning || "Card image");
    });
    container.replaceChildren(imgEl);
  }

  async function renderBackMedia(container, card, enabled) {
    if (!container) return;
    const seq = renderSeq;
    container.replaceChildren();
    const media = card?.media;
    const total = (media?.images?.length || 0) + (media?.audio?.length || 0) + (media?.videos?.length || 0);
    container.hidden = !enabled || total === 0;
    if (container.hidden) return;

    const frag = document.createDocumentFragment();
    let missingCount = 0;

    for (const item of media.images || []) {
      const url = await resolveItemUrl(item);
      if (seq !== renderSeq) return;
      if (!url) { missingCount += 1; continue; }
      const imgEl = createEl("img", {
        className: "jp-card-media-img",
        attrs: { src: url, alt: item.name || card.meaning, loading: "lazy" },
      });
      imgEl.addEventListener("click", (e) => {
        e.stopPropagation();
        openLightbox(url, item.name || card.meaning);
      });
      frag.appendChild(imgEl);
    }

    for (const item of media.videos || []) {
      const url = await resolveItemUrl(item);
      if (seq !== renderSeq) return;
      if (!url) { missingCount += 1; continue; }
      const videoEl = createEl("video", {
        className: "jp-card-media-video",
        attrs: { src: url, controls: "", playsinline: "", preload: "metadata" },
      });
      videoEl.addEventListener("click", (e) => e.stopPropagation());
      frag.appendChild(videoEl);
    }

    for (const item of media.audio || []) {
      const url = await resolveItemUrl(item);
      if (seq !== renderSeq) return;
      if (!url) { missingCount += 1; continue; }
      const audioEl = createEl("audio", {
        className: "jp-card-media-audio",
        attrs: { src: url, controls: "", preload: "metadata" },
      });
      audioEl.addEventListener("click", (e) => e.stopPropagation());
      frag.appendChild(audioEl);
    }

    if (missingCount > 0) {
      frag.appendChild(
        createEl("div", {
          className: "jp-media-missing",
          text: `${missingCount} Anki media file${missingCount > 1 ? "s" : ""} unavailable — connect Anki or import collection.media`,
        })
      );
    }

    container.replaceChildren(frag);
    container.hidden = container.childNodes.length === 0;
  }

  async function renderCardMedia({ frontEl, backEl, card, showFront, showBack }) {
    renderSeq += 1;
    revokeAll();
    await Promise.all([
      renderFrontImage(frontEl, card, showFront),
      renderBackMedia(backEl, card, showBack),
    ]);
  }

  async function playCardAudio(card) {
    if (!card) return false;
    const firstAudio = card.media?.audio?.[0];
    if (firstAudio) {
      const url = await resolveItemUrl(firstAudio);
      if (url) {
        if (activeAudio) activeAudio.pause();
        activeAudio = new Audio(url);
        try {
          await activeAudio.play();
          return true;
        } catch {
          // Fall back to speechSynthesis below
        }
      }
    }
    return speakJapaneseCard(card);
  }

  return { renderCardMedia, playCardAudio, revokeAll };
}

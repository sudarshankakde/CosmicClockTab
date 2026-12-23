# Cosmic Clock Tab (v2.1.0)

A customizable Manifest V3 Chrome new tab extension featuring an animated cosmic orbit clock, 15 celestial themes, a 240-quote choice-based inspiration engine, and a modular productivity dashboard.

## Features

- **Cosmic Orbit Clock & Display Modes**:
  - 15 color themes (`Nebula`, `Neptune`, `Venus`, `Earth`, `Stardust`, `Supernova`, `Comet`, `Aurora`, `Lunar`, `Deep Space`, `Quasar`, `Mars`, `Jupiter`, `Eclipse`, `Void`).
  - Toggle 12h/24h format, AM/PM badge, second hand, twinkling stars, star density, orbit style (`Dashed`, `Solid`, `Dotted`), planet/orbit/sun sizes, and font scale.
  - **Digital-Only Mode** and **Minimal Zen Mode** for a clean clock view.
  - Optional personalized **Greeting Banner** with time-of-day phrases.
  - Battery-friendly animation loop that pauses when the tab is hidden and drops to 1 Hz when the second hand is hidden.

- **Choice-Based Quotes (240 Built-in + Custom)**:
  - 8 curated offline categories (30 quotes each): Cosmic, Focus, Stoicism, Anime, Coding, Motivation, Mindfulness, Science — plus your own **Custom** quotes.
  - Multi-select category chips, shuffle-bag rotation (avoids back-to-back repeats), **Quote of the Day**, and configurable auto-rotate timer.
  - Previous/Next history, Favorites star & Favorites-Only mode, Copy to clipboard, optional live online quotes (`dummyjson.com`), and Quotes JSON import/export.

- **Modular Productivity Widgets**:
  - **Weather**: Open-Meteo current conditions with 20-minute TTL cache, °C/°F toggle, manual refresh, and 7-day forecast modal showing feels-like, humidity, wind speed, and precipitation chance.
  - **Focus Timer**: Drift-free timestamp Pomodoro timer supporting exact custom durations (`MM:SS`), optional completion chime (Web Audio API), and opt-in auto-fullscreen.
  - **Editable Quick Shortcuts**: Add, edit, reorder, and delete shortcuts with crisp built-in brand SVG logos (Gmail, Calendar, Docs, Drive, Maps, YouTube, GitHub, etc.), favicon fallback for custom sites, and clean edit mode.
  - **Notes & Tasks**: Multi-tab sticky notes (safe Selection/Range toolbar, toggleable search, live word/char count, `.md`/`.txt` export, inline delete) and Todo checklist (All/Active/Done filters, priority dots, inline editing, plus synced Slide 1 reminders with left checkboxes, `×` dismiss, and 12h auto-hide after completion).
  - **Japanese Study Sanctuary (Slide 3)**: Clean, distraction-free study view with live digital clock & date at top, quiet `Study` / `Quiz` / `Deck` tabs, hover-reveal card actions, and zero hardcoded local cards — download full **JLPT `N5`–`N1` packs** on demand from OpenJLPT, sync via **AnkiConnect**, or import `.txt`/`.tsv`/`.csv`/`.json` decks. All filtering (`Kanji`/`Vocab`, levels, topics, hints, stories) lives cleanly inside **Customize** and **Deck**.
  - **Default Screen & Clock Glimpse**: Choose whether new tabs open straight to **Clock**, **Workspace**, or **Study** in **Settings → Appearance → Default Screen**. On the Clock slide, a subtle bottom-left pill previews pending cards (`due` / `new`) and jumps right into Study.
  - **Kanji Heatmap & Stories**: Direct **View Kanji ↗** links (`kanjiheatmap.com/?open=<kanji>`) on every kanji card and editable memory **Story** fields on vocab cards.
  - **Anki Integration (Both Live Sync & Offline Export)**:
    - **AnkiConnect Live Sync** (`http://127.0.0.1:8765`, add-on `2055492159`): pick any Anki deck, auto-map note fields, pull cards and media (`retrieveMediaFile` cached in IndexedDB) for offline use, and push `Again`/`Hard`/`Good`/`Easy` ratings straight back to Anki Desktop.
    - **Anki `.txt` / `.tsv` / `.csv` Import Mapper**: reads Anki `#separator:` metadata, preserves `[sound:...]` / `<img>` / `<video>` media refs, strips HTML safely, extracts furigana, skips duplicates, and lets you map columns with a live preview before importing.
  - **Rich Card Media (Images, GIFs, Audio, Video)**: attach local files (stored in IndexedDB — no 10 MB `chrome.storage.local` bloat), safe `https://` URLs, or bulk-import matching files from Anki's `collection.media` folder. Includes image zoom lightbox, inline audio/video players, and native audio priority with Web Speech `ja-JP` fallback.
  - **Full JLPT N5–N1 Packs (OpenJLPT v0.3.0)**: on-demand offline download cached in IndexedDB — **7,811 vocab + 2,383 kanji** with Tatoeba examples & furigana (zero hardcoded cards in the extension bundle). *(Data: [evanclan/OpenJLPT](https://github.com/evanclan/OpenJLPT), CC BY-SA 4.0 — JMdict, KANJIDIC2, Tatoeba, Jonathan Waller.)*
  - **Full-Screen Slides & Custom Context Menu**: Switch smoothly between **Clock**, **Workspace**, and **Study** via the hover-expandable bottom pill, edge arrows, `←`/`→` keys, or trackpad/touch swipe. Right-click anywhere (outside inputs) for quick actions and Quote Settings.

- **Sync, Backup & Keyboard Shortcuts**:
  - Optional `chrome.storage.sync` for lightweight preferences across Chrome profiles (notes, tasks, and study progress stay local).
  - Complete JSON backup export & validated import (v2 schema — includes all settings, notes, todos, quotes, shortcuts, Japanese SRS progress, custom cards/decks, Anki config, and installed OpenJLPT pack list for automatic re-download on restore).
  - **Automatic Daily System Backup**: once per day, saves a rolling **14-day snapshot vault** in IndexedDB and silently exports `Downloads/CosmicClockBackups/cosmic-clock-backup-YYYY-MM-DD.json` (`chrome.downloads`, toggleable in **Settings → Backup**), plus automatic pre-import and pre-reset safety snapshots.
  - Keyboard shortcuts: `,` Settings, `Q` Next Quote, `F` Focus Start/Pause, `←`/`→` Switch slides, `Space` Flip card (on Study slide), `Esc` Close overlays.

## Architecture

- `boot.js`: External synchronous FOUC-prevention script (Manifest V3 CSP compliant).
- `styles/`: Modular CSS imported via `style.css` (`themes`, `base`, `clock`, `dashboard`, `widgets`, `productivity`, `settings`, `overlays`, `frameless`, `slides`, `study`).
- `src/`: Native ES modules (zero build step) split into `config/`, `data/quotes/`, `data/japanese/`, `services/`, `utils/`, `ui/`, and `widgets/`.

## Install Unpacked

1. Open `chrome://extensions/` and enable **Developer mode**.
2. Click **Load unpacked** and select this repository folder.

## Package for Chrome Web Store

Run:

```powershell
.\package-extension.ps1
```

Outputs `cosmic-clock-tab-v2.1.0.zip` excluding git metadata, temporary assets, and legacy files.

## Author

- [@sudarshankakde](https://www.github.com/sudarshankakde)

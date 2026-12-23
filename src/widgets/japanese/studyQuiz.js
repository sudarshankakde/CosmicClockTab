import { createEl } from "../../utils/dom.js";
import { shuffleList, speakJapaneseCard } from "./studyStore.js";

export function createStudyQuiz({ store, onAnswered }) {
  const stageEl = document.getElementById("jpQuizStage");
  const promptEl = document.getElementById("jpQuizPrompt");
  const metaEl = document.getElementById("jpQuizMeta");
  const hintEl = document.getElementById("jpQuizHint");
  const scoreEl = document.getElementById("jpQuizScore");
  const optionsEl = document.getElementById("jpQuizOptions");
  const feedbackEl = document.getElementById("jpQuizFeedback");
  const nextBtn = document.getElementById("jpQuizNextBtn");
  const emptyEl = document.getElementById("jpQuizEmpty");

  let deck = [];
  let current = null;
  let currentChoices = [];
  let answered = false;
  let correctCount = 0;
  let totalCount = 0;

  function buildChoices(card) {
    const prefs = store.getPrefs();
    const distractorPool = (deck.length >= 4 ? deck : store.getAllCards()).filter(
      (c) => c.id !== card.id && c.meaning !== card.meaning
    );
    const distractors = shuffleList(distractorPool).slice(0, 3);
    const choices = shuffleList([card, ...distractors]);
    return choices.map((c) => ({
      id: c.id,
      label: prefs.frontSide === "meaning" ? c.char : c.meaning,
      sub: prefs.frontSide === "meaning" && prefs.showHint ? c.reading || c.onyomi || "" : "",
      isCorrect: c.id === card.id,
    }));
  }

  function renderScore() {
    if (scoreEl) scoreEl.textContent = `Score: ${correctCount}/${totalCount}`;
  }

  function renderQuestion() {
    const prefs = store.getPrefs();
    const hasCards = deck.length > 0;
    if (stageEl) stageEl.hidden = !hasCards;
    if (emptyEl) emptyEl.hidden = hasCards;
    if (!hasCards) return;

    current = deck[Math.floor(Math.random() * deck.length)];
    currentChoices = buildChoices(current);
    answered = false;

    if (metaEl) metaEl.textContent = `${current.jlpt} · ${current.type === "kanji" ? "Kanji" : "Vocab"}`;
    if (promptEl) {
      promptEl.textContent = prefs.frontSide === "meaning" ? current.meaning : current.char;
      promptEl.classList.toggle("is-meaning", prefs.frontSide === "meaning");
    }
    if (hintEl) {
      const show = prefs.showHint && prefs.frontSide !== "meaning";
      hintEl.hidden = !show;
      hintEl.textContent = show
        ? current.type === "kanji"
          ? current.kunyomi !== "—" ? current.kunyomi : current.onyomi
          : [current.reading, prefs.showRomaji ? current.romaji : ""].filter(Boolean).join(" · ")
        : "";
    }

    const frag = document.createDocumentFragment();
    currentChoices.forEach((choice, idx) => {
      const btn = createEl(
        "button",
        { className: "jp-quiz-option", attrs: { type: "button" }, dataset: { quizIdx: String(idx) } },
        createEl("span", { className: "jp-quiz-key", text: String(idx + 1) }),
        createEl("span", { className: "jp-quiz-label", text: choice.label }),
        choice.sub ? createEl("span", { className: "jp-quiz-sub", text: choice.sub }) : null
      );
      btn.addEventListener("click", () => selectChoice(idx));
      frag.appendChild(btn);
    });
    if (optionsEl) optionsEl.replaceChildren(frag);
    if (feedbackEl) {
      feedbackEl.textContent = "";
      feedbackEl.hidden = true;
    }
    if (nextBtn) nextBtn.hidden = true;
    renderScore();
  }

  async function selectChoice(index) {
    if (answered || !current || !currentChoices[index]) return;
    answered = true;
    totalCount += 1;
    const chosen = currentChoices[index];
    if (chosen.isCorrect) correctCount += 1;

    optionsEl?.querySelectorAll(".jp-quiz-option").forEach((btn, idx) => {
      btn.disabled = true;
      if (currentChoices[idx]?.isCorrect) btn.classList.add("is-correct");
      else if (idx === index) btn.classList.add("is-wrong");
    });

    if (feedbackEl) {
      const readingText = current.type === "kanji" ? `On: ${current.onyomi} · Kun: ${current.kunyomi}` : `${current.reading} (${current.romaji || "—"})`;
      feedbackEl.textContent = `${chosen.isCorrect ? "Correct!" : "Keep practicing:"} ${current.char} — ${current.meaning} · ${readingText}`;
      feedbackEl.hidden = false;
    }
    if (nextBtn) nextBtn.hidden = false;
    renderScore();

    if (store.getPrefs().autoSpeak) speakJapaneseCard(current);
    await store.rateCard(current, chosen.isCorrect ? "good" : "again");
    onAnswered?.();
  }

  function setDeck(nextDeck) {
    deck = nextDeck;
    renderQuestion();
  }

  nextBtn?.addEventListener("click", renderQuestion);

  return {
    setDeck,
    selectChoice,
    next: () => {
      if (answered) renderQuestion();
    },
    isAnswered: () => answered,
    getCurrentCard: () => current,
  };
}

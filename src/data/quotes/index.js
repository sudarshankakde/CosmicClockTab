import { ANIME_QUOTES } from "./anime.js";
import { CODING_QUOTES } from "./coding.js";
import { COSMIC_QUOTES } from "./cosmic.js";
import { FOCUS_QUOTES } from "./focus.js";
import { MINDFULNESS_QUOTES } from "./mindfulness.js";
import { MOTIVATION_QUOTES } from "./motivation.js";
import { SCIENCE_QUOTES } from "./science.js";
import { STOICISM_QUOTES } from "./stoicism.js";

export const BUILTIN_QUOTES = [
  ...COSMIC_QUOTES,
  ...FOCUS_QUOTES,
  ...STOICISM_QUOTES,
  ...ANIME_QUOTES,
  ...CODING_QUOTES,
  ...MOTIVATION_QUOTES,
  ...MINDFULNESS_QUOTES,
  ...SCIENCE_QUOTES,
];

export const QUOTES_BY_CATEGORY = {
  cosmic: COSMIC_QUOTES,
  focus: FOCUS_QUOTES,
  stoicism: STOICISM_QUOTES,
  anime: ANIME_QUOTES,
  coding: CODING_QUOTES,
  motivation: MOTIVATION_QUOTES,
  mindfulness: MINDFULNESS_QUOTES,
  science: SCIENCE_QUOTES,
};

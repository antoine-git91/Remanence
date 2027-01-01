// Ce que le coach, le bouton IA et « Me proposer » disent de la même façon à l'IA : un seul endroit à modifier.
import { parseMeta } from "../../js/core/utils.js";

export const DISTRESS =
  "s'il confie une souffrance personnelle sérieuse, des idées noires ou un danger, ne joue pas au psychologue et ne le repousse pas sèchement. " +
  "Dis avec douceur que ce n'est pas le bon endroit pour l'accompagner, invite-le à en parler à un proche ou à un professionnel, " +
  "et donne le 3114 (prévention du suicide, gratuit, jour et nuit) et le 112 en cas d'urgence.";

export const FOLLOW_UP =
  "SUIVRE LE FIL : « comment ça ? », « tu peux m'en dire plus ? », « pourquoi ? » portent sur ta réponse précédente et l'œuvre dont vous parlez : " +
  "réponds-y avec du concret (thèmes, ton, forme, point de départ), sans répéter la même phrase. En cas de doute, c'est la conversation en cours.";

export const NATURAL =
  "NATUREL : parle d'adulte à adulte et va vite à la réponse. « Je comprends », « C'est vrai que » ou « Bonne question » restent rares, " +
  "seulement quand un ami le dirait vraiment ; jamais comme entrée en matière systématique, ni si ta réponse précédente commençait déjà ainsi.";

export const SAGAS =
  "SAGAS ET SUITES : s'il a déjà un tome ou un film d'une série dans sa bibliothèque (série indiquée ou reconnaissable au titre), ne propose aucun autre volet. " +
  "D'une saga dont il n'a rien, tu peux proposer le premier volet seulement, jamais un suivant, en disant que c'est une saga. Aucun spoil.";

export const SYNTHESIS_WARNING =
  "Les impressions qui commencent par « Synthèse d'un échange » rapportent aussi les arguments d'un coach IA : ne lui attribue que ce qu'elles lui attribuent (« Tu »).";

export const hasSynthesis = (texts) => texts.some((text) => String(text).startsWith("Synthèse d'un échange"));

// La bibliothèque telle qu'on la donne à l'IA : le titre, et la série quand elle est connue.
export const libraryList = (works) =>
  works.slice(0, 300).map((w) => {
    const series = parseMeta(w).series.name;
    return series ? `${w.title} (série « ${series} »)` : w.title;
  });

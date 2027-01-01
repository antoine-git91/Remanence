// Les propositions ajoutées pendant la séance : leur carte ne revient pas, ni dans l'IA ni chez le coach.
// Si l'œuvre est supprimée ensuite, la proposition réapparaît.
import { state } from "../../js/core/state.js";
import { normalize } from "../../js/core/utils.js";

const added = new Map();
const key = (idea) => `${idea.universe}:${normalize(idea.title)}`;

export const remember = (idea, id) => added.set(key(idea), String(id));
export const gone = (idea) => added.has(key(idea)) && state.allWorks.some((w) => String(w.id) === added.get(key(idea)));

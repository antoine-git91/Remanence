// Ce que l'appli fait sur une œuvre. Les écrans appellent ces fonctions ; les règles sont ici, à un seul endroit.
// Pas d'affichage ici : chaque écran décide ensuite quoi montrer.
import { saveWork } from "../data/api.js";
import { parseMeta, toPayload } from "../core/utils.js";

export const justFinished = (status, previous) => status === "termine" && previous !== "termine";

// Terminer, c'est être arrivé au bout, quel que soit l'écran.
const applyRules = (data, before) =>
  justFinished(data.status, before?.status) && data.total > 0 ? { ...data, progress: data.total } : data;

// Enregistre une œuvre telle qu'un écran la propose. `before` : l'œuvre avant, rien pour une nouvelle.
// Renvoie ce qui a été enregistré, et `finished` si elle vient de passer en « Terminé ».
export async function save(data, before) {
  const work = applyRules(data, before);
  const { id } = await saveWork(work);
  return { work: { ...work, id: work.id || id }, finished: justFinished(work.status, before?.status) };
}

// Change seulement le statut (sélection multiple). `today` : dater d'aujourd'hui ce qui vient d'être terminé,
// sinon la date connue est gardée et rien n'est inventé.
export const changeStatus = (work, status, today) =>
  save(
    { ...toPayload(work), status, finishedAt: today && work.status !== "termine" ? undefined : parseMeta(work).finishedAt || "" },
    work
  );

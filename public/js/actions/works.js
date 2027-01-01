// Ce que l'appli fait sur une œuvre. Les écrans appellent ces fonctions ; les règles sont ici, à un seul endroit.
// Pas d'affichage ici : chaque écran décide ensuite quoi montrer.
import { deleteWork, saveAbout, saveWork, setOwned } from "../data/api.js";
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

// Une nouvelle œuvre, pas encore vue ni lue. `extra` : la raison d'une proposition.
export const add = (found, extra = {}, status = "a_voir") =>
  save({ ...found, ...extra, status, progress: 0, total: found.total || 0 });

// Modifie quelques champs d'une œuvre de la liste, le reste inchangé.
export const update = (work, changes) => save({ ...toPayload(work), ...changes }, work);

export const start = (work) => update(work, { status: "en_cours" });

export const rate = (work, rating) => update(work, { rating });

// Change seulement le statut (sélection multiple). `today` : dater d'aujourd'hui ce qui vient d'être terminé,
// sinon la date connue est gardée et rien n'est inventé.
export const changeStatus = (work, status, today) =>
  update(work, { status, finishedAt: today && work.status !== "termine" ? undefined : parseMeta(work).finishedAt || "" });

// Revoir ou relire : la fois précédente garde sa date et sa note, l'œuvre repart dans « À découvrir ».
export function replay(work) {
  const { history, finishedAt, rating } = parseMeta(work);
  return update(work, { status: "a_voir", progress: 0, rating: 0, finishedAt: undefined, history: [...history, { finishedAt: finishedAt || "", rating }] });
}

// « Chez moi » ou non, pour une ou plusieurs œuvres.
export const own = (ids, owned) => setOwned(ids, owned);

// Supprimer efface aussi les impressions et la discussion avec le coach : la question le dit, partout.
export const removalWords = (works) =>
  works.length === 1
    ? { title: `Supprimer « ${works[0].title} » ?`, text: "Ses impressions et la discussion avec le coach seront effacées. C'est définitif." }
    : { title: `Supprimer ${works.length} œuvres ?`, text: "Leurs impressions et les discussions avec le coach seront effacées. C'est définitif." };

export const remove = (work) => deleteWork(work.id);

// Garde avec l'œuvre ce que l'IA en a écrit, pour ne pas le redemander.
export async function keepAbout(work, about) {
  await saveAbout(work.id, about);
  work.data_json = JSON.stringify({ ...JSON.parse(work.data_json || "{}"), about });
}

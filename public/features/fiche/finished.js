// Une œuvre passe en Terminé : un seul bandeau, avec un mot de bravo, la note, et de quoi en parler au coach.
import { rate } from "../../js/actions/works.js";
import { setIcon } from "../../js/core/icons.js";
import { fetchJson } from "../../js/data/api.js";
import { finishWord } from "../app/cheer.js";
import { askCoach } from "../ia/coach.js";
import { openDetail } from "./detail.js";
import { openSeries, seriesKey } from "../liste/series.js";
import { loadWorks } from "../liste/library.js";
import { state } from "../../js/core/state.js";
import { notify } from "../../ui/messages.js";
import { daysSince, finishAge, parseMeta, finishedDay } from "../../js/core/utils.js";

const el = (id) => document.getElementById(id);
const banner = el("finish-banner");
let finished = null;

// La question d'ouverture du coach, selon le temps écoulé depuis la fin.
function opening(work, date) {
  const film = work.universe === "film";
  const title = `« ${work.title} »`;
  const seen = film ? "vu" : "lu";
  const days = daysSince(finishedDay(date));
  if (days === null) return `Tu as déjà ${seen} ${title}. Qu'est-ce qu'il t'en reste : une scène, une idée, un personnage ?`;
  if (days <= 1) return `Tu viens de ${film ? "voir" : "terminer"} ${title}. À chaud, qu'est-ce qui te reste : une scène, une idée, un personnage, ou une gêne ?`;
  const age = finishAge(days);
  if (days <= 30) return `Ça fait ${age} que tu as ${seen} ${title}. Qu'est-ce qui te revient encore ?`;
  return days < 365
    ? `Tu as ${seen} ${title} il y a ${age}. Avec le recul, qu'est-ce qui a tenu : une scène, une idée, un personnage ?`
    : `Il y a ${age} que tu as ${seen} ${title}. Quelle est la première chose qui te revient : une image, une phrase, une impression ?`;
}

// L'œuvre enregistrée fait foi : la date du jour est ajoutée côté serveur.
const current = () => state.allWorks.find((w) => w.id === finished?.id);
function dateOf(work, detail) {
  const saved = work ? parseMeta(work).finishedAt : undefined;
  const date = saved ?? detail?.finishedAt;
  return date === undefined ? new Intl.DateTimeFormat("fr-CA").format(new Date()) : date;
}

function showStars(rating) {
  for (const star of el("finish-stars").children) {
    const on = Number(star.dataset.rating) <= rating;
    star.classList.toggle("on", on);
    star.setAttribute("aria-pressed", String(Number(star.dataset.rating) === rating));
  }
}

document.addEventListener("work-finished", (e) => {
  finished = e.detail;
  const work = current();
  const title = `« ${finished.title} »`;
  const days = daysSince(finishedDay(dateOf(work, finished)));
  // Le mot de bravo ne vaut que pour une œuvre finie depuis peu, et suit le réglage des encouragements.
  const bravo = days !== null && days <= 30 ? finishWord(work || finished) : "";
  const { thought } = finished;
  el("finish-title").textContent = bravo || `${title} est dans tes terminés`;
  el("finish-sub").textContent = [bravo && title, thought && "Ton impression est gardée."].filter(Boolean).join(" · ");
  // Il vient d'écrire son impression : on part d'elle.
  el("finish-talk").textContent = thought ? "Discuter de mon impression" : "Envie d'en parler ?";
  // Déjà notée : on ne redemande pas.
  const rating = Number((work ? parseMeta(work) : finished).rating) || 0;
  showStars(rating);
  el("finish-stars").classList.toggle("hidden", rating > 0);

  el("finish-series").classList.toggle("hidden", !work || !seriesKey(work));
  setIcon(el("finish-series"), "books", `Voir ${finished.universe === "film" ? "la saga" : "la série"}`);
  banner.classList.remove("hidden");
});

el("finish-close").addEventListener("click", () => banner.classList.add("hidden"));

el("finish-stars").addEventListener("click", async (e) => {
  // Le clic tombe souvent sur le dessin de l'étoile, pas sur le bouton.
  const rating = Number(e.target.closest("button")?.dataset.rating);
  const work = current();
  if (!rating || !work) return;
  try {
    await rate(work, rating);
    showStars(rating);
    await loadWorks();
  } catch (err) {
    notify(err.message, true);
  }
});

el("finish-series").addEventListener("click", () => {
  const work = current();
  if (!work) return;
  banner.classList.add("hidden");
  openSeries(seriesKey(work));
});

// Ouvre le coach sur une œuvre. La question d'ouverture n'est ajoutée qu'à une discussion vide,
// sauf juste après la fin (`fresh`), où elle relance aussi une discussion en cours de lecture.
// `ask` remplace la question d'ouverture : c'est lui qui parle en premier.
export async function talkAbout(work, fresh = false, ask = false) {
  const meta = parseMeta(work);
  const question =
    work.status === "termine"
      ? opening(work, meta.finishedAt ?? "")
      : `Avec le recul, qu'est-ce qui te reste de « ${work.title} » : une scène, une idée, un personnage, ou une gêne ?`;
  try {
    const history = await fetchJson(`/api/coach?workId=${encodeURIComponent(work.id)}`);
    if (!ask && (!history.length || (fresh && history.at(-1).content !== question))) {
      await fetchJson("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workId: work.id, role: "model", content: question }),
      });
    }
    if (el("modal-detail").open) el("modal-detail").close();
    await openDetail(work, "coach");
    return true;
  } catch (err) {
    notify(err.message, true);
    return false;
  }
}

async function open() {
  const work = current();
  if (!work) return notify("Œuvre introuvable", true);
  banner.classList.add("hidden");
  const said = finished.thought && `Débattons de cette impression : « ${finished.thought} »`;
  if ((await talkAbout(work, true, Boolean(finished.thought))) && said && state.activeWork?.id === work.id) askCoach(said);
}

el("finish-talk").addEventListener("click", open);

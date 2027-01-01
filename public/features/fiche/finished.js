// Une œuvre passe en Terminé : le coach propose d'en parler, avec des mots adaptés à son ancienneté.
import { rate } from "../../js/actions/works.js";
import { setIcon } from "../../js/core/icons.js";
import { fetchJson } from "../../js/data/api.js";
import { cheerFinished } from "../app/cheer.js";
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

// Ce que le bandeau et le coach disent, selon le temps écoulé depuis la fin.
function wording(work, date) {
  const film = work.universe === "film";
  const title = `« ${work.title} »`;
  const seen = film ? "vu" : "lu";
  const days = daysSince(finishedDay(date));
  const recent = [film ? "Un truc m'a marqué pendant le film" : "Un truc m'a marqué dans ce livre", "La fin me travaille", "Ça m'a déçu"];
  const old = ["Une image m'est restée", "J'ai presque tout oublié", "Mon avis a changé depuis"];

  if (days === null) {
    return {
      title: `Tu as déjà ${seen} ${title}`,
      sub: "Qu'est-ce qu'il t'en reste ?",
      opening: `Tu as déjà ${seen} ${title}. Qu'est-ce qu'il t'en reste : une scène, une idée, un personnage ?`,
      starters: old,
    };
  }
  if (days <= 1) {
    const done = film ? "voir" : "terminer";
    return {
      title: `Tu viens de ${done} ${title}`,
      sub: "À chaud, qu'est-ce qui te reste ?",
      opening: `Tu viens de ${done} ${title}. À chaud, qu'est-ce qui te reste : une scène, une idée, un personnage, ou une gêne ?`,
      starters: recent,
    };
  }
  const age = finishAge(days);
  if (days <= 30) {
    return {
      title: `${title}, ${seen} il y a ${age}`,
      sub: "Qu'est-ce qui te revient encore ?",
      opening: `Ça fait ${age} que tu as ${seen} ${title}. Qu'est-ce qui te revient encore ?`,
      starters: recent,
    };
  }
  return {
    title: `Tu as ${seen} ${title} il y a ${age}`,
    sub: days < 365 ? "Avec le recul, qu'est-ce qui a tenu ?" : "Ce qui reste après tout ce temps compte souvent le plus.",
    opening:
      days < 365
        ? `Tu as ${seen} ${title} il y a ${age}. Avec le recul, qu'est-ce qui a tenu : une scène, une idée, un personnage ?`
        : `Il y a ${age} que tu as ${seen} ${title}. Quelle est la première chose qui te revient : une image, une phrase, une impression ?`,
    starters: old,
  };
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
  const words = wording(finished, dateOf(work, finished));
  const days = daysSince(finishedDay(dateOf(work, finished)));
  if (days !== null && days <= 30) cheerFinished(work || finished, Boolean(finished.thought));
  // Il vient d'écrire son impression : on ne lui redemande pas ce qu'il lui en reste.
  const { thought } = finished;
  el("finish-title").textContent = thought ? `« ${finished.title} » est dans tes terminés` : words.title;
  el("finish-sub").textContent = thought ? "Ton impression est gardée." : words.sub;
  el("finish-talk").textContent = thought ? "Discuter de mon impression" : "En parler";
  // Déjà notée : on ne redemande pas.
  const rating = Number((work ? parseMeta(work) : finished).rating) || 0;
  showStars(rating);
  el("finish-stars").classList.toggle("hidden", rating > 0);

  el("finish-starters").replaceChildren(
    ...(thought ? [] : words.starters).map((text) => {
      const button = Object.assign(document.createElement("button"), { type: "button", className: "btn", textContent: text });
      button.addEventListener("click", () => open(text));
      return button;
    })
  );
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
  const opening =
    work.status === "termine"
      ? wording(work, meta.finishedAt ?? "").opening
      : `Avec le recul, qu'est-ce qui te reste de « ${work.title} » : une scène, une idée, un personnage, ou une gêne ?`;
  try {
    const history = await fetchJson(`/api/coach?workId=${encodeURIComponent(work.id)}`);
    if (!ask && (!history.length || (fresh && history.at(-1).content !== opening))) {
      await fetchJson("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workId: work.id, role: "model", content: opening }),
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

// « En parler », ou une amorce qui sert de première réponse.
async function open(starter) {
  const work = current();
  if (!work) return notify("Œuvre introuvable", true);
  banner.classList.add("hidden");
  const said = finished.thought ? `Débattons de cette impression : « ${finished.thought} »` : starter;
  if ((await talkAbout(work, true, Boolean(finished.thought))) && said && state.activeWork?.id === work.id) askCoach(said);
}

el("finish-talk").addEventListener("click", () => open());

// Point d'entrée : chaque module branche ses propres boutons.
import { loadWorks } from "./library.js";
import { openDetail } from "./features/detail.js";
import { state } from "./state.js";
import "./features/finished.js";
import "./features/loader.js";
import "./features/welcome.js";
import "./features/swipe.js";
import "./features/slide.js";
import "./features/quote.js";
import "./features/stats.js";
import "./features/journal.js";
import "./features/reco.js";
import "./features/reminders.js";
import "./features/photo.js";
import "./features/enrich.js";
import "./features/form.js";
import "./features/search.js";
import "./features/cover-scan.js";
import "./features/detail.js";
import "./features/reflections.js";
import "./features/coach.js";
import "./features/ai.js";
import { showNews } from "./features/news.js";
import { loadPreferences, preferences as chosen } from "./features/preferences.js";
import { firstTour, showTour } from "./features/tour.js";
import { checkPortrait } from "./features/portrait-signal.js";
import { checkRevisit } from "./features/revisit.js";
import { firstAiNotice } from "./features/ai-notice.js";
import { maybeShowRecap } from "./features/recap.js";

document.getElementById("btn-tour").addEventListener("click", () => {
  document.getElementById("modal-help").close();
  showTour();
});

// « ?coach=id » : ouverture depuis une notification.
async function start() {
  const preferences = loadPreferences();
  await loadWorks();
  document.dispatchEvent(new Event("app-ready"));
  // Aucune fenêtre ne passe par-dessus l'ouverture.
  await window.remanenceSplash;
  const id = new URLSearchParams(location.search).get("coach");
  // La visite puis la notice passent avant tout ce qui peut appeler l'IA.
  await preferences;
  const newcomer = chosen.tour === "non";
  await firstTour();
  await firstAiNotice();
  checkPortrait();
  // Les nouveautés d'abord ; ce jour-là, pas d'autre fenêtre derrière. Ouvert depuis un rappel, on les garde pour plus tard.
  if (!id && (await showNews({ newcomer }))) return;
  checkRevisit();
  if (!id) return maybeShowRecap();
  history.replaceState(null, "", "/");
  const work = state.allWorks.find((w) => w.id === id);
  if (work) openDetail(work, "coach");
}

// Un rappel touché ouvre la fiche de l'œuvre.
document.addEventListener("reminder-open", (e) => {
  const work = state.allWorks.find((w) => w.id === e.detail);
  if (work) openDetail(work);
});

start();

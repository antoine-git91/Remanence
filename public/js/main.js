// Point d'entrée : chaque module branche ses propres boutons.
import "../features/ajout/windows.js";
import "../features/fiche/windows.js";
import { loadWorks } from "../features/liste/library.js";
import { openDetail } from "../features/fiche/detail.js";
import { state } from "./core/state.js";
import "../features/fiche/finished.js";
import "../ui/loader.js";
import "../features/app/welcome.js";
import "../ui/sheet.js";
import "../features/liste/slide.js";
import "../features/fiche/quote.js";
import "../features/profil/stats.js";
import "../features/profil/journal.js";
import "../features/ia/reco.js";
import "../features/ajout/photo.js";
import "../features/ajout/enrich.js";
import "../features/ajout/form.js";
import "../features/ajout/search.js";
import "../features/ajout/cover-scan.js";
import "../features/fiche/detail.js";
import "../features/fiche/reflections.js";
import "../features/ia/coach.js";
import "../features/ia/ai.js";
import { showNews } from "../features/app/news.js";
import { loadPreferences, preferences as chosen } from "../features/app/preferences.js";
import { firstRun } from "../features/app/first-run.js";
import { showTour } from "../features/app/tour.js";
import { renderBanner } from "../features/app/quiz.js";
import { renderReminders } from "../features/notifications/reminders.js";
import { checkPortrait } from "../features/profil/portrait-signal.js";
import { checkRevisit } from "../features/notifications/revisit.js";
import { maybeShowRecap } from "../features/profil/recap.js";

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
  // La bienvenue passe avant tout ce qui peut appeler l'IA.
  await preferences;
  const newcomer = chosen.tour === "non";
  // La notice pas encore lue attend dans la cloche.
  renderReminders();
  renderBanner();
  await firstRun();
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

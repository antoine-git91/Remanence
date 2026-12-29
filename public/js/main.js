// Point d'entrée : chaque module branche ses propres boutons.
import { loadWorks } from "./library.js";
import { openDetail } from "./features/detail.js";
import { state } from "./state.js";
import "./features/finished.js";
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
import { loadPreferences } from "./features/preferences.js";
import { firstTour, showTour } from "./features/tour.js";
import { checkPortrait } from "./features/portrait-signal.js";
import { firstAiNotice } from "./features/ai-notice.js";
import { maybeShowRecap } from "./features/recap.js";

document.getElementById("btn-help").addEventListener("click", () => document.getElementById("modal-help").showModal());

document.getElementById("btn-tour").addEventListener("click", () => {
  document.getElementById("modal-help").close();
  showTour();
});

// « ?coach=id » : ouverture depuis une notification.
async function start() {
  const preferences = loadPreferences();
  await loadWorks();
  const id = new URLSearchParams(location.search).get("coach");
  // La visite puis la notice passent avant tout ce qui peut appeler l'IA.
  await preferences;
  await firstTour();
  await firstAiNotice();
  checkPortrait();
  if (!id) return maybeShowRecap();
  history.replaceState(null, "", "/");
  const work = state.allWorks.find((w) => w.id === id);
  if (work) openDetail(work, "coach");
}

start();

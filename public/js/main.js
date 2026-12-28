// Point d'entrée : chaque module branche ses propres boutons.
import { logout } from "./session.js";
import { notify } from "./ui.js";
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
import { firstAiNotice } from "./features/ai-notice.js";
import { maybeShowRecap } from "./features/recap.js";

// « ?coach=id » : ouverture depuis une notification.
async function start() {
  const preferences = loadPreferences();
  await loadWorks();
  const id = new URLSearchParams(location.search).get("coach");
  // La notice passe avant tout ce qui peut appeler l'IA.
  await preferences;
  await firstAiNotice();
  if (!id) return maybeShowRecap();
  history.replaceState(null, "", "/");
  const work = state.allWorks.find((w) => w.id === id);
  if (work) openDetail(work, "coach");
}

start();

// Confirmation : un toucher par erreur obligerait à retaper le mot de passe.
document.getElementById("btn-logout-header").addEventListener("click", () => {
  if (confirm("Se déconnecter de cet appareil ?")) logout().catch((err) => notify(err.message, true));
});

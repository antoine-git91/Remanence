// La première connexion : la bienvenue, puis la visite proposée.
import "./first-run-window.js";
import { preferences, savePreference } from "./preferences.js";
import { showTour } from "./tour.js";

const welcome = document.getElementById("modal-welcome");
const offer = document.getElementById("modal-offer");

const closed = (modal) => new Promise((resolve) => modal.addEventListener("close", resolve, { once: true }));

// La bienvenue ne se ferme que par son bouton : ni tirée vers le bas, ni par la touche retour.
let understood = false;
welcome.addEventListener("sheet-dismiss", (e) => e.preventDefault());
welcome.addEventListener("cancel", (e) => e.preventDefault());
welcome.addEventListener("close", () => !understood && welcome.showModal());
document.getElementById("welcome-ok").addEventListener("click", () => {
  understood = true;
  welcome.close();
});

async function showWelcome() {
  understood = false;
  welcome.showModal();
  while (!understood) await closed(welcome);
  // La visite sera proposée, même à qui en avait vu une partie, et même après une fermeture de l'appli.
  await Promise.all([savePreference("welcome", "oui"), savePreference("tour", "non")]);
}

// Baisser la fenêtre vaut « Plus tard ».
async function showOffer() {
  offer.returnValue = "";
  offer.showModal();
  await closed(offer);
  savePreference("tour", "oui");
  if (offer.returnValue === "see") await showTour();
}
document.getElementById("offer-later").addEventListener("click", () => offer.close());
document.getElementById("offer-see").addEventListener("click", () => offer.close("see"));

// Un compte qui a déjà vu la visite et la notice ne revoit rien.
export async function firstRun() {
  const known = preferences.tour === "oui" && preferences.ai_notice === "oui";
  if (preferences.welcome === "non" && !known) await showWelcome();
  if (preferences.welcome === "oui" && preferences.tour === "non") await showOffer();
}

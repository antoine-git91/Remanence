// Préférences du compte, chargées au démarrage et réglées dans le profil.
import { fetchJson } from "../api.js";
import { notify } from "../ui.js";

export const preferences = { cheer: "sobre", coach: "complice", recap: "6" };

export const loadPreferences = () =>
  fetchJson("/api/settings")
    .then((saved) => Object.assign(preferences, saved))
    .catch(() => {}); // les valeurs par défaut suffisent

const FIELDS = [
  {
    key: "cheer",
    label: "Encouragements",
    choices: [
      ["sobre", "Sobre", "Un constat et une invitation légère."],
      ["motivant", "Motivant", "Plus d'élan : « Continue ! », « Ne lâche rien ! »."],
      ["aucun", "Aucun", "Pas de message animé."],
    ],
  },
  {
    key: "recap",
    label: "Bilan de période",
    choices: [
      ["3", "Tous les 3 mois", "Une fenêtre te félicite et propose la suite."],
      ["6", "Tous les 6 mois", "Une fenêtre te félicite et propose la suite."],
      ["12", "Tous les 12 mois", "Une fenêtre te félicite et propose la suite."],
      ["jamais", "Jamais", "Aucune fenêtre. Le bilan reste accessible depuis l'onglet Bilan."],
    ],
  },
  {
    key: "coach",
    label: "Ton du coach",
    choices: [
      ["complice", "Complice", "Un ami qui te comprend et propose un autre angle."],
      ["contradicteur", "Contradicteur", "Il aime débattre et te demande de défendre ton avis."],
      ["ecoute", "À l'écoute", "Il t'aide à préciser ta pensée et contredit peu."],
    ],
  },
];

export function renderPreferences(container) {
  const section = document.createElement("section");
  section.className = "preferences";
  section.innerHTML =
    "<h3>Préférences</h3>" +
    FIELDS.map(
      ({ key, label, choices }) =>
        `<label for="pref-${key}">${label}</label><select id="pref-${key}">` +
        choices.map(([value, name]) => `<option value="${value}">${name}</option>`).join("") +
        `</select><p class="muted"></p>`
    ).join("");
  for (const { key, choices } of FIELDS) {
    const select = section.querySelector(`#pref-${key}`);
    const explain = () => (select.nextElementSibling.textContent = choices.find(([value]) => value === select.value)[2]);
    select.value = preferences[key];
    explain();
    select.addEventListener("change", async () => {
      const value = select.value;
      try {
        await fetchJson("/api/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key, value }),
        });
        preferences[key] = value;
        notify("Préférence enregistrée");
      } catch (err) {
        select.value = preferences[key];
        notify(err.message, true);
      }
      explain();
    });
  }
  const notice = Object.assign(document.createElement("button"), { type: "button", id: "btn-ai-notice", className: "btn", textContent: "Comment l'appli utilise l'IA" });
  notice.addEventListener("click", () => document.getElementById("modal-ai").showModal());
  section.append(notice);
  container.appendChild(section);
}

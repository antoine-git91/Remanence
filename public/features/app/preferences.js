// Préférences du compte, chargées au démarrage et réglées dans le profil.
import { fetchJson } from "../../js/data/api.js";
import { notify } from "../../ui/messages.js";

export const preferences = { cheer: "sobre", coach: "complice", recap: "6", revisit: "oui", quiz: "oui", quiz_banner: "non" };

export const loadPreferences = () =>
  fetchJson("/api/settings")
    .then((saved) => Object.assign(preferences, saved))
    .catch(() => {}); // les valeurs par défaut suffisent

// Genres et texte donnés au questionnaire ; null tant qu'il n'y a rien.
export function savedTastes() {
  try {
    const { genres, text } = JSON.parse(preferences.tastes || "null");
    return genres.length || text ? { genres, text } : null;
  } catch {
    return null;
  }
}

// Un réglage sans formulaire : retenu tout de suite, envoyé au compte sans bloquer.
export function savePreference(key, value) {
  preferences[key] = value;
  return fetchJson("/api/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key, value }) }).catch(() => {});
}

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
    key: "revisit",
    label: "Revoir et relire",
    choices: [
      ["oui", "Me le proposer", "L'IA relie tes impressions sans cadenas et propose parfois une œuvre, au plus une fois par semaine."],
      ["non", "Ne rien proposer", "Aucune fenêtre, rien n'est envoyé à l'IA pour cela."],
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

// Un bloc par sujet : ce qui règle l'IA d'un côté, les messages de l'appli de l'autre.
const GROUPS = [
  { title: "Coach et IA", about: "Règle la façon dont le coach, une IA, te parle de tes œuvres.", keys: ["coach", "revisit"] },
  {
    title: "Messages et bilans",
    about: "Les petits mots quand tu avances, sans IA, et la fenêtre de bilan, dont le résumé et le cadeau sont faits par l'IA.",
    keys: ["cheer", "recap"],
  },
];

const field = ({ key, label, choices }) =>
  `<label for="pref-${key}">${label}</label><select id="pref-${key}">` +
  choices.map(([value, name]) => `<option value="${value}">${name}</option>`).join("") +
  `</select><p class="muted"></p>`;

function bind(section, { key, choices }) {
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

// L'affichage dépend de l'appareil, pas du compte : rien n'est envoyé au serveur.
function renderTheme(container) {
  const section = document.createElement("section");
  section.className = "preferences settings-card";
  section.innerHTML = `<h3>Affichage</h3><p class="muted">Réglé pour cet appareil seulement.</p>
    <label for="pref-theme">Thème</label><select id="pref-theme">
    <option value="sombre">Sombre</option><option value="clair">Clair</option><option value="auto">Automatique (comme le téléphone)</option></select>`;
  const select = section.querySelector("select");
  select.value = window.remanenceTheme.get();
  select.addEventListener("change", () => window.remanenceTheme.set(select.value));
  container.appendChild(section);
}

export function renderPreferences(container) {
  renderTheme(container);
  for (const { title, about, keys } of GROUPS) {
    const fields = keys.map((key) => FIELDS.find((f) => f.key === key));
    const section = document.createElement("section");
    section.className = "preferences settings-card";
    section.innerHTML = `<h3>${title}</h3><p class="muted">${about}</p>${fields.map(field).join("")}`;
    for (const f of fields) bind(section, f);
    if (keys.includes("coach")) {
      const notice = Object.assign(document.createElement("button"), { type: "button", id: "btn-ai-notice", className: "btn", textContent: "Comment l'appli utilise l'IA" });
      notice.addEventListener("click", () => document.getElementById("modal-ai").showModal());
      section.append(notice);
    }
    container.appendChild(section);
  }
}
